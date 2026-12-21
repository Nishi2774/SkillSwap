const mongoose = require('mongoose');

// A deliverable submitted by an active challenge team member for org review.
// Link/fileUrl metadata only (no binary upload) to bound scope.
const challengeSubmissionSchema = new mongoose.Schema({
  challenge: { type: mongoose.Schema.Types.ObjectId, ref: 'Challenge', required: true },
  submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  link: { type: String, trim: true, maxlength: 500, default: '' },
  note: { type: String, trim: true, maxlength: 2000, default: '' },
  fileUrl: { type: String, trim: true, maxlength: 500, default: '' },
  status: { type: String, enum: ['submitted', 'approved', 'changes-requested'], default: 'submitted' },
  feedback: { type: String, trim: true, maxlength: 2000, default: '' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null },
}, { timestamps: true });

challengeSubmissionSchema.index({ challenge: 1, createdAt: -1 });
module.exports = mongoose.model('ChallengeSubmission', challengeSubmissionSchema);
