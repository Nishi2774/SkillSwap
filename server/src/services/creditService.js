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
  STARTER_GRANT, grantStarterCredits, transferCredits,
  supportsTransactions, detectTransactionSupport, resetTransactionSupportCache,
};
