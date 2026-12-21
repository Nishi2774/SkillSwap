const mongoose = require('mongoose');
const Challenge = require('../models/Challenge');
const ChallengeApplication = require('../models/ChallengeApplication');
const ChallengeSubmission = require('../models/ChallengeSubmission');
const VerifiedCompletion = require('../models/VerifiedCompletion');
const PortfolioItem = require('../models/PortfolioItem');
const Endorsement = require('../models/Endorsement');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notify } = require('../services/notificationService');
const { transferCredits } = require('../services/creditService');
const { sanitiseChallengeOrg, escapeRegex } = require('../utils/organisation');
const {
  populateChallenge, validateChallengeRules, assertOrgVerified,
  isOwner, teamEntry, isActiveMember, ensureWorkspaceProject, populateProject,
  STUDENT_POPULATE,
} = require('../services/challengeService');

const EDITABLE = [
  'title', 'problemDescription', 'requiredSkills', 'category', 'deadline',
  'deliverables', 'teamSize', 'location', 'eligibility', 'pilotCollege',
  'compensation', 'certificateOffered', 'certificateIssuer', 'termsText',
];
const PUBLIC_STATUSES = ['open', 'in-progress', 'completed'];

const present = async (challenge) => {
  const populated = await populateChallenge(Challenge.findById(challenge._id || challenge));
  return sanitiseChallengeOrg(populated);
};
const presentMany = (challenges) => challenges.map((c) => sanitiseChallengeOrg(c));

const loadChallenge = async (id) => {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Challenge not found');
  const challenge = await Challenge.findById(id);
  if (!challenge) throw new ApiError(404, 'Challenge not found');
  return challenge;
};
const assertOwner = (challenge, user) => {
  if (!isOwner(challenge, user)) throw new ApiError(403, 'Only the organisation that posted this challenge can do that');
};
const isPubliclyVisible = async (challenge) => {
  if (!PUBLIC_STATUSES.includes(challenge.status) || challenge.moderation?.removed) return false;
  const org = await User.findById(challenge.organisation).select('role organisation.verificationStatus');
  return Boolean(org) && org.organisation?.verificationStatus !== 'suspended';
};
const assertWorkspaceAccess = (challenge, user) => {
  if (isOwner(challenge, user) || user.role === 'admin' || isActiveMember(challenge, user._id)) return;
  const entry = teamEntry(challenge, user._id);
  if (entry && entry.status === 'invited') {
    throw new ApiError(403, 'Please accept the challenge terms first to access the workspace');
  }
  throw new ApiError(403, 'Only the organisation and active team members can access this workspace');
};
const notifyTeam = async (challenge, payload, { includeInvited = false } = {}) => {
  const statuses = includeInvited ? ['invited', 'active'] : ['active'];
  await Promise.all(challenge.teamMembers
    .filter((m) => statuses.includes(m.status))
    .map((m) => notify({ user: m.student?._id || m.student, ...payload })));
};

// --- Challenge CRUD ---------------------------------------------------------

// POST /api/challenges (organisation) — draft always allowed; publishing
// (status:'open') requires a verified organisation.
const createChallenge = asyncHandler(async (req, res) => {
  const status = req.body.status || 'draft';
  if (!['draft', 'open'].includes(status)) {
    throw new ApiError(400, 'A new challenge can only be created as draft or open');
  }
  const data = {};
  for (const f of EDITABLE) if (req.body[f] !== undefined) data[f] = req.body[f];
  validateChallengeRules(data, { publishing: status === 'open' });
  if (status === 'open') assertOrgVerified(req.user);
  const challenge = await Challenge.create({ ...data, organisation: req.user._id, status });
  res.status(201).json({ success: true, challenge: await present(challenge) });
});

// GET /api/challenges — public, published only, from non-suspended orgs.
const listChallenges = asyncHandler(async (req, res) => {
  const {
    search = '', skill = '', category = '', compensationType = '',
    mode = '', city = '', eligibility = '',
  } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
  const suspended = await User.find({
    role: 'organisation', 'organisation.verificationStatus': 'suspended',
  }).select('_id');
  const filter = {
    status: { $in: PUBLIC_STATUSES },
    'moderation.removed': { $ne: true },
    organisation: { $nin: suspended.map((u) => u._id) },
  };
  const conditions = [];
  if (search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    conditions.push({ $or: [{ title: rx }, { problemDescription: rx }, { requiredSkills: rx }, { category: rx }] });
  }
  if (skill.trim()) conditions.push({ requiredSkills: new RegExp(escapeRegex(skill.trim()), 'i') });
  if (category) filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
  if (compensationType) filter['compensation.type'] = compensationType;
  if (mode) filter['location.mode'] = mode;
  if (city) filter['location.city'] = new RegExp(`^${escapeRegex(city.trim())}$`, 'i');
  if (eligibility) filter.eligibility = eligibility;
  if (conditions.length) filter.$and = conditions;
  const total = await Challenge.countDocuments(filter);
  const found = await populateChallenge(
    Challenge.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
  );
  const challenges = presentMany(found);
  const pages = Math.max(1, Math.ceil(total / limit));
  res.json({
    success: true, count: challenges.length, total, page, pages, limit,
    meta: { total, page, pages, limit }, challenges,
  });
});

// GET /api/challenges/mine (organisation: all own statuses)
const myChallenges = asyncHandler(async (req, res) => {
  const filter = { organisation: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  const found = await populateChallenge(Challenge.find(filter).sort({ createdAt: -1 }));
  const challenges = presentMany(found);
  res.json({ success: true, count: challenges.length, challenges });
});

// GET /api/challenges/:id — public if published; owner/admin see drafts.
const getChallenge = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  const privileged = isOwner(challenge, req.user) || req.user?.role === 'admin'
    || isActiveMember(challenge, req.user?._id);
  if (!privileged && !(await isPubliclyVisible(challenge))) {
    throw new ApiError(404, 'Challenge not found');
  }
  let myApplication = null;
  if (req.user?.role === 'student') {
    myApplication = await ChallengeApplication.findOne({
      challenge: challenge._id, student: req.user._id,
    });
  }
  res.json({ success: true, challenge: await present(challenge), myApplication });
});

// PUT /api/challenges/:id (owner organisation)
const updateChallenge = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  assertOwner(challenge, req.user);
  if (challenge.status === 'completed') throw new ApiError(409, 'A completed challenge cannot be edited');
  if (challenge.moderation?.removed) throw new ApiError(403, 'This challenge was removed by an admin and cannot be edited');
  const merged = challenge.toObject();
  for (const f of EDITABLE) {
    if (req.body[f] !== undefined) {
      // Nested objects merge so partial location/compensation edits work.
      merged[f] = (f === 'location' || f === 'compensation')
        ? { ...merged[f], ...req.body[f] }
        : req.body[f];
    }
  }
  const nextStatus = req.body.status || challenge.status;
  if (!Challenge.STATUSES.includes(nextStatus) || nextStatus === 'completed') {
    throw new ApiError(400, 'Invalid challenge status (use the complete endpoint to complete)');
  }
  const publishing = nextStatus === 'open' && challenge.status !== 'open';
  validateChallengeRules(merged, { publishing });
  if (publishing) assertOrgVerified(req.user);
  for (const f of EDITABLE) challenge[f] = merged[f];
  challenge.status = nextStatus;
  await challenge.save();
  res.json({ success: true, challenge: await present(challenge) });
});

// POST /api/challenges/:id/publish
const publishChallenge = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  assertOwner(challenge, req.user);
  if (challenge.moderation?.removed) throw new ApiError(403, 'This challenge was removed by an admin');
  if (!['draft', 'closed'].includes(challenge.status)) {
    throw new ApiError(409, `A ${challenge.status} challenge cannot be published`);
  }
  assertOrgVerified(req.user);
  validateChallengeRules(challenge.toObject(), { publishing: true });
  challenge.status = 'open';
  await challenge.save();
  res.json({ success: true, challenge: await present(challenge) });
});

// POST /api/challenges/:id/close
const closeChallenge = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  assertOwner(challenge, req.user);
  if (['completed', 'cancelled'].includes(challenge.status)) {
    throw new ApiError(409, `A ${challenge.status} challenge cannot be closed`);
  }
  challenge.status = 'closed';
  await challenge.save();
  res.json({ success: true, challenge: await present(challenge) });
});

// --- Applications -----------------------------------------------------------

const populateApplication = (query) => query
  .populate('student', STUDENT_POPULATE)
  .populate('portfolioItems')
  .populate({
    path: 'challenge',
    select: 'title status deadline compensation category organisation teamSize eligibility pilotCollege',
    populate: { path: 'organisation', select: 'name avatarUrl role organisation' },
  });
const presentApplication = async (application) => {
  const populated = await populateApplication(ChallengeApplication.findById(application._id || application));
  const obj = populated.toJSON();
  if (obj.challenge?.organisation) {
    const { publicOrganisation } = require('../utils/organisation');
    obj.challenge.organisation = publicOrganisation(obj.challenge.organisation);
  }
  return obj;
};

// POST /api/challenges/:id/apply (student)
const applyToChallenge = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  if (challenge.status !== 'open' || challenge.moderation?.removed) {
    throw new ApiError(409, 'This challenge is not accepting applications');
  }
  const org = await User.findById(challenge.organisation);
  if (!org || org.organisation?.verificationStatus === 'suspended') {
    throw new ApiError(403, 'This organisation is currently suspended');
  }
  if (challenge.eligibility === 'pilot-college' && challenge.pilotCollege) {
    const mine = String(req.user.college || '').trim().toLowerCase();
    if (mine !== challenge.pilotCollege.trim().toLowerCase()) {
      throw new ApiError(
        403,
        `This challenge is only open to students of ${challenge.pilotCollege}. `
        + 'Update your college on your profile if that is you.'
      );
    }
  }
  const portfolioItems = req.body.portfolioItems || [];
  if (portfolioItems.length) {
    const owned = await PortfolioItem.countDocuments({
      _id: { $in: portfolioItems }, user: req.user._id,
    });
    if (owned !== new Set(portfolioItems.map(String)).size) {
      throw new ApiError(400, 'Portfolio items must belong to you');
    }
  }
  const fields = {
    coverNote: req.body.coverNote || '',
    skillsExplanation: req.body.skillsExplanation || '',
    portfolioItems,
    availability: req.body.availability || '',
  };
  let application = await ChallengeApplication.findOne({
    challenge: challenge._id, student: req.user._id,
  });
  if (application && application.status !== 'withdrawn') {
    throw new ApiError(409, application.status === 'rejected'
      ? 'Your previous application to this challenge was declined'
      : 'You have already applied to this challenge');
  }
  if (application) {
    // Re-applying after withdrawing reactivates the same row.
    Object.assign(application, fields, {
      status: 'applied', orgMessage: '', rejectionReason: '', termsAcceptedAt: null,
    });
    await application.save();
  } else {
    application = await ChallengeApplication.create({
      challenge: challenge._id, student: req.user._id, ...fields,
    });
  }
  await notify({
    user: challenge.organisation, actor: req.user._id, type: 'challenge_application',
    title: `${req.user.name} applied to “${challenge.title}”`,
    body: fields.coverNote.slice(0, 120), link: `/challenges/${challenge._id}/applications`,
  });
  res.status(201).json({ success: true, application: await presentApplication(application) });
});

// GET /api/applications/mine (student)
const myApplications = asyncHandler(async (req, res) => {
  const found = await populateApplication(
    ChallengeApplication.find({ student: req.user._id }).sort({ createdAt: -1 })
  );
  const applications = [];
  for (const a of found) applications.push(await presentApplication(a));
  res.json({ success: true, count: applications.length, applications });
});

// GET /api/challenges/:id/applications (owner organisation / admin)
const challengeApplications = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  if (!isOwner(challenge, req.user) && req.user.role !== 'admin') {
    throw new ApiError(403, 'Only the organisation that posted this challenge can view applications');
  }
  const filter = { challenge: challenge._id };
  if (req.query.status) filter.status = req.query.status;
  const found = await populateApplication(
    ChallengeApplication.find(filter).sort({ createdAt: -1 })
  );
  const applications = [];
  for (const a of found) applications.push(await presentApplication(a));
  res.json({ success: true, count: applications.length, applications });
});

// PATCH /api/applications/:id/status (owner organisation)
const updateApplicationStatus = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Application not found');
  const application = await ChallengeApplication.findById(req.params.id);
  if (!application) throw new ApiError(404, 'Application not found');
  const challenge = await loadChallenge(application.challenge);
  assertOwner(challenge, req.user);
  const { orgMessage, rejectionReason, role } = req.body;
  const status = req.body.status || req.body.decision;
  if (!['shortlisted', 'accepted', 'rejected'].includes(status)) {
    throw new ApiError(400, 'status must be shortlisted, accepted or rejected');
  }
  if (['accepted', 'rejected', 'withdrawn'].includes(application.status)) {
    throw new ApiError(409, `This application is already ${application.status}`);
  }
  if (status === 'rejected' && !String(rejectionReason || '').trim()) {
    throw new ApiError(400, 'A rejectionReason is required when rejecting an application');
  }
  if (status === 'accepted') {
    // Team cap counts the union of accepted applicants and invited/active
    // team members, so the two records can never drift past teamSize.
    const acceptedApps = await ChallengeApplication.find({
      challenge: challenge._id, status: 'accepted',
    }).select('student');
    const taken = new Set([
      ...acceptedApps.map((a) => String(a.student)),
      ...challenge.teamMembers
        .filter((m) => ['invited', 'active'].includes(m.status))
        .map((m) => String(m.student?._id || m.student)),
    ]);
    if (!taken.has(String(application.student)) && taken.size >= challenge.teamSize) {
      throw new ApiError(409, `This team is already full (team size ${challenge.teamSize})`);
    }
    if (!teamEntry(challenge, application.student)) {
      challenge.teamMembers.push({
        student: application.student, role: role || 'Contributor', status: 'invited',
      });
      await challenge.save();
    }
    // Link the workspace Project now; the student joins its members only
    // after accepting the terms.
    await ensureWorkspaceProject(challenge);
  }
  application.status = status;
  if (orgMessage !== undefined) application.orgMessage = orgMessage;
  if (status === 'rejected') application.rejectionReason = rejectionReason;
  await application.save();
  const titles = {
    shortlisted: `You were shortlisted for “${challenge.title}”`,
    accepted: `You were accepted for “${challenge.title}” — accept the terms to join the workspace`,
    rejected: `Your application to “${challenge.title}” was declined`,
  };
  await notify({
    user: application.student, actor: req.user._id, type: 'application_status',
    title: titles[status],
    body: status === 'rejected' ? rejectionReason : (orgMessage || ''),
    link: `/challenges/${challenge._id}`,
  });
  res.json({ success: true, application: await presentApplication(application) });
});

// POST /api/applications/:id/withdraw (student)
const withdrawApplication = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Application not found');
  const application = await ChallengeApplication.findById(req.params.id);
  if (!application) throw new ApiError(404, 'Application not found');
  if (String(application.student) !== String(req.user._id)) {
    throw new ApiError(403, 'You can only withdraw your own application');
  }
  if (application.status === 'withdrawn') throw new ApiError(409, 'Application already withdrawn');
  const challenge = await loadChallenge(application.challenge);
  const entry = teamEntry(challenge, req.user._id);
  if (entry && entry.status === 'active') {
    throw new ApiError(409, 'You are an active team member; contact the organisation to leave');
  }
  if (entry && entry.status === 'invited') {
    challenge.teamMembers = challenge.teamMembers
      .filter((m) => String(m.student?._id || m.student) !== String(req.user._id));
    await challenge.save();
  }
  application.status = 'withdrawn';
  application.termsAcceptedAt = null;
  await application.save();
  await notify({
    user: challenge.organisation, actor: req.user._id, type: 'application_status',
    title: `${req.user.name} withdrew from “${challenge.title}”`, link: `/challenges/${challenge._id}`,
  });
  res.json({ success: true, application: await presentApplication(application) });
});

// POST /api/challenges/:id/accept-terms (accepted student)
const acceptTerms = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  const application = await ChallengeApplication.findOne({
    challenge: challenge._id, student: req.user._id,
  });
  const entry = teamEntry(challenge, req.user._id);
  if (!application || application.status !== 'accepted' || !entry) {
    throw new ApiError(403, 'Only accepted students can accept the challenge terms');
  }
  if (entry.status === 'invited') {
    const now = new Date();
    entry.status = 'active';
    entry.termsAcceptedAt = now;
    application.termsAcceptedAt = now;
    await challenge.save();
    await application.save();
    await ensureWorkspaceProject(challenge); // syncs the student into project members
    await notify({
      user: challenge.organisation, actor: req.user._id, type: 'challenge_terms',
      title: `${req.user.name} accepted the terms and joined “${challenge.title}”`,
      link: `/challenges/${challenge._id}/workspace`,
    });
  }
  res.json({
    success: true, message: 'Terms accepted — welcome to the team',
    challenge: await present(challenge), application: await presentApplication(application),
  });
});

// --- Workspace: tasks, announcements, submissions ---------------------------

const workspacePayload = async (challenge) => {
  const project = await ensureWorkspaceProject(challenge);
  const populatedProject = await populateProject(
    require('../models/Project').findById(project._id)
  );
  const submissions = await ChallengeSubmission.find({ challenge: challenge._id })
    .sort({ createdAt: -1 })
    .populate('submittedBy', STUDENT_POPULATE)
    .populate('reviewedBy', 'name avatarUrl role');
  const tasks = populatedProject.tasks;
  const done = tasks.filter((t) => t.status === 'done').length;
  const presented = await present(challenge);
  return {
    challenge: presented,
    team: presented.teamMembers,
    tasks,
    submissions,
    announcements: presented.announcements,
    progressPercent: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
    workspaceProject: populatedProject._id,
  };
};

// GET /api/challenges/:id/workspace (owner org / admin / active member)
const getWorkspace = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  assertWorkspaceAccess(challenge, req.user);
  const workspace = await workspacePayload(challenge);
  res.json({ success: true, workspace, ...workspace });
});

const assertAssigneeValid = (challenge, assignee) => {
  if (!assignee) return;
  const ok = String(assignee) === String(challenge.organisation?._id || challenge.organisation)
    || isActiveMember(challenge, assignee);
  if (!ok) throw new ApiError(400, 'Tasks can only be assigned to the organisation or an active team member');
};

// POST /api/challenges/:id/tasks (org or active member)
const createChallengeTask = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  assertWorkspaceAccess(challenge, req.user);
  assertAssigneeValid(challenge, req.body.assignee);
  const project = await ensureWorkspaceProject(challenge);
  project.tasks.push({
    title: req.body.title,
    description: req.body.description || '',
    assignee: req.body.assignee || null,
    createdBy: req.user._id,
  });
  await project.save();
  const task = project.tasks[project.tasks.length - 1];
  if (req.body.assignee && String(req.body.assignee) !== String(req.user._id)) {
    await notify({
      user: req.body.assignee, actor: req.user._id, type: 'project_task_assigned',
      title: `New task in “${challenge.title}”`, body: req.body.title,
      link: `/challenges/${challenge._id}/workspace`,
    });
  }
  const workspace = await workspacePayload(challenge);
  res.status(201).json({ success: true, task, tasks: workspace.tasks, workspace });
});

// PATCH /api/challenges/:id/tasks/:taskId (workspace participants)
const updateChallengeTask = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  assertWorkspaceAccess(challenge, req.user);
  const project = await ensureWorkspaceProject(challenge);
  const task = project.tasks.id(req.params.taskId);
  if (!task) throw new ApiError(404, 'Task not found');
  if (req.body.assignee !== undefined) {
    assertAssigneeValid(challenge, req.body.assignee);
    task.assignee = req.body.assignee || null;
  }
  for (const f of ['title', 'description', 'status']) {
    if (req.body[f] !== undefined) task[f] = req.body[f];
  }
  await project.save();
  const workspace = await workspacePayload(challenge);
  res.json({ success: true, task, tasks: workspace.tasks, workspace });
});

// POST /api/challenges/:id/announcements (owner organisation)
const createAnnouncement = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  assertOwner(challenge, req.user);
  challenge.announcements.push({
    title: req.body.title, body: req.body.body || '', createdBy: req.user._id,
  });
  await challenge.save();
  const announcement = challenge.announcements[challenge.announcements.length - 1];
  await notifyTeam(challenge, {
    actor: req.user._id, type: 'challenge_announcement',
    title: `Announcement in “${challenge.title}”: ${req.body.title}`,
    body: (req.body.body || '').slice(0, 160),
    link: `/challenges/${challenge._id}/workspace`,
  }, { includeInvited: true });
  res.status(201).json({
    success: true, announcement, challenge: await present(challenge),
  });
});

// POST /api/challenges/:id/submissions (active member)
const createSubmission = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  if (!isActiveMember(challenge, req.user._id)) {
    const entry = teamEntry(challenge, req.user._id);
    if (entry?.status === 'invited') {
      throw new ApiError(403, 'Please accept the challenge terms first to access the workspace');
    }
    throw new ApiError(403, 'Only active team members can submit deliverables');
  }
  if (!String(req.body.link || '').trim() && !String(req.body.fileUrl || '').trim()) {
    throw new ApiError(400, 'A submission needs a link or a fileUrl');
  }
  const submission = await ChallengeSubmission.create({
    challenge: challenge._id,
    submittedBy: req.user._id,
    title: req.body.title,
    link: req.body.link || '',
    note: req.body.note || '',
    fileUrl: req.body.fileUrl || '',
  });
  await notify({
    user: challenge.organisation, actor: req.user._id, type: 'challenge_submission',
    title: `${req.user.name} submitted “${req.body.title}” for “${challenge.title}”`,
    body: (req.body.note || '').slice(0, 160),
    link: `/challenges/${challenge._id}/workspace`,
  });
  const populated = await ChallengeSubmission.findById(submission._id)
    .populate('submittedBy', STUDENT_POPULATE);
  res.status(201).json({ success: true, submission: populated });
});

// GET /api/challenges/:id/submissions (workspace participants)
const listSubmissions = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  assertWorkspaceAccess(challenge, req.user);
  const submissions = await ChallengeSubmission.find({ challenge: challenge._id })
    .sort({ createdAt: -1 })
    .populate('submittedBy', STUDENT_POPULATE)
    .populate('reviewedBy', 'name avatarUrl role');
  res.json({ success: true, count: submissions.length, submissions });
});

// PATCH /api/submissions/:id/review (owner organisation)
const reviewSubmission = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Submission not found');
  const submission = await ChallengeSubmission.findById(req.params.id);
  if (!submission) throw new ApiError(404, 'Submission not found');
  const challenge = await loadChallenge(submission.challenge);
  assertOwner(challenge, req.user);
  const status = req.body.status || req.body.decision;
  if (!['approved', 'changes-requested'].includes(status)) {
    throw new ApiError(400, 'status must be approved or changes-requested');
  }
  if (status === 'changes-requested' && !String(req.body.feedback || '').trim()) {
    throw new ApiError(400, 'Feedback is required when requesting changes');
  }
  submission.status = status;
  submission.feedback = req.body.feedback || '';
  submission.reviewedBy = req.user._id;
  submission.reviewedAt = new Date();
  await submission.save();
  await notify({
    user: submission.submittedBy, actor: req.user._id, type: 'submission_review',
    title: status === 'approved'
      ? `Your submission “${submission.title}” was approved`
      : `Changes requested on “${submission.title}”`,
    body: submission.feedback.slice(0, 160),
    link: `/challenges/${challenge._id}/workspace`,
  });
  const populated = await ChallengeSubmission.findById(submission._id)
    .populate('submittedBy', STUDENT_POPULATE)
    .populate('reviewedBy', 'name avatarUrl role');
  res.json({ success: true, submission: populated });
});

// --- Completion + verified portfolio ----------------------------------------

// POST /api/challenges/:id/complete (owner organisation)
// Body: { reviews: [{ student, rating, feedback, role?, skills? }] } — a
// rating + feedback is REQUIRED for every active team member.
//
// Credit payout design: credit-based challenges are ORG-FUNDED. The
// organisation's own credit balance pays each student via creditService
// .transferCredits with idempotency reference `challenge:{id}:student:{id}`.
// The total is checked against the org balance BEFORE anything is marked
// complete, so an under-funded completion fails cleanly with no partial
// state. Payments run before records are written and are idempotent, so a
// retry after a mid-way failure never double-pays (unique VerifiedCompletion
// + portfolio/endorsement existence checks make record creation idempotent
// too). Paid/unpaid challenges are recorded only — no money is processed.
const completeChallenge = asyncHandler(async (req, res) => {
  const challenge = await loadChallenge(req.params.id);
  assertOwner(challenge, req.user);
  if (challenge.status === 'completed') {
    throw new ApiError(409, 'This challenge is already completed');
  }
  if (!['open', 'closed', 'in-progress'].includes(challenge.status)) {
    throw new ApiError(409, `A ${challenge.status} challenge cannot be completed`);
  }
  const active = challenge.teamMembers.filter((m) => m.status === 'active');
  if (!active.length) {
    throw new ApiError(400, 'This challenge has no active team members to complete');
  }
  const reviews = Array.isArray(req.body.reviews) ? req.body.reviews : [];
  const byStudent = new Map(reviews.map((r) => [String(r.student || r.studentId), r]));
  for (const member of active) {
    const review = byStudent.get(String(member.student?._id || member.student));
    if (!review || !String(review.feedback || '').trim()
      || !(Number(review.rating) >= 1 && Number(review.rating) <= 5)) {
      throw new ApiError(
        400,
        'A rating (1-5) and feedback are required for every active team member'
      );
    }
  }
  const activeIds = new Set(active.map((m) => String(m.student?._id || m.student)));
  for (const review of reviews) {
    if (!activeIds.has(String(review.student || review.studentId))) {
      throw new ApiError(400, 'Reviews can only be given for active team members');
    }
  }

  const comp = challenge.compensation;
  if (comp.type === 'credit-based') {
    const totalNeeded = comp.credits * active.length;
    const org = await User.findById(req.user._id).select('creditBalance');
    if ((org?.creditBalance || 0) < totalNeeded) {
      throw new ApiError(
        400,
        `Insufficient skill credits to complete: paying ${comp.credits} credits to `
        + `${active.length} student(s) needs ${totalNeeded}, but your organisation `
        + `balance is ${org?.creditBalance || 0}. Top up your credits first.`
      );
    }
    for (const member of active) {
      const studentId = member.student?._id || member.student;
      await transferCredits({
        from: req.user._id,
        to: studentId,
        amount: comp.credits,
        reference: `challenge:${challenge._id}:student:${studentId}`,
        note: `Challenge completion: ${challenge.title}`,
      });
    }
  }

  const completedAt = new Date();
  const snapshot = {
    type: comp.type, amount: comp.amount || 0, credits: comp.credits || 0,
    note: comp.note || '',
    certificateOffered: Boolean(challenge.certificateOffered),
    certificateIssuer: challenge.certificateIssuer || '',
  };
  const records = [];
  for (const member of active) {
    const studentId = member.student?._id || member.student;
    const review = byStudent.get(String(studentId));
    const role = review.role || member.role || 'Contributor';
    const skills = (Array.isArray(review.skills) && review.skills.length)
      ? review.skills : challenge.requiredSkills;
    let record = await VerifiedCompletion.findOne({ challenge: challenge._id, student: studentId });
    if (!record) {
      const approvedSubmission = await ChallengeSubmission.findOne({
        challenge: challenge._id, submittedBy: studentId, status: 'approved',
      }).sort({ createdAt: -1 });
      let item = await PortfolioItem.findOne({
        user: studentId, challenge: challenge._id, source: 'organisation-challenge',
      });
      if (!item) {
        item = await PortfolioItem.create({
          user: studentId,
          title: challenge.title,
          description: review.feedback,
          skills,
          link: approvedSubmission?.link || '',
          project: challenge.workspaceProject || null,
          source: 'organisation-challenge',
          verified: true,
          organisation: req.user._id,
          challenge: challenge._id,
        });
      }
      const existingEndorsement = await Endorsement.findOne({
        portfolioItem: item._id, endorser: req.user._id,
      });
      if (!existingEndorsement) {
        await Endorsement.create({
          portfolioItem: item._id,
          owner: studentId,
          endorser: req.user._id,
          feedback: review.feedback.slice(0, 600),
          sourceType: 'organisation-challenge',
          sourceId: challenge._id,
        });
      }
      record = await VerifiedCompletion.create({
        challenge: challenge._id,
        organisation: req.user._id,
        student: studentId,
        role,
        skills,
        rating: Number(review.rating),
        feedback: review.feedback,
        compensation: snapshot,
        portfolioItem: item._id,
        completedAt,
      });
    }
    records.push(record);
  }

  challenge.status = 'completed';
  challenge.completedAt = completedAt;
  for (const member of challenge.teamMembers) {
    if (member.status === 'active') member.status = 'completed';
  }
  await challenge.save();
  if (challenge.workspaceProject) {
    const project = await ensureWorkspaceProject(challenge);
    project.status = 'completed';
    project.completedAt = completedAt;
    await project.save();
  }
  for (const member of active) {
    const studentId = member.student?._id || member.student;
    const review = byStudent.get(String(studentId));
    await notify({
      user: studentId, actor: req.user._id, type: 'challenge_completed',
      title: `“${challenge.title}” is complete — ${review.rating}/5 from the organisation`,
      body: comp.type === 'credit-based'
        ? `You earned ${comp.credits} skill credits. Feedback: ${String(review.feedback).slice(0, 100)}`
        : String(review.feedback).slice(0, 160),
      link: `/challenges/${challenge._id}`,
    });
  }
  const verifiedCompletions = await populateVerified(
    VerifiedCompletion.find({ _id: { $in: records.map((r) => r._id) } })
  );
  res.json({
    success: true, challenge: await present(challenge), verifiedCompletions,
  });
});

const populateVerified = (query) => query
  .populate('student', STUDENT_POPULATE)
  .populate('organisation', 'name avatarUrl role organisation')
  .populate('challenge', 'title status category deadline certificateOffered certificateIssuer')
  .populate('portfolioItem');
const presentVerified = async (records) => {
  const { publicOrganisation } = require('../utils/organisation');
  return records.map((r) => {
    const obj = r.toJSON ? r.toJSON() : r;
    if (obj.organisation && typeof obj.organisation === 'object') {
      obj.organisation = publicOrganisation(obj.organisation);
    }
    return obj;
  });
};

// GET /api/verified-completions/student/:studentId (public)
const verifiedForStudent = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.studentId)) {
    throw new ApiError(404, 'Student not found');
  }
  const records = await populateVerified(
    VerifiedCompletion.find({ student: req.params.studentId }).sort({ completedAt: -1 })
  );
  const verifiedCompletions = await presentVerified(records);
  res.json({ success: true, count: verifiedCompletions.length, verifiedCompletions });
});

// GET /api/verified-completions/mine and /api/challenges/verified-completions/mine
const myVerifiedCompletions = asyncHandler(async (req, res) => {
  const records = await populateVerified(
    VerifiedCompletion.find({ student: req.user._id }).sort({ completedAt: -1 })
  );
  const verifiedCompletions = await presentVerified(records);
  res.json({ success: true, count: verifiedCompletions.length, verifiedCompletions });
});

module.exports = {
  createChallenge, listChallenges, myChallenges, getChallenge, updateChallenge,
  publishChallenge, closeChallenge,
  applyToChallenge, myApplications, challengeApplications,
  updateApplicationStatus, withdrawApplication, acceptTerms,
  getWorkspace, createChallengeTask, updateChallengeTask, createAnnouncement,
  createSubmission, listSubmissions, reviewSubmission,
  completeChallenge, verifiedForStudent, myVerifiedCompletions,
};
