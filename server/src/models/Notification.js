const mongoose = require('mongoose');

const TYPES = [
  'exchange_request', 'request_accepted', 'request_rejected', 'request_cancelled',
  'exchange_completed', 'new_message', 'new_review',
  'mentorship_request', 'mentorship_accepted', 'mentorship_declined',
  'session_proposed', 'session_confirmed', 'session_declined', 'session_cancelled',
  'session_completed', 'credits_earned', 'session_awaiting_confirmation',
  'session_disputed', 'session_dispute_resolved',
  'project_application', 'project_accepted', 'project_rejected', 'project_task_assigned',
  'project_completed', 'portfolio_endorsement', 'community_event',
  'organisation_verified', 'organisation_rejected', 'organisation_suspended',
  'challenge_application', 'application_status', 'challenge_terms',
  'challenge_announcement', 'challenge_submission', 'submission_review',
  'challenge_completed', 'challenge_moderation', 'report_resolved',
];

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // recipient
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    type: { type: String, enum: TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    body: { type: String, trim: true, maxlength: 400, default: '' },
    link: { type: String, trim: true, default: '/dashboard' },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);
notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

notificationSchema.statics.TYPES = TYPES;
module.exports = mongoose.model('Notification', notificationSchema);
