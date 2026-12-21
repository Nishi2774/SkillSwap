const mongoose = require('mongoose');

// One scheduled learning session inside a mentorship. Credit release is
// learner-confirmed (anti-abuse): the teacher marking a session completed
// moves it to 'awaiting_confirmation' with NO credits moved; the learner
// then confirms (credits transfer learner -> teacher, 1 per hour,
// durationHours supports 0.5 increments) or disputes (credits frozen until
// an admin resolves). If the learner does neither within
// SESSION_AUTO_CONFIRM_HOURS, a lazy sweep auto-confirms. A learner marking
// completion directly releases credits immediately — they are the payer.
// No-show / cancelled sessions never move credits; repeated no-shows stay
// visible in session history, outcomes and reporting.
const learningSessionSchema = new mongoose.Schema(
  {
    mentorship: { type: mongoose.Schema.Types.ObjectId, ref: 'Mentorship', required: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    learner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    topic: { type: String, required: true, trim: true, maxlength: 160 },
    scheduledAt: { type: Date, required: true },
    durationHours: {
      type: Number, required: true, min: 0.5, max: 4,
      validate: {
        validator: (v) => Number.isInteger(v * 2),
        message: 'Duration must be in 0.5 hour increments',
      },
    },
    mode: { type: String, enum: ['online', 'in-person'], default: 'online' },
    location: { type: String, trim: true, maxlength: 200, default: '' },
    status: {
      type: String,
      enum: ['proposed', 'confirmed', 'declined', 'cancelled', 'completed', 'no-show', 'awaiting_confirmation', 'disputed'],
      default: 'proposed',
    },
    proposedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    progressNotes: { type: String, trim: true, maxlength: 1000, default: '' },
    creditsTransferred: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    completedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // Learner-confirmation / dispute lifecycle (see header comment).
    confirmationRequestedAt: { type: Date, default: null },
    disputeReason: { type: String, trim: true, maxlength: 1000, default: '' },
    disputedAt: { type: Date, default: null },
    disputedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
    resolution: { type: String, enum: ['release', 'cancel', null], default: null },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
learningSessionSchema.index({ teacher: 1, scheduledAt: 1 });
learningSessionSchema.index({ learner: 1, scheduledAt: 1 });
learningSessionSchema.index({ mentorship: 1, scheduledAt: -1 });
learningSessionSchema.index({ status: 1, scheduledAt: 1 });
learningSessionSchema.index({ status: 1, confirmationRequestedAt: 1 });

module.exports = mongoose.model('LearningSession', learningSessionSchema);
