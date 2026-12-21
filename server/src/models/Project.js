const mongoose = require('mongoose');
const User = require('./User');

const memberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, trim: true, maxlength: 80, default: 'Contributor' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);
const applicationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, trim: true, maxlength: 80, default: 'Contributor' },
    message: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);
const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: ['todo', 'doing', 'done'], default: 'todo' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: true, timestamps: true }
);

// Real project collaboration: students form a team around a small project,
// split responsibilities into tasks, and finish with portfolio-ready work.
const projectSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 1500 },
    category: { type: String, enum: User.CATEGORIES, default: 'Other' },
    skillsNeeded: { type: [String], default: [] },
    rolesNeeded: { type: [String], default: [] },
    maxTeamSize: { type: Number, default: 5, min: 2, max: 20 },
    status: { type: String, enum: ['open', 'in-progress', 'completed', 'cancelled'], default: 'open' },
    members: { type: [memberSchema], default: [] },
    applications: { type: [applicationSchema], default: [] },
    tasks: { type: [taskSchema], default: [] },
    completedAt: { type: Date, default: null },
    // Set when this project is the workspace backing an organisation challenge.
    challenge: { type: mongoose.Schema.Types.ObjectId, ref: 'Challenge', default: null },
  },
  { timestamps: true }
);
projectSchema.index({ status: 1, createdAt: -1 });
projectSchema.index({ category: 1, status: 1 });
projectSchema.index({ owner: 1, createdAt: -1 });
projectSchema.index({ 'members.user': 1 });
projectSchema.index({ title: 'text', description: 'text', skillsNeeded: 'text' }, { name: 'project_search_text' });

projectSchema.methods.isMember = function (userId) {
  return String(this.owner) === String(userId)
    || this.members.some((m) => String(m.user._id || m.user) === String(userId));
};

module.exports = mongoose.model('Project', projectSchema);
