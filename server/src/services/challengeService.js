const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');

// Shared challenge helpers: compensation/publish validation and the
// Project-backed workspace.

const ORG_POPULATE = 'name avatarUrl role organisation';
const STUDENT_POPULATE = 'name college avatarUrl averageRating ratingCount skillsOffered role';

const populateChallenge = (query) => query
  .populate('organisation', ORG_POPULATE)
  .populate('teamMembers.student', STUDENT_POPULATE)
  .populate('announcements.createdBy', 'name avatarUrl role');

// Validates the business rules that express-validator can't express on a
// merged (create or update) challenge payload. Throws ApiError(400).
const validateChallengeRules = (data, { publishing = false } = {}) => {
  const comp = data.compensation || {};
  if (!comp.type) throw new ApiError(400, 'compensation.type is required (paid, unpaid or credit-based)');
  if (comp.type === 'paid' && !(Number(comp.amount) > 0)) {
    throw new ApiError(400, 'Paid challenges must state an amount greater than 0');
  }
  if (comp.type === 'credit-based' && !(Number(comp.credits) > 0)) {
    throw new ApiError(400, 'Credit-based challenges must state credits greater than 0');
  }
  if (data.certificateOffered && !String(data.certificateIssuer || '').trim()) {
    throw new ApiError(400, 'certificateIssuer is required when a certificate is offered');
  }
  if (data.teamSize !== undefined && (Number(data.teamSize) < 1 || Number(data.teamSize) > 20)) {
    throw new ApiError(400, 'teamSize must be between 1 and 20');
  }
  if (publishing) {
    if (!data.deadline || new Date(data.deadline) <= new Date()) {
      throw new ApiError(400, 'A future deadline is required to publish a challenge');
    }
    if (data.eligibility === 'pilot-college' && !String(data.pilotCollege || '').trim()) {
      throw new ApiError(400, 'pilotCollege is required for pilot-college eligibility');
    }
  }
};

const assertOrgVerified = (user) => {
  if (user.organisation?.verificationStatus !== 'verified') {
    throw new ApiError(
      403,
      'Your organisation must be verified by an admin before publishing challenges. '
      + 'You can save drafts while verification is pending.'
    );
  }
};

const isOwner = (challenge, user) => Boolean(user)
  && String(challenge.organisation?._id || challenge.organisation) === String(user._id);
const teamEntry = (challenge, userId) => (challenge.teamMembers || [])
  .find((m) => String(m.student?._id || m.student) === String(userId));
const isActiveMember = (challenge, userId) => {
  const entry = teamEntry(challenge, userId);
  return Boolean(entry && ['active', 'completed'].includes(entry.status));
};

// The workspace is backed by a linked Project (owner = organisation user,
// members = org lead + active students) so tasks reuse the project task
// model/endpoints. Created lazily: on first accept or first workspace access.
// Members are re-synced on every call so terms acceptance is reflected.
const ensureWorkspaceProject = async (challenge) => {
  const activeIds = challenge.teamMembers
    .filter((m) => ['active', 'completed'].includes(m.status))
    .map((m) => ({ user: m.student?._id || m.student, role: m.role || 'Contributor' }));
  let project = challenge.workspaceProject
    ? await Project.findById(challenge.workspaceProject?._id || challenge.workspaceProject)
    : null;
  if (!project) {
    project = await Project.create({
      owner: challenge.organisation?._id || challenge.organisation,
      title: challenge.title.slice(0, 120),
      description: (challenge.problemDescription || challenge.title).slice(0, 1500),
      category: 'Other',
      skillsNeeded: challenge.requiredSkills || [],
      maxTeamSize: Math.min(20, Math.max(2, (challenge.teamSize || 3) + 1)),
      status: challenge.status === 'completed' ? 'completed' : 'in-progress',
      challenge: challenge._id,
      members: [
        { user: challenge.organisation?._id || challenge.organisation, role: 'Organisation lead' },
        ...activeIds,
      ],
    });
    challenge.workspaceProject = project._id;
    await challenge.save();
    return project;
  }
  // Sync membership: org lead + currently active/completed students.
  const wanted = new Map();
  wanted.set(String(challenge.organisation?._id || challenge.organisation), 'Organisation lead');
  for (const m of activeIds) wanted.set(String(m.user), m.role);
  const current = new Map(project.members.map((m) => [String(m.user?._id || m.user), m]));
  let changed = false;
  for (const [id, role] of wanted) {
    if (!current.has(id)) { project.members.push({ user: id, role }); changed = true; }
  }
  const kept = project.members.filter((m) => wanted.has(String(m.user?._id || m.user)));
  if (kept.length !== project.members.length) { project.members = kept; changed = true; }
  if (!project.challenge) { project.challenge = challenge._id; changed = true; }
  if (changed) await project.save();
  return project;
};

const populateProject = (query) => query
  .populate('owner', 'name avatarUrl role organisation')
  .populate('members.user', STUDENT_POPULATE)
  .populate('tasks.assignee', STUDENT_POPULATE)
  .populate('tasks.createdBy', 'name avatarUrl role');

module.exports = {
  ORG_POPULATE, STUDENT_POPULATE, populateChallenge, validateChallengeRules,
  assertOrgVerified, isOwner, teamEntry, isActiveMember,
  ensureWorkspaceProject, populateProject,
};
