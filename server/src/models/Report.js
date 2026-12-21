const mongoose = require('mongoose');

const REASONS = ['fake-certificate', 'suspicious', 'payment-issue', 'misleading', 'other'];

// A student report about an organisation, a challenge or a disputed
// learning session (targetType 'session', created by the dispute flow),
// triaged by admins.
const reportSchema = new mongoose.Schema({
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  targetType: { type: String, enum: ['organisation', 'challenge', 'session'], required: true },
  targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
  reason: { type: String, enum: REASONS, required: true },
  details: { type: String, trim: true, maxlength: 2000, default: '' },
  status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open' },
  adminNotes: { type: String, trim: true, maxlength: 2000, default: '' },
  resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  resolvedAt: { type: Date, default: null },
}, { timestamps: true });

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ reporter: 1, createdAt: -1 });
reportSchema.index({ targetType: 1, targetId: 1 });

reportSchema.statics.REASONS = REASONS;
module.exports = mongoose.model('Report', reportSchema);
