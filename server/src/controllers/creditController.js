const CreditTransaction = require('../models/CreditTransaction');
const asyncHandler = require('../utils/asyncHandler');
const { STARTER_GRANT } = require('../services/creditService');

// GET /api/credits/me — wallet balance, lifetime totals and recent ledger.
const getWallet = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const [totals] = await CreditTransaction.aggregate([
    { $match: { user: req.user._id } },
    {
      $group: {
        _id: null,
        totalEarned: { $sum: { $cond: [{ $eq: ['$type', 'earn'] }, '$amount', 0] } },
        totalSpent: { $sum: { $cond: [{ $eq: ['$type', 'spend'] }, { $abs: '$amount' }, 0] } },
        totalGranted: { $sum: { $cond: [{ $eq: ['$type', 'grant'] }, '$amount', 0] } },
      },
    },
  ]);
  const total = await CreditTransaction.countDocuments({ user: req.user._id });
  const transactions = await CreditTransaction.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('counterparty', 'name avatarUrl');
  res.json({
    success: true,
    wallet: {
      balance: req.user.creditBalance,
      totalEarned: totals?.totalEarned || 0,
      totalSpent: totals?.totalSpent || 0,
      totalGranted: totals?.totalGranted || 0,
      starterGrant: STARTER_GRANT,
      hoursTaught: req.user.hoursTaught || 0,
      hoursLearned: req.user.hoursLearned || 0,
    },
    transactions,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    limit,
  });
});

module.exports = { getWallet };
