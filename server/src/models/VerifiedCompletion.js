const mongoose = require('mongoose');

// Proof that a student completed an organisation challenge, with the org's
// rating/feedback and a snapshot of the compensation terms at completion.
// Unique per (challenge, student) so completion can never double-record.
const verifiedCompletionSchema = new mongoose.Schema({
  challenge: { type: mongoose.Schema.Types.ObjectId, ref: 'Challenge', required: true },
  organisation: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role: { type: String, trim: true, maxlength: 80, default: 'Contributor' },
  skills: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },
  rating: { type: Number, required: true, min: 1, max: 5 },
  feedback: { type: String, required: true, trim: true, maxlength: 2000 },
  compensation: {
    type: { type: String, enum: ['paid', 'unpaid', 'credit-based'], required: true },
    amount: { type: Number, default: 0 },
    credits: { type: Number, default: 0 },
    note: { type: String, trim: true, maxlength: 300, default: '' },
    certificateOffered: { type: Boolean, default: false },
    certificateIssuer: { type: String, trim: true, maxlength: 160, default: '' },
  },
  portfolioItem: { type: mongoose.Schema.Types.ObjectId, ref: 'PortfolioItem', default: null },
  completedAt: { type: Date, default: Date.now },
}, { timestamps: true });

verifiedCompletionSchema.index({ challenge: 1, student: 1 }, { unique: true });
verifiedCompletionSchema.index({ student: 1, completedAt: -1 });
verifiedCompletionSchema.index({ organisation: 1, completedAt: -1 });

module.exports = mongoose.model('VerifiedCompletion', verifiedCompletionSchema);
