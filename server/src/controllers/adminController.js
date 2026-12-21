const mongoose = require('mongoose');
const User = require('../models/User');
const Challenge = require('../models/Challenge');
const Report = require('../models/Report');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notify } = require('../services/notificationService');
const { populateChallenge } = require('../services/challengeService');
const { enrichReports } = require('./reportController');
const { computeStats } = require('./statsController');

// All routes here sit behind protect + requireRole('admin').

// GET /api/admin/organisations?status=pending|verified|rejected|suspended
// Admins see the full profile incl. registration number / proof link.
const listOrganisations = asyncHandler(async (req, res) => {
  const filter = { role: 'organisation' };
  if (req.query.status) filter['organisation.verificationStatus'] = req.query.status;
  const organisations = await User.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, count: organisations.length, organisations });
});

// PATCH /api/admin/organisations/:id/verify { decision, reviewNotes }
// Suspending (or rejecting a previously verified org) closes its open /
// in-progress challenges and hides the org publicly; it also cannot publish
// (publish requires 'verified'). Drafts are left untouched.
const verifyOrganisation = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Organisation not found');
  const user = await User.findById(req.params.id);
  if (!user || user.role !== 'organisation') throw new ApiError(404, 'Organisation not found');
  const { decision, reviewNotes } = req.body;
  if (!['verified', 'rejected', 'suspended'].includes(decision)) {
    throw new ApiError(400, 'decision must be verified, rejected or suspended');
  }
  if (!user.organisation) user.organisation = { name: user.name };
  user.organisation.verificationStatus = decision;
  if (reviewNotes !== undefined) user.organisation.reviewNotes = reviewNotes;
  user.organisation.verifiedAt = decision === 'verified' ? new Date() : user.organisation.verifiedAt;
  if (decision !== 'verified') user.organisation.verifiedAt = null;
  await user.save();
  let closedChallenges = 0;
  if (decision === 'suspended' || decision === 'rejected') {
    const result = await Challenge.updateMany(
      { organisation: user._id, status: { $in: ['open', 'in-progress'] } },
      { status: 'closed' }
    );
    closedChallenges = result.modifiedCount;
  }
  const typeByDecision = {
    verified: 'organisation_verified',
    rejected: 'organisation_rejected',
    suspended: 'organisation_suspended',
  };
  await notify({
    user: user._id, actor: req.user._id, type: typeByDecision[decision],
    title: decision === 'verified'
      ? 'Your organisation is verified — you can now publish challenges'
      : `Your organisation verification status is now ${decision}`,
    body: reviewNotes || '', link: '/organisation/dashboard',
  });
  res.json({ success: true, organisation: user, closedChallenges });
});

// GET /api/admin/challenges?status=&search=
const listChallenges = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) {
    const { escapeRegex } = require('../utils/organisation');
    filter.title = new RegExp(escapeRegex(req.query.search), 'i');
  }
  const challenges = await populateChallenge(Challenge.find(filter).sort({ createdAt: -1 }));
  res.json({ success: true, count: challenges.length, challenges });
});

// PATCH /api/admin/challenges/:id/moderate { action, reason }
// remove: moderation.removed + status closed (hidden publicly, org cannot
// edit/republish). restore clears flags but leaves status closed so the org
// consciously republishes. flag marks for attention; close just closes.
const moderateChallenge = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Challenge not found');
  const challenge = await Challenge.findById(req.params.id);
  if (!challenge) throw new ApiError(404, 'Challenge not found');
  const { action, reason } = req.body;
  if (!['flag', 'remove', 'restore', 'close'].includes(action)) {
    throw new ApiError(400, 'action must be flag, remove, restore or close');
  }
  if (action === 'flag') {
    challenge.moderation.flagged = true;
    if (reason !== undefined) challenge.moderation.reason = reason;
  } else if (action === 'remove') {
    challenge.moderation.flagged = true;
    challenge.moderation.removed = true;
    if (reason !== undefined) challenge.moderation.reason = reason;
    if (challenge.status !== 'completed') challenge.status = 'closed';
  } else if (action === 'restore') {
    challenge.moderation.flagged = false;
    challenge.moderation.removed = false;
    challenge.moderation.reason = '';
  } else if (action === 'close') {
    if (challenge.status !== 'completed') challenge.status = 'closed';
    if (reason !== undefined) challenge.moderation.reason = reason;
  }
  await challenge.save();
  await notify({
    user: challenge.organisation, actor: req.user._id, type: 'challenge_moderation',
    title: `Admin moderation on “${challenge.title}”: ${action}`,
    body: reason || '', link: `/challenges/${challenge._id}`,
  });
  const populated = await populateChallenge(Challenge.findById(challenge._id));
  res.json({ success: true, challenge: populated });
});

// GET /api/admin/reports?status=open|resolved|dismissed
const listReports = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const found = await Report.find(filter)
    .sort({ createdAt: -1 })
    .populate('reporter', 'name college avatarUrl email');
  const reports = await enrichReports(found);
  res.json({ success: true, count: reports.length, reports });
});

// PATCH /api/admin/reports/:id { status: resolved|dismissed, adminNotes }
const updateReport = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Report not found');
  const report = await Report.findById(req.params.id);
  if (!report) throw new ApiError(404, 'Report not found');
  const { status, adminNotes } = req.body;
  if (!['resolved', 'dismissed'].includes(status)) {
    throw new ApiError(400, 'status must be resolved or dismissed');
  }
  report.status = status;
  if (adminNotes !== undefined) report.adminNotes = adminNotes;
  report.resolvedBy = req.user._id;
  report.resolvedAt = new Date();
  await report.save();
  await notify({
    user: report.reporter, actor: req.user._id, type: 'report_resolved',
    title: `Your report was ${status}`,
    body: adminNotes || '', link: '/reports',
  });
  const [enriched] = await enrichReports([report]);
  res.json({ success: true, report: enriched });
});

// GET /api/admin/metrics — extended platform stats.
const metrics = asyncHandler(async (req, res) => {
  const stats = await computeStats();
  const [pendingOrganisations, openReports, admins] = await Promise.all([
    User.countDocuments({ role: 'organisation', 'organisation.verificationStatus': 'pending' }),
    Report.countDocuments({ status: 'open' }),
    User.countDocuments({ role: 'admin' }),
  ]);
  const extended = { ...stats, pendingOrganisations, openReports, admins };
  res.json({ success: true, metrics: extended, stats: extended });
});

module.exports = {
  listOrganisations, verifyOrganisation, listChallenges,
  moderateChallenge, listReports, updateReport, metrics,
};
