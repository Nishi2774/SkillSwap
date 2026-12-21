const LearningSession = require('../models/LearningSession');
const Mentorship = require('../models/Mentorship');
const ExchangeRequest = require('../models/ExchangeRequest');
const Project = require('../models/Project');
const PortfolioItem = require('../models/PortfolioItem');
const Endorsement = require('../models/Endorsement');
const VerifiedCompletion = require('../models/VerifiedCompletion');
const CreditTransaction = require('../models/CreditTransaction');
const Review = require('../models/Review');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/users/me/outcomes — "Learn something. Teach something. Build
// something." as real, derived numbers for the signed-in student:
//   { summary, skillsLearning, skillsTeaching, timeline }
// Everything is computed from completed sessions / exchanges / projects /
// portfolio / endorsements / verified completions / the credit ledger /
// mentorship goals — nothing is a stored vanity counter. Students only:
// organisation and admin accounts get 403 (they have their own dashboards).
const round2 = (n) => Math.round(n * 100) / 100;

const getMyOutcomes = asyncHandler(async (req, res) => {
  if ((req.user.role || 'student') !== 'student') {
    throw new ApiError(403, 'Learning outcomes are available on student accounts');
  }
  const me = req.user._id;
  const [
    sessions, exchanges, projects, portfolioItems, endorsements,
    verified, mentorships, ledger, reviews, freshUser,
  ] = await Promise.all([
    LearningSession.find({ status: 'completed', $or: [{ teacher: me }, { learner: me }] })
      .populate('mentorship', 'skill')
      .populate('teacher', 'name')
      .populate('learner', 'name')
      .sort({ completedAt: -1 }),
    ExchangeRequest.find({
      status: 'completed', $or: [{ from: me }, { to: me }],
    }).populate('from', 'name').populate('to', 'name').sort({ completedAt: -1 }),
    Project.find({ $or: [{ owner: me }, { 'members.user': me }] }).sort({ updatedAt: -1 }),
    PortfolioItem.countDocuments({ user: me }),
    Endorsement.find({ owner: me })
      .populate('endorser', 'name').populate('portfolioItem', 'title')
      .sort({ createdAt: -1 }),
    VerifiedCompletion.find({ student: me })
      .populate('challenge', 'title').populate('organisation', 'name')
      .sort({ completedAt: -1 }),
    Mentorship.find({ $or: [{ mentor: me }, { mentee: me }] }),
    CreditTransaction.aggregate([
      { $match: { user: me } },
      {
        $group: {
          _id: null,
          earned: { $sum: { $cond: [{ $eq: ['$type', 'earn'] }, '$amount', 0] } },
          spent: { $sum: { $cond: [{ $eq: ['$type', 'spend'] }, { $abs: '$amount' }, 0] } },
        },
      },
    ]),
    Review.find({ reviewee: me }).populate('exchangeRequest', 'from to offeredSkill wantedSkill'),
    User.findById(me).select('creditBalance averageRating ratingCount'),
  ]);

  const taught = sessions.filter((s) => String(s.teacher._id) === String(me));
  const learned = sessions.filter((s) => String(s.learner._id) === String(me));
  const hoursTaught = round2(taught.reduce((sum, s) => sum + s.durationHours, 0));
  const hoursLearned = round2(learned.reduce((sum, s) => sum + s.durationHours, 0));
  const creditsEarned = round2(ledger[0]?.earned || 0);
  const creditsSpent = round2(ledger[0]?.spent || 0);

  const summary = {
    sessionsCompleted: sessions.length,
    hoursTaught,
    hoursLearned,
    exchangesCompleted: exchanges.length,
    projectsJoined: projects.length,
    projectsCompleted: projects.filter((p) => p.status === 'completed').length,
    portfolioItems,
    endorsementsReceived: endorsements.length,
    verifiedRecords: verified.length,
    creditsEarned,
    creditsSpent,
    creditsBalance: round2(freshUser?.creditBalance || 0),
    // Positive = taught more hours than learned (net giver), and vice versa.
    exchangeBalanceHours: round2(hoursTaught - hoursLearned),
  };

  // Skills I'm learning: completed learner sessions + mentorship goals.
  const learning = new Map();
  const learningEntry = (skill) => {
    if (!learning.has(skill)) {
      learning.set(skill, { skill, sessions: 0, hours: 0, goalsTotal: 0, goalsDone: 0 });
    }
    return learning.get(skill);
  };
  for (const s of learned) {
    const entry = learningEntry(s.mentorship?.skill || s.topic);
    entry.sessions += 1;
    entry.hours = round2(entry.hours + s.durationHours);
  }
  for (const m of mentorships.filter((x) => String(x.mentee) === String(me))) {
    const entry = learningEntry(m.skill);
    entry.goalsTotal += (m.goals || []).length;
    entry.goalsDone += (m.goals || []).filter((g) => g.done).length;
  }
  const skillsLearning = [...learning.values()]
    .sort((a, b) => b.hours - a.hours || b.sessions - a.sessions);

  // Skills I teach: completed teacher sessions, distinct learners, and the
  // average exchange-review rating for that skill (null until reviewed).
  const ratingsBySkill = new Map();
  for (const review of reviews) {
    const ex = review.exchangeRequest;
    if (!ex) continue;
    // The skill I taught in that exchange: offered if I sent it, else the
    // skill the sender wanted from me.
    const skill = String(ex.from) === String(me) ? ex.offeredSkill : ex.wantedSkill;
    if (!skill) continue;
    const rows = ratingsBySkill.get(skill) || [];
    rows.push(review.rating);
    ratingsBySkill.set(skill, rows);
  }
  const teaching = new Map();
  for (const s of taught) {
    const skill = s.mentorship?.skill || s.topic;
    if (!teaching.has(skill)) {
      teaching.set(skill, { skill, learners: new Set(), hours: 0 });
    }
    const entry = teaching.get(skill);
    entry.learners.add(String(s.learner._id));
    entry.hours = round2(entry.hours + s.durationHours);
  }
  const skillsTeaching = [...teaching.values()].map((entry) => {
    const ratings = ratingsBySkill.get(entry.skill) || [];
    return {
      skill: entry.skill,
      learners: entry.learners.size,
      hours: entry.hours,
      averageRating: ratings.length
        ? round2(ratings.reduce((a, b) => a + b, 0) / ratings.length)
        : null,
    };
  }).sort((a, b) => b.hours - a.hours);

  const timeline = [
    ...sessions.map((s) => {
      const iTaught = String(s.teacher._id) === String(me);
      const other = iTaught ? s.learner : s.teacher;
      return {
        type: 'session_completed',
        title: s.topic,
        description: iTaught
          ? `Taught ${other?.name || 'a student'} for ${s.durationHours}h (${s.mentorship?.skill || 'session'})`
          : `Learned from ${other?.name || 'a student'} for ${s.durationHours}h (${s.mentorship?.skill || 'session'})`,
        date: s.completedAt || s.updatedAt,
      };
    }),
    ...exchanges.map((ex) => ({
      type: 'exchange_completed',
      title: `${ex.offeredSkill} ↔ ${ex.wantedSkill}`,
      description: `Completed a skill exchange with ${
        String(ex.from._id) === String(me) ? ex.to?.name : ex.from?.name}`,
      date: ex.completedAt || ex.updatedAt,
    })),
    ...projects.filter((p) => p.status === 'completed').map((p) => ({
      type: 'project_completed',
      title: p.title,
      description: 'Built something: project completed with your team',
      date: p.completedAt || p.updatedAt,
    })),
    ...endorsements.map((e) => ({
      type: 'endorsement',
      title: e.portfolioItem?.title || 'Portfolio endorsement',
      description: `${e.endorser?.name || 'A collaborator'} endorsed your work: “${e.feedback}”`,
      date: e.createdAt,
    })),
    ...verified.map((v) => ({
      type: 'verified_challenge',
      title: v.challenge?.title || 'Verified challenge',
      description: `Verified completion with ${v.organisation?.name || 'an organisation'} (${v.rating}/5)`,
      date: v.completedAt || v.createdAt,
    })),
  ]
    .filter((item) => item.date)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 30);

  res.json({ success: true, summary, skillsLearning, skillsTeaching, timeline });
});

module.exports = { getMyOutcomes };
