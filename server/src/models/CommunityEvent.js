const mongoose = require('mongoose');

// A skill-sharing event organised by a campus community.
const communityEventSchema = new mongoose.Schema(
  {
    community: { type: mongoose.Schema.Types.ObjectId, ref: 'Community', required: true },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    startsAt: { type: Date, required: true },
    mode: { type: String, enum: ['online', 'in-person', 'hybrid'], default: 'in-person' },
    location: { type: String, trim: true, maxlength: 200, default: '' },
    capacity: { type: Number, default: 0, min: 0, max: 1000 }, // 0 = unlimited
    attendees: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);
communityEventSchema.index({ community: 1, startsAt: 1 });
communityEventSchema.index({ startsAt: 1 });

module.exports = mongoose.model('CommunityEvent', communityEventSchema);
