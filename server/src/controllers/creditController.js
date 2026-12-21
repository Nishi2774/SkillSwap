const CreditTransaction = require('../models/CreditTransaction');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { STARTER_GRANT, getCreditRules } = require('../services/creditService');
const { sweepAutoConfirmations } = require('./sessionController');

// GET /api/credits/me — wallet balance, lifetime totals, recent ledger
// (each entry names its counterparty and carries a note explaining why
// credits moved), the fair-credit `rules` and a `fairness` summary of
// hours taught vs learned. Runs the auto-confirm sweep first so a stale
// awaiting_confirmation session settles before balances are read.
const getWallet = asyncHandler(async (req, res) => {
  await sweepAutoConfirmations({ userId: req.user._id }).catch(() => {});
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const [totals, freshUser] = await Promise.all([
    CreditTransaction.aggregate([
      { $match: { user: req.user._id } },
      {
        $group: {
          _id: null,
          totalEarned: { $sum: { $cond: [{ $eq: ['$type', 'earn'] }, '$amount', 0] } },
          totalSpent: { $sum: { $cond: [{ $eq: ['$type', 'spend'] }, { $abs: '$amount' }, 0] } },
          totalGranted: { $sum: { $cond: [{ $eq: ['$type', 'grant'] }, '$amount', 0] } },
        },
      },
    ]).then((rows) => rows[0]),
    User.findById(req.user._id).select('creditBalance hoursTaught hoursLearned'),
  ]);
  const total = await CreditTransaction.countDocuments({ user: req.user._id });
  const transactions = await CreditTransaction.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('counterparty', 'name avatarUrl');
  const rules = getCreditRules();
  const fairness = {
    hoursTaught: freshUser?.hoursTaught || 0,
    hoursLearned: freshUser?.hoursLearned || 0,
    creditsEarned: totals?.totalEarned || 0,
    creditsSpent: totals?.totalSpent || 0,
  };
  res.json({
    success: true,
    wallet: {
      balance: freshUser?.creditBalance ?? req.user.creditBalance,
      totalEarned: fairness.creditsEarned,
      totalSpent: fairness.creditsSpent,
      totalGranted: totals?.totalGranted || 0,
      starterGrant: STARTER_GRANT,
      hoursTaught: fairness.hoursTaught,
      hoursLearned: fairness.hoursLearned,
      rules,
      fairness,
    },
    rules,
    fairness,
    transactions,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    limit,
  });
});

module.exports = { getWallet };
