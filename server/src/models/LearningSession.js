const mongoose = require('mongoose');

// One scheduled learning session inside a mentorship. Completing a confirmed
// session transfers credits from learner to teacher: 1 credit per hour
// (durationHours supports 0.5 increments).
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
      enum: ['proposed', 'confirmed', 'declined', 'cancelled', 'completed', 'no-show'],
      default: 'proposed',
    },
    proposedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    progressNotes: { type: String, trim: true, maxlength: 1000, default: '' },
    creditsTransferred: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    completedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
learningSessionSchema.index({ teacher: 1, scheduledAt: 1 });
learningSessionSchema.index({ learner: 1, scheduledAt: 1 });
learningSessionSchema.index({ mentorship: 1, scheduledAt: -1 });
learningSessionSchema.index({ status: 1, scheduledAt: 1 });

module.exports = mongoose.model('LearningSession', learningSessionSchema);
