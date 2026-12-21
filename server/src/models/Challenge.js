const mongoose = require('mongoose');

const STATUSES = ['draft', 'open', 'closed', 'in-progress', 'completed', 'cancelled'];
const COMPENSATION_TYPES = ['paid', 'unpaid', 'credit-based'];
const MODES = ['remote', 'on-site', 'hybrid'];
const ELIGIBILITIES = ['pilot-college', 'all'];
const DEFAULT_TERMS = 'By accepting, you agree to work on this challenge in good faith, '
  + 'communicate with the organisation through SkillSwap, submit your deliverables by the '
  + 'deadline, and let the organisation use the submitted work for the purpose described. '
  + 'Compensation and any certificate are as stated on the challenge.';

const teamMemberSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role: { type: String, trim: true, maxlength: 80, default: 'Contributor' },
  termsAcceptedAt: { type: Date, default: null },
  // invited = accepted by the org but terms not yet accepted by the student;
  // only 'active' members get workspace access.
  status: { type: String, enum: ['invited', 'active', 'completed'], default: 'invited' },
}, { _id: false });

const announcementSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  body: { type: String, trim: true, maxlength: 2000, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

// A real-world problem posted by a verified organisation for a student team.
const challengeSchema = new mongoose.Schema({
  organisation: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 160 },
  problemDescription: { type: String, required: true, trim: true, maxlength: 4000 },
  requiredSkills: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },
  category: { type: String, trim: true, maxlength: 60, default: 'Other' },
  deadline: { type: Date, default: null },
  deliverables: { type: [{ type: String, trim: true, maxlength: 200 }], default: [] },
  teamSize: { type: Number, default: 3, min: 1, max: 20 },
  location: {
    city: { type: String, trim: true, maxlength: 80, default: 'Pune' },
    area: { type: String, trim: true, maxlength: 80, default: '' },
    mode: { type: String, enum: MODES, default: 'remote' },
  },
  eligibility: { type: String, enum: ELIGIBILITIES, default: 'all' },
  pilotCollege: { type: String, trim: true, maxlength: 120, default: '' },
  compensation: {
    type: { type: String, enum: COMPENSATION_TYPES, required: true },
    amount: { type: Number, default: 0, min: 0 }, // INR, for 'paid' (recorded, not processed)
    credits: { type: Number, default: 0, min: 0 }, // per student, for 'credit-based'
    note: { type: String, trim: true, maxlength: 300, default: '' },
  },
  certificateOffered: { type: Boolean, default: false },
  certificateIssuer: { type: String, trim: true, maxlength: 160, default: '' },
  termsText: { type: String, trim: true, maxlength: 4000, default: DEFAULT_TERMS },
  status: { type: String, enum: STATUSES, default: 'draft' },
  teamMembers: { type: [teamMemberSchema], default: [] },
  announcements: { type: [announcementSchema], default: [] },
  workspaceProject: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
  moderation: {
    flagged: { type: Boolean, default: false },
    removed: { type: Boolean, default: false },
    reason: { type: String, trim: true, maxlength: 500, default: '' },
  },
  completedAt: { type: Date, default: null },
}, { timestamps: true });

challengeSchema.index({ status: 1, deadline: 1 });
challengeSchema.index({ organisation: 1, createdAt: -1 });
challengeSchema.index({ category: 1, status: 1 });
challengeSchema.index({ 'compensation.type': 1, status: 1 });
challengeSchema.index({ 'teamMembers.student': 1 });
challengeSchema.index(
  { title: 'text', problemDescription: 'text', requiredSkills: 'text', category: 'text' },
  { name: 'challenge_search_text' }
);

challengeSchema.statics.STATUSES = STATUSES;
challengeSchema.statics.COMPENSATION_TYPES = COMPENSATION_TYPES;
challengeSchema.statics.MODES = MODES;
challengeSchema.statics.ELIGIBILITIES = ELIGIBILITIES;
challengeSchema.statics.DEFAULT_TERMS = DEFAULT_TERMS;

module.exports = mongoose.model('Challenge', challengeSchema);
