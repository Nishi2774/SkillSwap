const mongoose = require('mongoose');

// One conversation per pair of students (pairKey = the two user ids, sorted).
// A conversation may only be created once the pair has an accepted exchange.
const conversationSchema = new mongoose.Schema(
  {
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
    pairKey: { type: String, required: true, unique: true, index: true },
    exchangeRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'ExchangeRequest' },
    lastMessage: { type: String, trim: true, maxlength: 2000, default: '' },
    lastMessageAt: { type: Date, default: Date.now },
    lastMessageBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
conversationSchema.index({ participants: 1, lastMessageAt: -1 });

conversationSchema.statics.pairKeyFor = (a, b) => [String(a), String(b)].sort().join(':');

module.exports = mongoose.model('Conversation', conversationSchema);
