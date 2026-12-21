const User = require('../models/User');
const ExchangeRequest = require('../models/ExchangeRequest');
const LearningSession = require('../models/LearningSession');
const Project = require('../models/Project');
const PortfolioItem = require('../models/PortfolioItem');
const Community = require('../models/Community');
const CommunityEvent = require('../models/CommunityEvent');
const CreditTransaction = require('../models/CreditTransaction');
const Challenge = require('../models/Challenge');
const ChallengeApplication = require('../models/ChallengeApplication');
const VerifiedCompletion = require('../models/VerifiedCompletion');
const Report = require('../models/Report');
const asyncHandler = require('../utils/asyncHandler');

// Legacy accounts predate the role field; they are students.
const STUDENT_FILTER = { $or: [{ role: 'student' }, { role: { $exists: false } }] };

const computeStats = async () => {
  const [
    students, successfulExchanges, sessionAgg, projectsCreated, projectsCompleted,
    portfolioItems, communities, events, creditAgg,
    orgAgg, challengeAgg, applications, teamsFormed, verifiedCompletions,
    reportsResolved, reportsOpen,
  ] = await Promise.all([
    User.countDocuments(STUDENT_FILTER),
    ExchangeRequest.countDocuments({ status: 'completed' }),
    LearningSession.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: null, sessions: { $sum: 1 }, hours: { $sum: '$durationHours' } } },
    ]),
    Project.countDocuments(),
    Project.countDocuments({ status: 'completed' }),
    PortfolioItem.countDocuments(),
    Community.countDocuments(),
    CommunityEvent.countDocuments(),
    CreditTransaction.aggregate([
      { $match: { type: 'earn' } },
      { $group: { _id: null, creditsCirculated: { $sum: '$amount' } } },
    ]),
    User.aggregate([
      { $match: { role: 'organisation' } },
      { $group: {
        _id: null,
        total: { $sum: 1 },
        verified: { $sum: { $cond: [{ $eq: ['$organisation.verificationStatus', 'verified'] }, 1, 0] } },
        pending: { $sum: { $cond: [{ $eq: ['$organisation.verificationStatus', 'pending'] }, 1, 0] } },
        smallBusiness: { $sum: { $cond: [{ $eq: ['$organisation.type', 'small-business'] }, 1, 0] } },
        startup: { $sum: { $cond: [{ $eq: ['$organisation.type', 'startup'] }, 1, 0] } },
        ngo: { $sum: { $cond: [{ $eq: ['$organisation.type', 'ngo'] }, 1, 0] } },
      } },
    ]),
    Challenge.aggregate([
      { $group: {
        _id: null,
        posted: { $sum: 1 },
        open: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } },
        inProgress: { $sum: { $cond: [{ $eq: ['$status', 'in-progress'] }, 1, 0] } },
        completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
      } },
    ]),
    ChallengeApplication.countDocuments(),
    // Teams formed = challenges with at least one active/completed member.
    Challenge.countDocuments({
      teamMembers: { $elemMatch: { status: { $in: ['active', 'completed'] } } },
    }),
    VerifiedCompletion.countDocuments(),
    Report.countDocuments({ status: 'resolved' }),
    Report.countDocuments({ status: 'open' }),
  ]);
  const org = orgAgg[0] || {};
  const ch = challengeAgg[0] || {};
  return {
    students,
    successfulExchanges,
    completedSessions: sessionAgg[0]?.sessions || 0,
    learningHours: sessionAgg[0]?.hours || 0,
    projectsCreated,
    projectsCompleted,
    portfolioItems,
    communities,
    events,
    creditsCirculated: creditAgg[0]?.creditsCirculated || 0,
    organisations: {
      total: org.total || 0,
      verified: org.verified || 0,
      pending: org.pending || 0,
      byType: {
        'small-business': org.smallBusiness || 0,
        startup: org.startup || 0,
        ngo: org.ngo || 0,
      },
    },
    challenges: {
      posted: ch.posted || 0,
      open: ch.open || 0,
      inProgress: ch.inProgress || 0,
      completed: ch.completed || 0,
    },
    applications,
    teamsFormed,
    verifiedCompletions,
    reportsResolved,
    reportsOpen,
  };
};

// GET /api/stats — public outcome metrics: what the platform actually produced,
// not vanity counts. Used on the landing page and the dashboard.
const getStats = asyncHandler(async (req, res) => {
  res.json({ success: true, stats: await computeStats() });
});

module.exports = { getStats, computeStats, STUDENT_FILTER };
