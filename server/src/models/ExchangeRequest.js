const mongoose = require('mongoose');

const exchangeRequestSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Skill the sender offers to teach / wants to learn in return.
    offeredSkill: { type: String, required: true, trim: true, maxlength: 60 },
    wantedSkill: { type: String, required: true, trim: true, maxlength: 60 },
    message: { type: String, trim: true, maxlength: 500, default: '' },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'cancelled'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

exchangeRequestSchema.index({ from: 1, to: 1, status: 1 });

module.exports = mongoose.model('ExchangeRequest', exchangeRequestSchema);
