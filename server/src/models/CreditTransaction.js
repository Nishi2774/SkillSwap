const mongoose = require('mongoose');

// Immutable ledger entry for the skill-credit economy.
// amount is signed: positive = credits gained, negative = credits spent.
// `reference` is a unique idempotency key (e.g. "session:<id>:spend") so a
// retried/double completion can never charge or pay twice.
const creditTransactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['grant', 'earn', 'spend', 'adjust'], required: true },
    amount: { type: Number, required: true },
    balanceAfter: { type: Number, required: true, min: 0 },
    counterparty: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningSession', default: null },
    exchangeRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'ExchangeRequest', default: null },
    reference: { type: String, required: true, unique: true },
    note: { type: String, trim: true, maxlength: 300, default: '' },
  },
  { timestamps: true }
);
creditTransactionSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('CreditTransaction', creditTransactionSchema);
