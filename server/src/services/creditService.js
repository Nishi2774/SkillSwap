const mongoose = require('mongoose');
const User = require('../models/User');
const CreditTransaction = require('../models/CreditTransaction');
const ApiError = require('../utils/ApiError');

// Skill-credit economy: teach for 1 hour, earn 1 credit; spend credits to learn.
// Balances live on User.creditBalance for fast reads; every movement is also
// written to the immutable CreditTransaction ledger with balanceAfter.
//
// Transfer safety, in order of preference:
//  1. MongoDB multi-document transaction (needs a replica set — MongoDB Atlas
//     always is one). Debit + credit + both ledger rows commit atomically.
//  2. Fallback for standalone Mongo (local dev / in-memory tests): an atomic
//     conditional debit (`creditBalance >= amount`, so balances can never go
//     negative), then the credit + ledger rows, with compensating reversal if
//     a later step fails.
// Idempotency: each transfer carries a unique `reference`; ledger rows use
// `${reference}:spend` / `${reference}:earn`, so a retry returns the original
// result instead of charging twice.

const STARTER_GRANT = 2;

// Fair, transparent credit rules (surfaced verbatim by GET /api/credits/me).
// Credits have NO cash value: 1 hour taught = 1 credit, spent 1-per-hour on
// learning. Anti-abuse earn caps are env-tunable and enforced when session
// credits are released (learner confirm / auto-confirm / admin release):
//   SESSION_AUTO_CONFIRM_HOURS  teacher-marked sessions auto-confirm after
//                               this window if the learner neither confirms
//                               nor disputes (default 72).
//   CREDIT_DAILY_EARN_CAP       max session credits earned per rolling 24h
//                               (default 8).
//   CREDIT_WEEKLY_EARN_CAP      max session credits earned per rolling 7
//                               days (default 30).
//   CREDIT_PAIR_DAILY_CAP       max session credits earned from the same
//                               learner per rolling 24h (default 4) — stops
//                               two accounts farming each other.
// Caps count session-linked 'earn' ledger entries only; organisation-funded
// challenge payouts are verified work, not peer farming, and are exempt.
const envNumber = (name, fallback) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};
const getCreditRules = () => ({
  creditsPerHour: 1,
  welcomeGrant: STARTER_GRANT,
  autoConfirmHours: envNumber('SESSION_AUTO_CONFIRM_HOURS', 72),
  dailyEarnCap: envNumber('CREDIT_DAILY_EARN_CAP', 8),
  weeklyEarnCap: envNumber('CREDIT_WEEKLY_EARN_CAP', 30),
  pairDailyCap: envNumber('CREDIT_PAIR_DAILY_CAP', 4),
  noCashValue: true,
});

// Throws 429 (no state changed by the caller yet) if releasing `amount`
// session credits to `teacher` from `learner` would breach an earn cap.
const assertEarnCaps = async ({ teacher, learner, amount, now = new Date() }) => {
  const rules = getCreditRules();
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const [totals] = await CreditTransaction.aggregate([
    {
      $match: {
        user: new mongoose.Types.ObjectId(String(teacher)),
        type: 'earn',
        session: { $ne: null },
        createdAt: { $gte: weekAgo },
      },
    },
    {
      $group: {
        _id: null,
        weekly: { $sum: '$amount' },
        daily: { $sum: { $cond: [{ $gte: ['$createdAt', dayAgo] }, '$amount', 0] } },
        pairDaily: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $gte: ['$createdAt', dayAgo] },
                  { $eq: ['$counterparty', new mongoose.Types.ObjectId(String(learner))] },
                ],
              },
              '$amount', 0,
            ],
          },
        },
      },
    },
  ]);
  const earned = { daily: 0, weekly: 0, pairDaily: 0, ...(totals || {}) };
  const blocked = (label, cap) => new ApiError(
    429,
    `${label} earn cap reached (${cap} credits): these credits stay pending `
    + 'and can be released once the cap window moves on. Credits are for '
    + 'real teaching — teach other students or try again later.'
  );
  if (earned.pairDaily + amount > rules.pairDailyCap) throw blocked('Same-pair daily', rules.pairDailyCap);
  if (earned.daily + amount > rules.dailyEarnCap) throw blocked('Daily', rules.dailyEarnCap);
  if (earned.weekly + amount > rules.weeklyEarnCap) throw blocked('Weekly', rules.weeklyEarnCap);
  return earned;
};

const supportsTransactions = (hello) => Boolean(hello && (hello.setName || hello.msg === 'isdbgrid'));

let transactionSupportCache = null;
const detectTransactionSupport = async () => {
  if (transactionSupportCache !== null) return transactionSupportCache;
  try {
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    transactionSupportCache = supportsTransactions(hello);
  } catch {
    transactionSupportCache = false;
  }
  return transactionSupportCache;
};
// Test hook / reconnects: forget the cached detection result.
const resetTransactionSupportCache = () => { transactionSupportCache = null; };

const round2 = (n) => Math.round(n * 100) / 100;

const grantStarterCredits = async (user) => {
  const reference = `grant:${user._id}`;
  const existing = await CreditTransaction.findOne({ reference });
  if (existing) return existing;
  const updated = await User.findByIdAndUpdate(
    user._id, { $inc: { creditBalance: STARTER_GRANT } }, { new: true }
  );
  return CreditTransaction.create({
    user: user._id, type: 'grant', amount: STARTER_GRANT,
    balanceAfter: round2(updated.creditBalance), reference,
    note: 'Welcome grant — spend these on your first learning sessions',
  });
};

const ledgerPair = ({ from, to, amount, fromBalance, toBalance, session, exchangeRequest, reference, note }) => ([
  {
    user: from, type: 'spend', amount: -amount, balanceAfter: round2(fromBalance),
    counterparty: to, session: session || null, exchangeRequest: exchangeRequest || null,
    reference: `${reference}:spend`, note,
  },
  {
    user: to, type: 'earn', amount, balanceAfter: round2(toBalance),
    counterparty: from, session: session || null, exchangeRequest: exchangeRequest || null,
    reference: `${reference}:earn`, note,
  },
]);

const insufficient = (amount) => new ApiError(
  400,
  `Insufficient skill credits: this session costs ${amount} credit${amount === 1 ? '' : 's'}. `
  + 'Teach a session to earn more credits first.'
);

async function transferWithTransaction(args) {
  const { from, to, amount } = args;
  const dbSession = await mongoose.startSession();
  try {
    let result;
    await dbSession.withTransaction(async () => {
      const debited = await User.findOneAndUpdate(
        { _id: from, creditBalance: { $gte: amount } },
        { $inc: { creditBalance: -amount } },
        { new: true, session: dbSession }
      );
      if (!debited) throw insufficient(amount);
      const credited = await User.findByIdAndUpdate(
        to, { $inc: { creditBalance: amount } }, { new: true, session: dbSession }
      );
      if (!credited) throw new ApiError(404, 'Credit recipient not found');
      const rows = ledgerPair({ ...args, fromBalance: debited.creditBalance, toBalance: credited.creditBalance });
      await CreditTransaction.create(rows, { session: dbSession, ordered: true });
      result = { fromBalance: round2(debited.creditBalance), toBalance: round2(credited.creditBalance), via: 'transaction' };
    });
    return result;
  } finally {
    await dbSession.endSession();
  }
}

async function transferWithFallback(args) {
  const { from, to, amount } = args;
  // Atomic conditional debit: the $gte guard is what prevents negative balances.
  const debited = await User.findOneAndUpdate(
    { _id: from, creditBalance: { $gte: amount } },
    { $inc: { creditBalance: -amount } },
    { new: true }
  );
  if (!debited) throw insufficient(amount);
  let credited = null;
  try {
    credited = await User.findByIdAndUpdate(to, { $inc: { creditBalance: amount } }, { new: true });
    if (!credited) throw new ApiError(404, 'Credit recipient not found');
    const rows = ledgerPair({ ...args, fromBalance: debited.creditBalance, toBalance: credited.creditBalance });
    await CreditTransaction.create(rows, { ordered: true });
  } catch (err) {
    // Compensate: undo the credit (if it happened) and the debit.
    if (credited) await User.findByIdAndUpdate(to, { $inc: { creditBalance: -amount } }).catch(() => {});
    await User.findByIdAndUpdate(from, { $inc: { creditBalance: amount } }).catch(() => {});
    throw err;
  }
  return { fromBalance: round2(debited.creditBalance), toBalance: round2(credited.creditBalance), via: 'fallback' };
}

const transferCredits = async ({ from, to, amount, session = null, exchangeRequest = null, reference, note = '' }) => {
  if (String(from) === String(to)) throw new ApiError(400, 'You cannot transfer credits to yourself');
  if (!amount || amount <= 0) throw new ApiError(400, 'Credit amount must be positive');
  if (!reference) throw new ApiError(500, 'Credit transfer requires an idempotency reference');

  // Idempotent retry: this transfer already happened.
  const existing = await CreditTransaction.findOne({ reference: `${reference}:spend` });
  if (existing) {
    const [fromUser, toUser] = await Promise.all([User.findById(from), User.findById(to)]);
    return {
      fromBalance: round2(fromUser?.creditBalance || 0),
      toBalance: round2(toUser?.creditBalance || 0),
      via: 'idempotent-replay',
    };
  }

  const args = { from, to, amount: round2(amount), session, exchangeRequest, reference, note };
  if (await detectTransactionSupport()) {
    try {
      return await transferWithTransaction(args);
    } catch (err) {
      // Standalone Mongo rejects transactions; fall back instead of failing.
      if (/Transaction numbers are only allowed|not supported|replica set/i.test(err.message || '')) {
        transactionSupportCache = false;
        return transferWithFallback(args);
      }
      throw err;
    }
  }
  return transferWithFallback(args);
};

module.exports = {
  STARTER_GRANT, grantStarterCredits, transferCredits, getCreditRules, assertEarnCaps,
  supportsTransactions, detectTransactionSupport, resetTransactionSupportCache,
};
