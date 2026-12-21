const Mentorship = require('../models/Mentorship');
const LearningSession = require('../models/LearningSession');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notify } = require('../services/notificationService');

const PUBLIC = 'name college avatarUrl skillsOffered skillsWanted averageRating ratingCount completedExchangesCount creditBalance';
const populate = (q) => q.populate('mentor', PUBLIC).populate('mentee', PUBLIC);

// Attach session progress (counts + hours) to mentorships for the UI.
const withProgress = async (mentorships) => {
  const ids = mentorships.map((m) => m._id);
  const stats = await LearningSession.aggregate([
    { $match: { mentorship: { $in: ids }, status: 'completed' } },
    { $group: { _id: '$mentorship', sessions: { $sum: 1 }, hours: { $sum: '$durationHours' } } },
  ]);
  const byId = new Map(stats.map((s) => [String(s._id), s]));
  return mentorships.map((m) => {
    const obj = m.toJSON ? m.toJSON() : m;
    const s = byId.get(String(obj._id));
    return { ...obj, completedSessions: s?.sessions || 0, completedHours: s?.hours || 0 };
  });
};

// POST /api/mentorships { mentor, skill, message?, goals? }
const createMentorship = asyncHandler(async (req, res) => {
  const { mentor, skill, message, goals } = req.body;
  if (String(mentor) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot request mentorship from yourself');
  }
  const mentorUser = await User.findById(mentor);
  if (!mentorUser) throw new ApiError(404, 'Mentor not found');
  const teaches = (mentorUser.skillsOffered || []).some(
    (s) => s.name.trim().toLowerCase() === skill.trim().toLowerCase()
  );
  if (!teaches) throw new ApiError(400, `${mentorUser.name} does not list ${skill} as a skill they teach`);
  const duplicate = await Mentorship.findOne({
    mentor, mentee: req.user._id, skill: new RegExp(`^${skill.trim()}$`, 'i'),
    status: { $in: ['pending', 'active'] },
  });
  if (duplicate) throw new ApiError(409, 'You already have a pending or active mentorship for this skill with this mentor');

  const mentorship = await Mentorship.create({
    mentor, mentee: req.user._id, skill, message,
    goals: (goals || []).map((text) => ({ text, done: false })),
  });
  await notify({
    user: mentor, actor: req.user._id, type: 'mentorship_request',
    title: `${req.user.name} requested ${skill} mentorship`,
    body: message || 'Accept to start scheduling learning sessions.', link: '/sessions',
  });
  res.status(201).json({ success: true, mentorship: await populate(Mentorship.findById(mentorship._id)) });
});

// GET /api/mentorships?role=mentor|mentee&status=
const listMentorships = asyncHandler(async (req, res) => {
  const { role, status } = req.query;
  const filter = role === 'mentor' ? { mentor: req.user._id }
    : role === 'mentee' ? { mentee: req.user._id }
      : { $or: [{ mentor: req.user._id }, { mentee: req.user._id }] };
  if (status) filter.status = status;
  const mentorships = await populate(Mentorship.find(filter).sort({ createdAt: -1 }));
  res.json({ success: true, count: mentorships.length, mentorships: await withProgress(mentorships) });
});

// PATCH /api/mentorships/:id { status } — mentor accepts/declines, either ends it.
const updateMentorship = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const mentorship = await Mentorship.findById(req.params.id);
  if (!mentorship) throw new ApiError(404, 'Mentorship not found');
  const isMentor = String(mentorship.mentor) === String(req.user._id);
  const isMentee = String(mentorship.mentee) === String(req.user._id);
  if (!isMentor && !isMentee) throw new ApiError(403, 'You are not part of this mentorship');

  if (mentorship.status === 'pending') {
    if ((status === 'active' || status === 'declined') && !isMentor) {
      throw new ApiError(403, 'Only the mentor can accept or decline a mentorship request');
    }
    if (status === 'cancelled' && !isMentee) {
      throw new ApiError(403, 'Only the mentee can withdraw a pending request');
    }
    if (status === 'completed') throw new ApiError(409, 'A pending mentorship cannot be completed');
  } else if (mentorship.status === 'active') {
    if (!['completed', 'cancelled'].includes(status)) {
      throw new ApiError(409, `Mentorship is already ${mentorship.status}`);
    }
  } else {
    throw new ApiError(409, `Mentorship is already ${mentorship.status} and cannot be changed`);
  }

  mentorship.status = status;
  await mentorship.save();
  const other = isMentor ? mentorship.mentee : mentorship.mentor;
  const notes = {
    active: ['mentorship_accepted', `${req.user.name} accepted your ${mentorship.skill} mentorship`, 'You can now schedule learning sessions.', '/sessions'],
    declined: ['mentorship_declined', `${req.user.name} declined the ${mentorship.skill} mentorship`, 'Explore other mentors for this skill.', '/browse'],
    completed: ['session_completed', `${req.user.name} marked your ${mentorship.skill} mentorship complete`, 'Great work — consider leaving a review.', '/sessions'],
    cancelled: ['session_cancelled', `${req.user.name} cancelled the ${mentorship.skill} mentorship`, '', '/sessions'],
  };
  if (notes[status]) {
    const [type, title, body, link] = notes[status];
    await notify({ user: other, actor: req.user._id, type, title, body, link });
  }
  res.json({ success: true, mentorship: await populate(Mentorship.findById(mentorship._id)) });
});

// PUT /api/mentorships/:id/goals { goals: [{text, done}] } — progress tracking.
const updateGoals = asyncHandler(async (req, res) => {
  const mentorship = await Mentorship.findById(req.params.id);
  if (!mentorship) throw new ApiError(404, 'Mentorship not found');
  const isParty = [mentorship.mentor, mentorship.mentee].some((id) => String(id) === String(req.user._id));
  if (!isParty) throw new ApiError(403, 'You are not part of this mentorship');
  mentorship.goals = (req.body.goals || []).map((g) => ({ text: g.text, done: Boolean(g.done) }));
  await mentorship.save();
  const [withStats] = await withProgress([await populate(Mentorship.findById(mentorship._id))]);
  res.json({ success: true, mentorship: withStats });
});

module.exports = { createMentorship, listMentorships, updateMentorship, updateGoals, withProgress };
