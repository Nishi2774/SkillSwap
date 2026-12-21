const LearningSession = require('../models/LearningSession');
const Mentorship = require('../models/Mentorship');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notify } = require('../services/notificationService');
const { transferCredits } = require('../services/creditService');

const PUBLIC = 'name college avatarUrl averageRating ratingCount completedExchangesCount creditBalance';
const populate = (q) => q
  .populate('teacher', PUBLIC).populate('learner', PUBLIC)
  .populate('mentorship', 'skill status goals mentor mentee');

const isParty = (session, userId) =>
  [session.teacher, session.learner].some((id) => String(id._id || id) === String(userId));

// POST /api/sessions { mentorship, topic, scheduledAt, durationHours, mode, location }
// Either party may propose; the other confirms. Cost = durationHours credits,
// paid by the learner to the teacher when the session is completed.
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
    body: `${topic} · ${durationHours}h · costs ${durationHours} credit${durationHours === 1 ? '' : 's'} on completion.`,
    link: '/sessions',
  });
  res.status(201).json({ success: true, session: await populate(LearningSession.findById(session._id)) });
});

// GET /api/sessions?when=upcoming|past&status=
const listSessions = asyncHandler(async (req, res) => {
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
        { status: { $in: ['completed', 'cancelled', 'declined', 'no-show'] } },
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
// confirmed: either completes (credits move), cancels, or marks no-show.
const updateSession = asyncHandler(async (req, res) => {
  const { status, progressNotes } = req.body;
  const session = await LearningSession.findById(req.params.id);
  if (!session) throw new ApiError(404, 'Session not found');
  if (!isParty(session, req.user._id)) throw new ApiError(403, 'You are not part of this session');
  const isProposer = String(session.proposedBy) === String(req.user._id);

  if (session.status === 'proposed') {
    if ((status === 'confirmed' || status === 'declined') && isProposer) {
      throw new ApiError(403, 'The other student must confirm or decline your proposed session');
    }
    if (!['confirmed', 'declined', 'cancelled'].includes(status)) {
      throw new ApiError(409, `A proposed session cannot become ${status}`);
    }
  } else if (session.status === 'confirmed') {
    if (!['completed', 'cancelled', 'no-show'].includes(status)) {
      throw new ApiError(409, `A confirmed session cannot become ${status}`);
    }
  } else {
    // Completed/cancelled/etc. are final — this guard also makes completion
    // idempotent: a second complete call is rejected before credits move.
    throw new ApiError(409, `Session is already ${session.status} and cannot be changed`);
  }

  let creditResult = null;
  if (status === 'completed') {
    // Atomically claim the completion so concurrent calls cannot double-charge.
    const claimed = await LearningSession.findOneAndUpdate(
      { _id: session._id, status: 'confirmed' },
      {
        status: 'completed', completedAt: new Date(), completedBy: req.user._id,
        ...(progressNotes !== undefined ? { progressNotes } : {}),
      },
      { new: true }
    );
    if (!claimed) throw new ApiError(409, 'Session was already completed');
    try {
      creditResult = await transferCredits({
        from: claimed.learner,
        to: claimed.teacher,
        amount: claimed.durationHours, // 1 credit per teaching hour
        session: claimed._id,
        reference: `session:${claimed._id}`,
        note: `Session: ${claimed.topic} (${claimed.durationHours}h)`,
      });
    } catch (err) {
      // Roll the session back so it can be completed once credits are available.
      await LearningSession.findByIdAndUpdate(claimed._id, {
        status: 'confirmed', completedAt: null, completedBy: null,
      });
      throw err;
    }
    claimed.creditsTransferred = true;
    await claimed.save();
    await Promise.all([
      User.findByIdAndUpdate(claimed.teacher, { $inc: { hoursTaught: claimed.durationHours } }),
      User.findByIdAndUpdate(claimed.learner, { $inc: { hoursLearned: claimed.durationHours } }),
    ]);
    Object.assign(session, claimed.toObject());
  } else {
    session.status = status;
    if (progressNotes !== undefined) session.progressNotes = progressNotes;
    await session.save();
  }

  const other = String(session.teacher) === String(req.user._id) ? session.learner : session.teacher;
  const notes = {
    confirmed: ['session_confirmed', `${req.user.name} confirmed your session`, `${session.topic} is locked in.`, '/sessions'],
    declined: ['session_declined', `${req.user.name} declined the proposed session`, 'Propose a different time.', '/sessions'],
    cancelled: ['session_cancelled', `${req.user.name} cancelled the session`, session.topic, '/sessions'],
    completed: ['session_completed', `${req.user.name} completed your session`,
      `${session.durationHours} credit${session.durationHours === 1 ? '' : 's'} transferred for “${session.topic}”.`, '/wallet'],
    'no-show': ['session_cancelled', `${req.user.name} marked the session as no-show`, session.topic, '/sessions'],
  };
  if (notes[status]) {
    const [type, title, body, link] = notes[status];
    await notify({ user: other, actor: req.user._id, type, title, body, link });
    if (status === 'completed' && String(other) === String(session.teacher)) {
      await notify({
        user: session.teacher, actor: req.user._id, type: 'credits_earned',
        title: `You earned ${session.durationHours} skill credit${session.durationHours === 1 ? '' : 's'}`,
        body: `Teaching “${session.topic}” paid off — spend credits on your own learning.`,
        link: '/wallet',
      });
    }
  }

  res.json({
    success: true,
    session: await populate(LearningSession.findById(session._id)),
    ...(creditResult ? { credits: creditResult } : {}),
  });
});

module.exports = { createSession, listSessions, updateSession };
