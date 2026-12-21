const mongoose = require('mongoose');

// Verified endorsement of a portfolio item. Only a collaborator can endorse:
// someone who completed an exchange with the owner, or a project teammate.
// The source is recorded so the UI can show *why* it is verified.
// One endorsement per person per item (unique index).
const endorsementSchema = new mongoose.Schema(
  {
    portfolioItem: { type: mongoose.Schema.Types.ObjectId, ref: 'PortfolioItem', required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    endorser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    feedback: { type: String, required: true, trim: true, minlength: 3, maxlength: 600 },
    sourceType: { type: String, enum: ['exchange', 'project', 'organisation-challenge'], required: true },
    sourceId: { type: mongoose.Schema.Types.ObjectId, required: true },
  },
  { timestamps: true }
);
endorsementSchema.index({ portfolioItem: 1, endorser: 1 }, { unique: true });
endorsementSchema.index({ owner: 1, createdAt: -1 });

module.exports = mongoose.model('Endorsement', endorsementSchema);
