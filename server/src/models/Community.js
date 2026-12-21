const mongoose = require('mongoose');

const memberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['owner', 'admin', 'member'], default: 'member' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

// Campus community / club. `isVerified` is granted manually (admin sets the
// flag in the database after checking the institution/club) — there is no
// self-service verification, which is documented in the README.
const communitySchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    institution: { type: String, trim: true, maxlength: 160, default: '' },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    type: { type: String, enum: ['campus', 'club', 'community'], default: 'campus' },
    isVerified: { type: Boolean, default: false },
    members: { type: [memberSchema], default: [] },
  },
  { timestamps: true }
);
communitySchema.index({ type: 1, createdAt: -1 });
communitySchema.index({ 'members.user': 1 });
communitySchema.index({ name: 'text', institution: 'text', description: 'text' }, { name: 'community_search_text' });

communitySchema.methods.memberRole = function (userId) {
  const member = this.members.find((m) => String(m.user._id || m.user) === String(userId));
  return member ? member.role : null;
};
communitySchema.methods.isAdmin = function (userId) {
  return String(this.owner) === String(userId) || ['owner', 'admin'].includes(this.memberRole(userId));
};

module.exports = mongoose.model('Community', communitySchema);
