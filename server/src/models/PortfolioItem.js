const mongoose = require('mongoose');

// Proof of skills: a piece of real work on a student's profile, optionally
// linked to the project or exchange where it was produced.
const portfolioItemSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    skills: { type: [String], default: [] },
    link: { type: String, trim: true, maxlength: 300, default: '' },
    imageUrl: { type: String, trim: true, default: '' },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    exchangeRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'ExchangeRequest', default: null },
    // Organisation-challenge completions create a verified item automatically.
    source: { type: String, enum: ['manual', 'organisation-challenge'], default: 'manual' },
    verified: { type: Boolean, default: false },
    organisation: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    challenge: { type: mongoose.Schema.Types.ObjectId, ref: 'Challenge', default: null },
  },
  { timestamps: true }
);
portfolioItemSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('PortfolioItem', portfolioItemSchema);
