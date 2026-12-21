const mongoose = require('mongoose');

// A mentorship is a directed teaching relationship: the mentor teaches `skill`
// to the mentee through scheduled sessions (see LearningSession). It is kept
// separate from ExchangeRequest (a two-way swap) because credits, goals and
// progress tracking hang off the mentorship.
const goalSchema = new mongoose.Schema(
  { text: { type: String, required: true, trim: true, maxlength: 200 }, done: { type: Boolean, default: false } },
  { _id: true }
);

const mentorshipSchema = new mongoose.Schema(
  {
    mentor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    mentee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    skill: { type: String, required: true, trim: true, maxlength: 60 },
    message: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: ['pending', 'active', 'declined', 'completed', 'cancelled'], default: 'pending' },
    goals: { type: [goalSchema], default: [] },
    exchangeRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'ExchangeRequest', default: null },
  },
  { timestamps: true }
);
mentorshipSchema.index({ mentor: 1, status: 1, createdAt: -1 });
mentorshipSchema.index({ mentee: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Mentorship', mentorshipSchema);
