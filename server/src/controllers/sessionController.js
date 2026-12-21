const LearningSession = require('../models/LearningSession');
const Mentorship = require('../models/Mentorship');
const Report = require('../models/Report');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notify } = require('../services/notificationService');
const { transferCredits, assertEarnCaps, getCreditRules } = require('../services/creditService');

// Session credit anti-abuse model (fair + transparent):
//  * Teacher marks completed  -> 'awaiting_confirmation', NO credits move.
//    The learner (the payer) confirms or disputes.
//  * Learner marks completed / confirms -> credits transfer immediately
//    (idempotent reference, balance can never go negative, insufficient
//    balance blocks and leaves the session un-completed).
//  * Learner disputes -> 'disputed', credits frozen, admins notified and a
//    Report (targetType 'session') opened; an admin releases (complete +
//    transfer) or cancels (no credits).
//  * Learner does neither within SESSION_AUTO_CONFIRM_HOURS (default 72)
//    -> lazy auto-confirm sweep on GET /api/sessions and GET /api/credits/me.
//    If the learner then has insufficient balance (or an earn cap blocks),
//    the session stays awaiting_confirmation and a later sweep retries.
//  * Earn caps (daily / weekly / same-pair, see creditService) are checked
//    before any state change at credit-release time; breaching one returns
//    429 and leaves the session exactly as it was.
//  * No-show / cancelled sessions never move credits. Repeated no-shows
//    remain visible in session history and outcomes, and either student
//    can report the other — there is no silent credit penalty.

const PUBLIC = 'name college avatarUrl averageRating ratingCount completedExchangesCount creditBalance';
const populate = (q) => q
  .populate('teacher', PUBLIC).populate('learner', PUBLIC)
  .populate('mentorship', 'skill status goals mentor mentee');

const isParty = (session, userId) =>
  [session.teacher, session.learner].some((id) => String(id._id || id) === String(userId));
const isTeacher = (session, userId) => String(session.teacher._id || session.teacher) === String(userId);
const isLearner = (session, userId) => String(session.learner._id || session.learner) === String(userId);
const creditWord = (n) => `${n} credit${n === 1 ? '' : 's'}`;

// Atomically claim + complete a session and release its credits.
// Caps are asserted first (429, no state change); if the transfer itself
// fails (e.g. insufficient balance) the session is rolled back to its
// previous status so it can complete later. The status claim plus the
// transfer's idempotency reference make double-payment impossible.
const completeWithCredits = async (session, { actorId, fromStatuses, progressNotes } = {}) => {
  await assertEarnCaps({
    teacher: session.teacher, learner: session.learner, amount: session.durationHours,
  });
  const claimed = await LearningSession.findOneAndUpdate(
    { _id: session._id, status: { $in: fromStatuses } },
    {
      status: 'completed', completedAt: new Date(),
      completedBy: actorId || session.learner,
      ...(progressNotes !== undefined ? { progressNotes } : {}),
    },
    { new: true }
  );
  if (!claimed) throw new ApiError(409, 'Session was already completed or changed');
  let credits;
  try {
    credits = await transferCredits({
      from: claimed.learner,
      to: claimed.teacher,
      amount: claimed.durationHours, // 1 credit per teaching hour
      session: claimed._id,
      reference: `session:${claimed._id}`,
      note: `Session: ${claimed.topic} (${claimed.durationHours}h) — learner-confirmed teaching`,
    });
  } catch (err) {
    await LearningSession.findByIdAndUpdate(claimed._id, {
      status: session.status, completedAt: null, completedBy: null,
    });
    throw err;
  }
  claimed.creditsTransferred = true;
  await claimed.save();
  await Promise.all([
    User.findByIdAndUpdate(claimed.teacher, { $inc: { hoursTaught: claimed.durationHours } }),
    User.findByIdAndUpdate(claimed.learner, { $inc: { hoursLearned: claimed.durationHours } }),
  ]);
  return { session: claimed, credits };
};

// Completion notifications: whoever did not act hears about it; the teacher
// also gets the credits_earned note. actorId null = auto-confirm sweep.
const notifyCompletion = async (session, actorId, actorName) => {
  const title = actorName
    ? `${actorName} completed your session`
    : 'Session auto-confirmed and completed';
  const jobs = [];
  if (String(actorId || '') !== String(session.teacher)) {
    jobs.push(notify({
      user: session.teacher, actor: actorId, type: 'session_completed', title,
      body: `${creditWord(session.durationHours)} transferred for “${session.topic}”.`, link: '/wallet',
    }));
    jobs.push(notify({
      user: session.teacher, actor: actorId, type: 'credits_earned',
      title: `You earned ${creditWord(session.durationHours)}`,
      body: `Teaching “${session.topic}” paid off — spend credits on your own learning.`,
      link: '/wallet',
    }));
  }
  if (actorId && String(actorId) !== String(session.learner)) {
    jobs.push(notify({
      user: session.learner, actor: actorId, type: 'session_completed', title,
      body: `${creditWord(session.durationHours)} paid for “${session.topic}”.`, link: '/wallet',
    }));
  }
  await Promise.all(jobs);
};

// Lazy auto-confirm sweep (exported for tests / a future cron). Sessions
// awaiting confirmation longer than SESSION_AUTO_CONFIRM_HOURS complete and
// release credits; insufficient balance or an earn cap leaves them awaiting
// (counted as skipped) for a later sweep — never a partial state.
const sweepAutoConfirmations = async ({ now = new Date(), userId = null } = {}) => {
  const { autoConfirmHours } = getCreditRules();
  const cutoff = new Date(now.getTime() - autoConfirmHours * 60 * 60 * 1000);
  const filter = {
    status: 'awaiting_confirmation',
    confirmationRequestedAt: { $ne: null, $lte: cutoff },
  };
  if (userId) filter.$or = [{ teacher: userId }, { learner: userId }];
  const stale = await LearningSession.find(filter);
  let confirmed = 0;
  let skipped = 0;
  for (const session of stale) {
    try {
      const { session: done } = await completeWithCredits(session, {
        actorId: session.learner, fromStatuses: ['awaiting_confirmation'],
      });
      await notifyCompletion(done, null, null);
      confirmed += 1;
    } catch {
      skipped += 1; // insufficient credits / earn cap: stays awaiting_confirmation
    }
  }
  return { checked: stale.length, confirmed, skipped };
};

// POST /api/sessions { mentorship, topic, scheduledAt, durationHours, mode, location }
// Either party may propose; the other confirms. Cost = durationHours credits,
// paid by the learner to the teacher on learner-confirmed completion.
const createSession = asyncHandler(async (req, res) => {
  const { mentorship: mentorshipId, topic, scheduledAt, durationHours, mode, location } = req.body;
  const mentorship = await Mentorship.findById(mentorshipId);
  if (!mentorship) throw new ApiError(404, 'Mentorship not found');
  const parties = [mentorship.mentor, mentorship.mentee].map(String);
  if (!parties.includes(String(req.user._id))) {
    throw new ApiError(403, 'You are not part of this mentorship');
  }
  if (mentorship.status !== 'active') {
    throw new ApiError(409, 'Sessions can only be scheduled in an active mentorship');
  }
  if (new Date(scheduledAt) <= new Date()) {
    throw new ApiError(400, 'Session time must be in the future');
  }
  const session = await LearningSession.create({
    mentorship: mentorship._id,
    teacher: mentorship.mentor,
    learner: mentorship.mentee,
    topic, scheduledAt, durationHours, mode, location,
    proposedBy: req.user._id,
  });
  const other = String(req.user._id) === String(mentorship.mentor) ? mentorship.mentee : mentorship.mentor;
  await notify({
    user: other, actor: req.user._id, type: 'session_proposed',
    title: `${req.user.name} proposed a ${mentorship.skill} session`,
    body: `${topic} · ${durationHours}h · costs ${creditWord(durationHours)} on completion.`,
    link: '/sessions',
  });
  res.status(201).json({ success: true, session: await populate(LearningSession.findById(session._id)) });
});

// GET /api/sessions?when=upcoming|past&status=
// Runs the auto-confirm sweep for this user first (best-effort).
const listSessions = asyncHandler(async (req, res) => {
  await sweepAutoConfirmations({ userId: req.user._id }).catch(() => {});
  const { when, status } = req.query;
  const filter = { $or: [{ teacher: req.user._id }, { learner: req.user._id }] };
  if (status) filter.status = status;
  if (when === 'upcoming') {
    filter.scheduledAt = { $gte: new Date() };
    filter.status = { $in: ['proposed', 'confirmed'] };
  } else if (when === 'past') {
    filter.$and = [{
      $or: [
        { scheduledAt: { $lt: new Date() } },
        { status: { $in: ['completed', 'cancelled', 'declined', 'no-show', 'awaiting_confirmation', 'disputed'] } },
      ],
    }];
  }
  const sessions = await populate(
    LearningSession.find(filter).sort({ scheduledAt: when === 'past' ? -1 : 1 })
  );
  res.json({ success: true, count: sessions.length, sessions });
});

// PATCH /api/sessions/:id { status, progressNotes? }
// proposed: other party confirms/declines, proposer cancels.
// confirmed: cancel / no-show (no credits), or complete — teacher ->
//   awaiting_confirmation (no credits yet), learner -> completed + credits.
// awaiting_confirmation: learner PATCH completed = confirm (see also
//   POST /:id/confirm and /:id/dispute); anything else is a 409.
// disputed / final states cannot be PATCHed (admin resolves disputes).
const updateSession = asyncHandler(async (req, res) => {
  const { status, progressNotes } = req.body;
  const session = await LearningSession.findById(req.params.id);
  if (!session) throw new ApiError(404, 'Session not found');
  if (!isParty(session, req.user._id)) throw new ApiError(403, 'You are not part of this session');
  const isProposer = String(session.proposedBy) === String(req.user._id);

  let creditResult = null;
  let current = session;

  if (session.status === 'proposed') {
    if ((status === 'confirmed' || status === 'declined') && isProposer) {
      throw new ApiError(403, 'The other student must confirm or decline your proposed session');
    }
    if (!['confirmed', 'declined', 'cancelled'].includes(status)) {
      throw new ApiError(409, `A proposed session cannot become ${status}`);
    }
    session.status = status;
    if (progressNotes !== undefined) session.progressNotes = progressNotes;
    await session.save();
  } else if (session.status === 'confirmed' || session.status === 'awaiting_confirmation') {
    if (session.status === 'awaiting_confirmation'
      && !(status === 'completed' && isLearner(session, req.user._id))) {
      throw new ApiError(409, 'Session is awaiting learner confirmation: the learner can confirm or dispute it');
    }
    if (session.status === 'confirmed' && !['completed', 'cancelled', 'no-show'].includes(status)) {
      throw new ApiError(409, `A confirmed session cannot become ${status}`);
    }
    if (status === 'completed' && isTeacher(session, req.user._id)) {
      // Teacher says "done" — credits stay put until the learner confirms.
      const claimed = await LearningSession.findOneAndUpdate(
        { _id: session._id, status: 'confirmed' },
        {
          status: 'awaiting_confirmation', confirmationRequestedAt: new Date(),
          ...(progressNotes !== undefined ? { progressNotes } : {}),
        },
        { new: true }
      );
      if (!claimed) throw new ApiError(409, 'Session was already changed');
      current = claimed;
      await notify({
        user: claimed.learner, actor: req.user._id, type: 'session_awaiting_confirmation',
        title: `${req.user.name} marked your session complete — please confirm`,
        body: `Confirm “${claimed.topic}” to release ${creditWord(claimed.durationHours)}, `
          + `or dispute it if it did not happen. It auto-confirms after ${getCreditRules().autoConfirmHours}h.`,
        link: '/sessions',
      });
    } else if (status === 'completed') {
      // Learner completing (from confirmed, or confirming an awaiting
      // session) releases the credits they owe.
      const done = await completeWithCredits(session, {
        actorId: req.user._id,
        fromStatuses: [session.status],
        progressNotes,
      });
      current = done.session;
      creditResult = done.credits;
      await notifyCompletion(current, req.user._id, req.user.name);
    } else {
      // cancelled / no-show: no credits ever move.
      session.status = status;
      if (progressNotes !== undefined) session.progressNotes = progressNotes;
      await session.save();
    }
  } else if (session.status === 'disputed') {
    throw new ApiError(409, 'Session is disputed and credits are frozen until an admin resolves it');
  } else {
    // Completed/cancelled/etc. are final — this guard also makes completion
    // idempotent: a second complete call is rejected before credits move.
    throw new ApiError(409, `Session is already ${session.status} and cannot be changed`);
  }

  const other = isTeacher(current, req.user._id) ? current.learner : current.teacher;
  const notes = {
    confirmed: ['session_confirmed', `${req.user.name} confirmed your session`, `${current.topic} is locked in.`, '/sessions'],
    declined: ['session_declined', `${req.user.name} declined the proposed session`, 'Propose a different time.', '/sessions'],
    cancelled: ['session_cancelled', `${req.user.name} cancelled the session`, current.topic, '/sessions'],
    'no-show': ['session_cancelled', `${req.user.name} marked the session as no-show`, current.topic, '/sessions'],
  };
  if (notes[status] && current.status === status) {
    const [type, title, body, link] = notes[status];
    await notify({ user: other, actor: req.user._id, type, title, body, link });
  }

  res.json({
    success: true,
    session: await populate(LearningSession.findById(current._id)),
    ...(creditResult ? { credits: creditResult } : {}),
  });
});

// POST /api/sessions/:id/confirm — learner only, from awaiting_confirmation.
const confirmSession = asyncHandler(async (req, res) => {
  const session = await LearningSession.findById(req.params.id);
  if (!session) throw new ApiError(404, 'Session not found');
  if (!isLearner(session, req.user._id)) {
    throw new ApiError(403, 'Only the learner can confirm this session and release credits');
  }
  if (session.status !== 'awaiting_confirmation') {
    throw new ApiError(409, `Session is ${session.status}, not awaiting confirmation`);
  }
  const { session: done, credits } = await completeWithCredits(session, {
    actorId: req.user._id, fromStatuses: ['awaiting_confirmation'],
  });
  await notifyCompletion(done, req.user._id, req.user.name);
  res.json({
    success: true,
    session: await populate(LearningSession.findById(done._id)),
    credits,
  });
});

// POST /api/sessions/:id/dispute { reason } — learner only, from
// awaiting_confirmation. Credits freeze; admins + teacher are notified and
// a Report record is opened for admin triage.
const disputeSession = asyncHandler(async (req, res) => {
  const reason = String(req.body.reason || req.body.disputeReason || '').trim();
  if (!reason) throw new ApiError(400, 'A dispute reason is required');
  const session = await LearningSession.findById(req.params.id);
  if (!session) throw new ApiError(404, 'Session not found');
  if (!isLearner(session, req.user._id)) {
    throw new ApiError(403, 'Only the learner can dispute this session');
  }
  if (session.status !== 'awaiting_confirmation') {
    throw new ApiError(409, `Session is ${session.status}, not awaiting confirmation`);
  }
  const claimed = await LearningSession.findOneAndUpdate(
    { _id: session._id, status: 'awaiting_confirmation' },
    {
      status: 'disputed', disputeReason: reason,
      disputedAt: new Date(), disputedBy: req.user._id,
    },
    { new: true }
  );
  if (!claimed) throw new ApiError(409, 'Session was already changed');
  const report = await Report.create({
    reporter: req.user._id, targetType: 'session', targetId: claimed._id,
    reason: 'other',
    details: `Session dispute — “${claimed.topic}” (${creditWord(claimed.durationHours)} frozen): ${reason}`,
  });
  const admins = await User.find({ role: 'admin' }).select('_id');
  await Promise.all([
    ...admins.map((admin) => notify({
      user: admin._id, actor: req.user._id, type: 'session_disputed',
      title: `Session disputed: “${claimed.topic}”`,
      body: `${req.user.name} disputed this session; ${creditWord(claimed.durationHours)} frozen. Reason: ${reason}`,
      link: '/admin/reports',
    })),
    notify({
      user: claimed.teacher, actor: req.user._id, type: 'session_disputed',
      title: `${req.user.name} disputed your session`,
      body: `Credits for “${claimed.topic}” are frozen while an admin reviews: ${reason}`,
      link: '/sessions',
    }),
  ]);
  res.json({
    success: true,
    session: await populate(LearningSession.findById(claimed._id)),
    report: { _id: report._id, status: report.status },
  });
});

// POST /api/admin/sessions/:id/resolve { outcome: 'release' | 'cancel' }
// Admin only (route guard). release = completed + credits transfer;
// cancel = cancelled, no credits. Both parties are notified and any open
// dispute Report is resolved.
const resolveDisputedSession = asyncHandler(async (req, res) => {
  const { outcome } = req.body;
  if (!['release', 'cancel'].includes(outcome)) {
    throw new ApiError(400, "outcome must be 'release' or 'cancel'");
  }
  const session = await LearningSession.findById(req.params.id);
  if (!session) throw new ApiError(404, 'Session not found');
  if (session.status !== 'disputed') {
    throw new ApiError(409, `Session is ${session.status}, not disputed`);
  }
  let current;
  let creditResult = null;
  if (outcome === 'release') {
    const done = await completeWithCredits(session, {
      actorId: req.user._id, fromStatuses: ['disputed'],
    });
    current = done.session;
    creditResult = done.credits;
    current.resolvedAt = new Date();
    current.resolution = 'release';
    current.resolvedBy = req.user._id;
    await current.save();
  } else {
    current = await LearningSession.findOneAndUpdate(
      { _id: session._id, status: 'disputed' },
      {
        status: 'cancelled', resolvedAt: new Date(),
        resolution: 'cancel', resolvedBy: req.user._id,
      },
      { new: true }
    );
    if (!current) throw new ApiError(409, 'Session was already changed');
  }
  await Report.updateMany(
    { targetType: 'session', targetId: current._id, status: 'open' },
    {
      status: 'resolved', resolvedBy: req.user._id, resolvedAt: new Date(),
      adminNotes: outcome === 'release'
        ? 'Dispute resolved by admin: session completed, credits released to the teacher.'
        : 'Dispute resolved by admin: session cancelled, no credits moved.',
    }
  );
  const body = outcome === 'release'
    ? `An admin reviewed the dispute on “${current.topic}” and released ${creditWord(current.durationHours)} to the teacher.`
    : `An admin reviewed the dispute on “${current.topic}” and cancelled it — no credits moved.`;
  await Promise.all([
    notify({
      user: current.teacher, actor: req.user._id, type: 'session_dispute_resolved',
      title: 'Session dispute resolved', body, link: '/sessions',
    }),
    notify({
      user: current.learner, actor: req.user._id, type: 'session_dispute_resolved',
      title: 'Session dispute resolved', body, link: '/sessions',
    }),
    ...(outcome === 'release' ? [notify({
      user: current.teacher, actor: req.user._id, type: 'credits_earned',
      title: `You earned ${creditWord(current.durationHours)}`,
      body: `Teaching “${current.topic}” paid off — spend credits on your own learning.`,
      link: '/wallet',
    })] : []),
  ]);
  res.json({
    success: true,
    session: await populate(LearningSession.findById(current._id)),
    ...(creditResult ? { credits: creditResult } : {}),
  });
});

// GET /api/admin/sessions?status=disputed — admin moderation queue
// (disputed by default; any session status may be listed).
const listAdminSessions = asyncHandler(async (req, res) => {
  const status = req.query.status || 'disputed';
  const sessions = await populate(
    LearningSession.find({ status }).sort({ disputedAt: -1, createdAt: -1 }).limit(100)
  );
  res.json({ success: true, sessions });
});

module.exports = {
  createSession, listSessions, updateSession,
  confirmSession, disputeSession, resolveDisputedSession, listAdminSessions,
  sweepAutoConfirmations, completeWithCredits,
};
