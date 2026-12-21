const User = require('../models/User');
const ExchangeRequest = require('../models/ExchangeRequest');
const LearningSession = require('../models/LearningSession');
const Project = require('../models/Project');
const PortfolioItem = require('../models/PortfolioItem');
const Community = require('../models/Community');
const CommunityEvent = require('../models/CommunityEvent');
const CreditTransaction = require('../models/CreditTransaction');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/stats — public outcome metrics: what the platform actually produced,
// not vanity counts. Used on the landing page and the dashboard.
const getStats = asyncHandler(async (req, res) => {
  const [
    students, successfulExchanges, sessionAgg, projectsCreated, projectsCompleted,
    portfolioItems, communities, events, creditAgg,
  ] = await Promise.all([
    User.countDocuments(),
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
  ]);
  res.json({
    success: true,
    stats: {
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
    },
  });
});

module.exports = { getStats };
