process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

// Vision-alignment round: Perfect Swap matching, learner-confirmed credit
// release with dispute/auto-confirm/earn-cap anti-abuse, learning outcomes
// and transparent wallet rules.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const User = require('../src/models/User');
const Mentorship = require('../src/models/Mentorship');
const LearningSession = require('../src/models/LearningSession');
const CreditTransaction = require('../src/models/CreditTransaction');
const ExchangeRequest = require('../src/models/ExchangeRequest');
const Project = require('../src/models/Project');
const PortfolioItem = require('../src/models/PortfolioItem');
const Endorsement = require('../src/models/Endorsement');
const VerifiedCompletion = require('../src/models/VerifiedCompletion');
const Challenge = require('../src/models/Challenge');
const Review = require('../src/models/Review');
const Report = require('../src/models/Report');
const { sweepAutoConfirmations } = require('../src/controllers/sessionController');

let mongo;
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const skill = (name, category = 'Programming') => ({ name, category, level: 'Intermediate' });
const users = {};

const register = async (key, name, offered, wanted, college = 'Vision College') => {
  const res = await request(app).post('/api/auth/register').send({
    name, email: `${key}@vision.dev`, password: 'secret123', college,
    skillsOffered: offered, skillsWanted: wanted,
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  users[key] = { token: res.body.token, id: res.body.user._id, name };
  return users[key];
};

const makeSession = async (teacher, learner, {
  durationHours = 1, status = 'confirmed', confirmationRequestedAt = null, topic = 'Python basics',
} = {}) => {
  const mentorship = await Mentorship.create({
    mentor: teacher.id, mentee: learner.id, skill: 'Python', status: 'active',
    goals: [{ text: 'Ship a script', done: true }, { text: 'Learn testing', done: false }],
  });
  return LearningSession.create({
    mentorship: mentorship._id, teacher: teacher.id, learner: learner.id, topic,
    scheduledAt: new Date(Date.now() + 86400000), durationHours, status,
    proposedBy: learner.id, confirmationRequestedAt,
  });
};
const balanceOf = async (u) => (await User.findById(u.id)).creditBalance;
const setBalance = (u, n) => User.findByIdAndUpdate(u.id, { creditBalance: n });

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { args: ['--wiredTigerCacheSizeGB', '0.25'] } });
  await mongoose.connect(mongo.getUri());
  // Me wants 4 skills, teaches Python. `perfect` teaches one wanted skill
  // and wants Python among many (low % but a Perfect Swap); `oneway`
  // teaches everything I want but wants nothing I teach (higher %).
  await register('me', 'Me Student', [skill('Python')],
    [skill('Design', 'Design'), skill('Guitar', 'Music'), skill('Spanish', 'Languages'), skill('French', 'Languages')]);
  await register('perfect', 'Perfect Partner', [skill('Design', 'Design')],
    ['Python', 'React', 'Node', 'SQL', 'Go', 'Rust', 'Java', 'C'].map((n) => skill(n)), 'Sort College');
  await register('oneway', 'Oneway Teacher',
    [skill('Design', 'Design'), skill('Guitar', 'Music'), skill('Spanish', 'Languages'), skill('French', 'Languages')],
    [skill('Cooking', 'Other')], 'Sort College');
  await register('teacher', 'Teacher T', [skill('Python')], [skill('Design', 'Design')]);
  await register('learner', 'Learner L', [skill('Design', 'Design')], [skill('Python')]);
  await register('admin', 'Admin A', [], []);
  await User.findByIdAndUpdate(users.admin.id, { role: 'admin' });
});
after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

test('browse: perfectSwap filter and sort=perfectSwap put reciprocal fits first', async () => {
  const byMatch = await request(app)
    .get('/api/users?search=Sort%20College&sort=match').set(auth(users.me.token));
  assert.equal(byMatch.status, 200);
  assert.equal(byMatch.body.users[0]._id, users.oneway.id); // higher raw %
  assert.equal(byMatch.body.users[0].isPerfectSwap, false);

  const bySwap = await request(app)
    .get('/api/users?search=Sort%20College&sort=perfectSwap').set(auth(users.me.token));
  assert.equal(bySwap.body.users[0]._id, users.perfect.id);
  assert.equal(bySwap.body.users[0].isPerfectSwap, true);
  assert.deepEqual(bySwap.body.users[0].reciprocalSkills,
    { theyTeachYou: ['Design'], youTeachThem: ['Python'] });
  assert.match(bySwap.body.users[0].matchReasons[0],
    /^Perfect swap: you teach Python ↔ they teach Design$/);

  const only = await request(app)
    .get('/api/users?perfectSwap=true').set(auth(users.me.token));
  assert.ok(only.body.users.length >= 1);
  assert.ok(only.body.users.every((u) => u.isPerfectSwap));
  assert.ok(!only.body.users.some((u) => u._id === users.oneway.id));

  const bad = await request(app).get('/api/users?perfectSwap=maybe').set(auth(users.me.token));
  assert.equal(bad.status, 400);

  const recs = await request(app).get('/api/users/recommendations?limit=10')
    .set(auth(users.me.token));
  assert.equal(recs.body.users[0].isPerfectSwap, true);
  assert.ok(recs.body.users.every((u) => 'reciprocalSkills' in u));
});

test('dispute freezes credits, opens a report, admin release pays the teacher', async () => {
  await setBalance(users.teacher, 2);
  await setBalance(users.learner, 5);
  const session = await makeSession(users.teacher, users.learner, { topic: 'Loops and lists' });

  const marked = await request(app).patch(`/api/sessions/${session._id}`)
    .set(auth(users.teacher.token)).send({ status: 'completed' });
  assert.equal(marked.body.session.status, 'awaiting_confirmation');
  assert.equal(await balanceOf(users.learner), 5);

  const noReason = await request(app).post(`/api/sessions/${session._id}/dispute`)
    .set(auth(users.learner.token)).send({});
  assert.equal(noReason.status, 400);

  const teacherDispute = await request(app).post(`/api/sessions/${session._id}/dispute`)
    .set(auth(users.teacher.token)).send({ reason: 'I taught it' });
  assert.equal(teacherDispute.status, 403);

  const disputed = await request(app).post(`/api/sessions/${session._id}/dispute`)
    .set(auth(users.learner.token)).send({ reason: 'Session never happened' });
  assert.equal(disputed.status, 200);
  assert.equal(disputed.body.session.status, 'disputed');
  assert.equal(disputed.body.session.disputeReason, 'Session never happened');
  assert.equal(await balanceOf(users.teacher), 2); // frozen
  assert.equal(await balanceOf(users.learner), 5);

  const report = await Report.findOne({ targetType: 'session', targetId: session._id });
  assert.ok(report);
  assert.equal(report.status, 'open');
  const adminNotifs = await request(app).get('/api/notifications').set(auth(users.admin.token));
  assert.ok(adminNotifs.body.notifications.some((n) => n.type === 'session_disputed'));
  const adminReports = await request(app).get('/api/admin/reports?status=open')
    .set(auth(users.admin.token));
  const listed = adminReports.body.reports.find((r) => r.targetType === 'session');
  assert.equal(listed.targetName, 'Loops and lists');

  const patchWhileDisputed = await request(app).patch(`/api/sessions/${session._id}`)
    .set(auth(users.learner.token)).send({ status: 'completed' });
  assert.equal(patchWhileDisputed.status, 409);

  const studentResolve = await request(app)
    .post(`/api/admin/sessions/${session._id}/resolve`)
    .set(auth(users.learner.token)).send({ outcome: 'cancel' });
  assert.equal(studentResolve.status, 403);

  const badOutcome = await request(app)
    .post(`/api/admin/sessions/${session._id}/resolve`)
    .set(auth(users.admin.token)).send({ outcome: 'refund' });
  assert.equal(badOutcome.status, 400);

  const released = await request(app)
    .post(`/api/admin/sessions/${session._id}/resolve`)
    .set(auth(users.admin.token)).send({ outcome: 'release' });
  assert.equal(released.status, 200);
  assert.equal(released.body.session.status, 'completed');
  assert.equal(released.body.session.resolution, 'release');
  assert.equal(await balanceOf(users.teacher), 3);
  assert.equal(await balanceOf(users.learner), 4);
  assert.equal((await Report.findById(report._id)).status, 'resolved');
  const learnerNotifs = await request(app).get('/api/notifications').set(auth(users.learner.token));
  assert.ok(learnerNotifs.body.notifications.some((n) => n.type === 'session_dispute_resolved'));
});

test('admin cancel of a dispute moves no credits', async () => {
  const session = await makeSession(users.teacher, users.learner, { topic: 'Functions' });
  await request(app).patch(`/api/sessions/${session._id}`)
    .set(auth(users.teacher.token)).send({ status: 'completed' });
  await request(app).post(`/api/sessions/${session._id}/dispute`)
    .set(auth(users.learner.token)).send({ reason: 'Teacher was 40 minutes late' });
  const cancelled = await request(app)
    .post(`/api/admin/sessions/${session._id}/resolve`)
    .set(auth(users.admin.token)).send({ outcome: 'cancel' });
  assert.equal(cancelled.body.session.status, 'cancelled');
  assert.equal(cancelled.body.session.resolution, 'cancel');
  assert.equal(cancelled.body.session.creditsTransferred, false);
  assert.equal(await balanceOf(users.teacher), 3);
  assert.equal(await balanceOf(users.learner), 4);
});

test('learner direct completion pays; no-show never moves credits', async () => {
  const direct = await makeSession(users.teacher, users.learner, { topic: 'Dicts', durationHours: 0.5 });
  const done = await request(app).patch(`/api/sessions/${direct._id}`)
    .set(auth(users.learner.token)).send({ status: 'completed' });
  assert.equal(done.body.session.status, 'completed');
  assert.equal(await balanceOf(users.teacher), 3.5);
  assert.equal(await balanceOf(users.learner), 3.5);

  const noShow = await makeSession(users.teacher, users.learner, { topic: 'Ghosted' });
  const marked = await request(app).patch(`/api/sessions/${noShow._id}`)
    .set(auth(users.teacher.token)).send({ status: 'no-show' });
  assert.equal(marked.body.session.status, 'no-show');
  assert.equal(await balanceOf(users.teacher), 3.5);
  assert.equal(await balanceOf(users.learner), 3.5);
});

test('auto-confirm sweep settles stale sessions, leaves insufficient ones awaiting', async () => {
  const stale = await makeSession(users.teacher, users.learner, {
    topic: 'Stale session', status: 'awaiting_confirmation',
    confirmationRequestedAt: new Date(Date.now() - 100 * 3600000),
  });
  const fresh = await makeSession(users.teacher, users.learner, {
    topic: 'Fresh session', status: 'awaiting_confirmation',
    confirmationRequestedAt: new Date(),
  });
  const result = await sweepAutoConfirmations();
  assert.equal(result.confirmed, 1);
  assert.equal((await LearningSession.findById(stale._id)).status, 'completed');
  assert.equal((await LearningSession.findById(fresh._id)).status, 'awaiting_confirmation');
  assert.equal(await balanceOf(users.teacher), 4.5);
  assert.equal(await balanceOf(users.learner), 2.5);

  // Insufficient balance: sweep skips, session stays awaiting (documented).
  await register('broke', 'Broke B', [skill('Design', 'Design')], [skill('Python')]);
  await setBalance(users.broke, 0);
  const stuck = await makeSession(users.teacher, users.broke, {
    topic: 'Cannot pay yet', status: 'awaiting_confirmation',
    confirmationRequestedAt: new Date(Date.now() - 100 * 3600000),
  });
  const second = await sweepAutoConfirmations();
  assert.equal(second.confirmed, 0);
  assert.equal(second.skipped, 1);
  assert.equal((await LearningSession.findById(stuck._id)).status, 'awaiting_confirmation');

  // Lazy sweep on GET /api/sessions once the learner can pay.
  await setBalance(users.broke, 3);
  const list = await request(app).get('/api/sessions?status=completed')
    .set(auth(users.broke.token));
  assert.ok(list.body.sessions.some((s) => s._id === String(stuck._id)));
  assert.equal(await balanceOf(users.broke), 2);
});

test('earn caps block credit release with 429 and no partial state', async () => {
  // Teacher already earned 1 session credit today from this learner
  // (the auto-confirmed stale session above, plus earlier ones).
  const session = await makeSession(users.teacher, users.learner, { topic: 'Cap test' });
  await request(app).patch(`/api/sessions/${session._id}`)
    .set(auth(users.teacher.token)).send({ status: 'completed' });
  const teacherBefore = await balanceOf(users.teacher);
  const learnerBefore = await balanceOf(users.learner);
  try {
    process.env.CREDIT_PAIR_DAILY_CAP = '1';
    const pairBlocked = await request(app).post(`/api/sessions/${session._id}/confirm`)
      .set(auth(users.learner.token));
    assert.equal(pairBlocked.status, 429);
    assert.match(pairBlocked.body.message, /Same-pair daily earn cap/);

    delete process.env.CREDIT_PAIR_DAILY_CAP;
    process.env.CREDIT_DAILY_EARN_CAP = '1';
    const dailyBlocked = await request(app).post(`/api/sessions/${session._id}/confirm`)
      .set(auth(users.learner.token));
    assert.equal(dailyBlocked.status, 429);
    assert.match(dailyBlocked.body.message, /Daily earn cap/);
  } finally {
    delete process.env.CREDIT_PAIR_DAILY_CAP;
    delete process.env.CREDIT_DAILY_EARN_CAP;
  }
  assert.equal((await LearningSession.findById(session._id)).status, 'awaiting_confirmation');
  assert.equal(await balanceOf(users.teacher), teacherBefore);
  assert.equal(await balanceOf(users.learner), learnerBefore);

  // With default caps the same confirm succeeds.
  const ok = await request(app).post(`/api/sessions/${session._id}/confirm`)
    .set(auth(users.learner.token));
  assert.equal(ok.status, 200);
  assert.equal(ok.body.session.status, 'completed');
});

test('wallet exposes rules, fairness and named counterparties with reasons', async () => {
  const res = await request(app).get('/api/credits/me').set(auth(users.learner.token));
  assert.equal(res.status, 200);
  assert.equal(res.body.rules.creditsPerHour, 1);
  assert.equal(res.body.rules.welcomeGrant, 2);
  assert.equal(res.body.rules.noCashValue, true);
  assert.equal(res.body.wallet.rules.dailyEarnCap, 8);
  assert.ok(res.body.fairness.hoursLearned > 0);
  assert.equal(res.body.fairness.creditsSpent, res.body.wallet.totalSpent);
  const spend = res.body.transactions.find((t) => t.type === 'spend');
  assert.equal(spend.counterparty.name, 'Teacher T');
  assert.match(spend.note, /learner-confirmed/);
});

test('outcomes aggregate real learning, teaching, building and credits', async () => {
  const me = await register('outcome', 'Outcome O', [skill('Python')], [skill('Design', 'Design')]);
  const peer = await register('peer', 'Peer P', [skill('Design', 'Design')], [skill('Python')]);
  const org = await register('org', 'Org O', [], []);
  await User.findByIdAndUpdate(org.id, { role: 'organisation' });

  const teachMentorship = await Mentorship.create({
    mentor: me.id, mentee: peer.id, skill: 'Python', status: 'active', goals: [],
  });
  const learnMentorship = await Mentorship.create({
    mentor: peer.id, mentee: me.id, skill: 'Design', status: 'active',
    goals: [{ text: 'Figma basics', done: true }, { text: 'Design system', done: false }],
  });
  const now = Date.now();
  await LearningSession.create([
    {
      mentorship: teachMentorship._id, teacher: me.id, learner: peer.id, topic: 'Python deep dive',
      scheduledAt: new Date(now - 86400000), durationHours: 2, status: 'completed',
      proposedBy: peer.id, creditsTransferred: true, completedAt: new Date(now - 86400000),
    },
    {
      mentorship: learnMentorship._id, teacher: peer.id, learner: me.id, topic: 'Design critique',
      scheduledAt: new Date(now - 2 * 86400000), durationHours: 1, status: 'completed',
      proposedBy: me.id, creditsTransferred: true, completedAt: new Date(now - 2 * 86400000),
    },
  ]);
  const exchange = await ExchangeRequest.create({
    from: me.id, to: peer.id, offeredSkill: 'Python', wantedSkill: 'Design',
    status: 'completed', completedAt: new Date(now - 3 * 86400000), completedBy: me.id,
  });
  await Review.create({
    exchangeRequest: exchange._id, reviewer: peer.id, reviewee: me.id,
    rating: 4, comment: 'Clear Python teaching',
  });
  await Project.create([
    {
      owner: me.id, title: 'Bakery site', description: 'A real site for a bakery',
      status: 'completed', completedAt: new Date(now - 4 * 86400000),
      members: [{ user: me.id, role: 'Lead' }, { user: peer.id, role: 'Designer' }],
    },
    {
      owner: peer.id, title: 'Study app', description: 'Flashcards for juniors',
      status: 'in-progress', members: [{ user: peer.id }, { user: me.id }],
    },
  ]);
  const item = await PortfolioItem.create({
    user: me.id, title: 'Bakery site build', skills: ['Python'],
  });
  await Endorsement.create({
    portfolioItem: item._id, owner: me.id, endorser: peer.id,
    feedback: 'Shipped on time', sourceType: 'exchange', sourceId: exchange._id,
  });
  const challenge = await Challenge.create({
    organisation: org.id, createdBy: org.id, title: 'Donation tracker',
    problemDescription: 'Track donations for a kitchen',
    compensation: { type: 'unpaid' },
  });
  await VerifiedCompletion.create({
    challenge: challenge._id, organisation: org.id, student: me.id, rating: 5,
    feedback: 'Excellent work', compensation: { type: 'unpaid' },
    completedAt: new Date(now - 5 * 86400000),
  });
  await CreditTransaction.create([
    {
      user: me.id, type: 'earn', amount: 2, balanceAfter: 4, counterparty: peer.id,
      reference: 'outcome:earn', note: 'Session: Python deep dive (2h)',
    },
    {
      user: me.id, type: 'spend', amount: -1, balanceAfter: 3, counterparty: peer.id,
      reference: 'outcome:spend', note: 'Session: Design critique (1h)',
    },
  ]);
  await setBalance(me, 3);

  const res = await request(app).get('/api/users/me/outcomes').set(auth(me.token));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(res.body.summary, {
    sessionsCompleted: 2, hoursTaught: 2, hoursLearned: 1, exchangesCompleted: 1,
    projectsJoined: 2, projectsCompleted: 1, portfolioItems: 1,
    endorsementsReceived: 1, verifiedRecords: 1, creditsEarned: 2,
    creditsSpent: 1, creditsBalance: 3, exchangeBalanceHours: 1,
  });
  assert.deepEqual(res.body.skillsLearning, [
    { skill: 'Design', sessions: 1, hours: 1, goalsTotal: 2, goalsDone: 1 },
  ]);
  assert.deepEqual(res.body.skillsTeaching, [
    { skill: 'Python', learners: 1, hours: 2, averageRating: 4 },
  ]);
  const types = res.body.timeline.map((t) => t.type);
  assert.deepEqual(types, [
    'endorsement', 'session_completed', 'session_completed',
    'exchange_completed', 'project_completed', 'verified_challenge',
  ]);
  assert.ok(res.body.timeline.length <= 30);
  assert.match(res.body.timeline[1].description, /Taught Peer P/);
  assert.match(res.body.timeline[2].description, /Learned from Peer P/);

  // Organisation accounts get a clear 403 (documented choice).
  const orgRes = await request(app).get('/api/users/me/outcomes').set(auth(org.token));
  assert.equal(orgRes.status, 403);
});
