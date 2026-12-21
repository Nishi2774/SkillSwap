const mongoose = require('mongoose');

const STATUSES = ['applied', 'shortlisted', 'accepted', 'rejected', 'withdrawn'];

// A student's application to an organisation challenge. One row per
// (challenge, student); withdrawing then re-applying reactivates the row.
const challengeApplicationSchema = new mongoose.Schema({
  challenge: { type: mongoose.Schema.Types.ObjectId, ref: 'Challenge', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  coverNote: { type: String, trim: true, maxlength: 2000, default: '' },
  skillsExplanation: { type: String, trim: true, maxlength: 2000, default: '' },
  portfolioItems: [{ type: mongoose.Schema.Types.ObjectId, ref: 'PortfolioItem' }],
  availability: { type: String, trim: true, maxlength: 300, default: '' },
  status: { type: String, enum: STATUSES, default: 'applied' },
  orgMessage: { type: String, trim: true, maxlength: 1000, default: '' },
  rejectionReason: { type: String, trim: true, maxlength: 1000, default: '' },
  termsAcceptedAt: { type: Date, default: null },
}, { timestamps: true });

challengeApplicationSchema.index({ challenge: 1, student: 1 }, { unique: true });
challengeApplicationSchema.index({ student: 1, createdAt: -1 });
challengeApplicationSchema.index({ challenge: 1, status: 1 });

challengeApplicationSchema.statics.STATUSES = STATUSES;
module.exports = mongoose.model('ChallengeApplication', challengeApplicationSchema);
