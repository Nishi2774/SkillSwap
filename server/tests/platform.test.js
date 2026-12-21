process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const { computeMatch } = require('../src/utils/matching');
const { supportsTransactions, transferCredits, STARTER_GRANT } = require('../src/services/creditService');

let mongo;
let tokenA; let tokenB; let tokenC;
let idA; let idB; let idC;
let mentorshipId; let sessionId; let projectId; let portfolioId; let communityId; let eventId;
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const future = (days = 1) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { args: ['--wiredTigerCacheSizeGB', '0.25'] } });
  await mongoose.connect(mongo.getUri());
  const mk = (name, email, offered, wanted) => ({
    name, email, password: 'secret123', college: 'Test College',
    skillsOffered: offered, skillsWanted: wanted,
    availability: [{ day: 'Sat', slots: ['evening'] }, { day: 'Sun', slots: ['morning'] }],
    learningGoals: ['Build a portfolio', 'Get an internship'],
    sessionMode: 'online',
  });
  const a = await request(app).post('/api/auth/register').send(mk('Dev A', 'dev@test.dev',
    [{ name: 'React', category: 'Programming', level: 'Advanced' }],
    [{ name: 'UI Design', category: 'Design', level: 'Beginner' }]));
  const b = await request(app).post('/api/auth/register').send(mk('Designer B', 'designer@test.dev',
    [{ name: 'UI Design', category: 'Design', level: 'Advanced' }, { name: 'Figma', category: 'Design', level: 'Intermediate' }],
    [{ name: 'React', category: 'Programming', level: 'Beginner' }]));
  const c = await request(app).post('/api/auth/register').send(mk('Outsider C', 'outsider@test.dev',
    [{ name: 'Cooking', category: 'Other', level: 'Intermediate' }],
    [{ name: 'Dancing', category: 'Sports', level: 'Beginner' }]));
  tokenA = a.body.token; idA = a.body.user._id;
  tokenB = b.body.token; idB = b.body.user._id;
  tokenC = c.body.token; idC = c.body.user._id;
  assert.equal(a.body.user.creditBalance, STARTER_GRANT);
});
after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

test('matching v2: availability, goals, experience and reasons are explainable', () => {
  const me = {
    skillsOffered: [{ name: 'React', level: 'Advanced' }],
    skillsWanted: [{ name: 'UI Design', level: 'Beginner' }],
    availability: [{ day: 'Sat', slots: ['evening'] }],
    learningGoals: ['Build a portfolio'], sessionMode: 'online',
  };
  const other = {
    skillsOffered: [{ name: 'UI Design', level: 'Advanced' }],
    skillsWanted: [{ name: 'React', level: 'Beginner' }],
    availability: [{ day: 'Sat', slots: ['evening'] }],
    learningGoals: ['build a portfolio'], sessionMode: 'online',
    averageRating: 5, ratingCount: 2, completedExchangesCount: 3,
  };
  const match = computeMatch(me, other);
  assert.equal(match.matchPercentage, 100);
  assert.equal(match.matchBreakdown.availability, 100);
  assert.equal(match.matchBreakdown.goals, 100);
  assert.equal(match.isPerfectSwap, true);
  assert.deepEqual(match.reciprocalSkills, { theyTeachYou: ['UI Design'], youTeachThem: ['React'] });
  assert.match(match.matchReasons[0], /^Perfect swap: you teach React ↔ they teach UI Design$/);
  assert.ok(match.matchReasons.some((r) => r.includes('Teaches UI Design')));
  assert.ok(match.matchReasons.some((r) => r.includes('Both free Sat evenings')));
  assert.ok(match.matchReasons.some((r) => r.includes('Shared learning goal')));

  // No skill overlap = no match, however compatible everything else is.
  const none = computeMatch(me, { ...other, skillsOffered: [{ name: 'Cooking' }], skillsWanted: [{ name: 'Dancing' }] });
  assert.equal(none.matchPercentage, 0);
  assert.equal(none.isPerfectSwap, false);
  assert.deepEqual(none.reciprocalSkills, { theyTeachYou: [], youTeachThem: [] });

  // Conflicting availability lowers the score.
  const busy = computeMatch(me, { ...other, availability: [{ day: 'Mon', slots: ['morning'] }] });
  assert.ok(busy.matchPercentage < match.matchPercentage);
  assert.equal(busy.matchBreakdown.availability, 0);
});

test('browse exposes match reasons and breakdown', async () => {
  const res = await request(app).get('/api/users?sort=match').set(auth(tokenA));
  assert.equal(res.status, 200);
  const designer = res.body.users.find((u) => u._id === idB);
  assert.ok(designer.matchPercentage >= 90);
  assert.ok(designer.matchReasons.length >= 2);
  assert.equal(typeof designer.matchBreakdown.skillFit, 'number');
  assert.equal(designer.isPerfectSwap, true); // A teaches React, B teaches UI Design
  assert.deepEqual(designer.reciprocalSkills.theyTeachYou, ['UI Design']);
  assert.deepEqual(designer.reciprocalSkills.youTeachThem, ['React']);
});

test('starter grant lands in the wallet with a ledger entry', async () => {
  const res = await request(app).get('/api/credits/me').set(auth(tokenB));
  assert.equal(res.status, 200);
  assert.equal(res.body.wallet.balance, STARTER_GRANT);
  assert.equal(res.body.wallet.totalGranted, STARTER_GRANT);
  assert.equal(res.body.transactions[0].type, 'grant');
  assert.deepEqual(res.body.rules, {
    creditsPerHour: 1, welcomeGrant: STARTER_GRANT, autoConfirmHours: 72,
    dailyEarnCap: 8, weeklyEarnCap: 30, pairDailyCap: 4, noCashValue: true,
  });
  assert.deepEqual(res.body.fairness, {
    hoursTaught: 0, hoursLearned: 0, creditsEarned: 0, creditsSpent: 0,
  });
});

test('mentorship lifecycle: request, duplicate blocked, mentor accepts', async () => {
  const badSkill = await request(app).post('/api/mentorships').set(auth(tokenB))
    .send({ mentor: idA, skill: 'Astrophysics' });
  assert.equal(badSkill.status, 400);

  const created = await request(app).post('/api/mentorships').set(auth(tokenB))
    .send({ mentor: idA, skill: 'React', message: 'Teach me React please', goals: ['Build a React app'] });
  assert.equal(created.status, 201);
  assert.equal(created.body.mentorship.status, 'pending');
  mentorshipId = created.body.mentorship._id;

  const duplicate = await request(app).post('/api/mentorships').set(auth(tokenB))
    .send({ mentor: idA, skill: 'React' });
  assert.equal(duplicate.status, 409);

  const menteeAccept = await request(app).patch(`/api/mentorships/${mentorshipId}`)
    .set(auth(tokenB)).send({ status: 'active' });
  assert.equal(menteeAccept.status, 403);

  const accepted = await request(app).patch(`/api/mentorships/${mentorshipId}`)
    .set(auth(tokenA)).send({ status: 'active' });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.mentorship.status, 'active');
});

test('teacher completion awaits learner confirmation; confirm transfers credits exactly once', async () => {
  const proposed = await request(app).post('/api/sessions').set(auth(tokenB)).send({
    mentorship: mentorshipId, topic: 'React components and hooks',
    scheduledAt: future(), durationHours: 1.5, mode: 'online',
  });
  assert.equal(proposed.status, 201);
  sessionId = proposed.body.session._id;

  const selfConfirm = await request(app).patch(`/api/sessions/${sessionId}`)
    .set(auth(tokenB)).send({ status: 'confirmed' });
  assert.equal(selfConfirm.status, 403);

  const confirmed = await request(app).patch(`/api/sessions/${sessionId}`)
    .set(auth(tokenA)).send({ status: 'confirmed' });
  assert.equal(confirmed.status, 200);

  // Teacher (A) marking complete does NOT move credits any more.
  const marked = await request(app).patch(`/api/sessions/${sessionId}`)
    .set(auth(tokenA)).send({ status: 'completed', progressNotes: 'Built a counter app' });
  assert.equal(marked.status, 200);
  assert.equal(marked.body.session.status, 'awaiting_confirmation');
  assert.equal(marked.body.session.creditsTransferred, false);
  assert.ok(marked.body.session.confirmationRequestedAt);
  assert.equal(marked.body.credits, undefined);
  const walletBefore = await request(app).get('/api/credits/me').set(auth(tokenB));
  assert.equal(walletBefore.body.wallet.balance, 2); // unchanged until confirm
  const notifB = await request(app).get('/api/notifications').set(auth(tokenB));
  assert.ok(notifB.body.notifications.some((n) => n.type === 'session_awaiting_confirmation'));

  // The teacher cannot confirm their own session.
  const teacherConfirm = await request(app).post(`/api/sessions/${sessionId}/confirm`)
    .set(auth(tokenA));
  assert.equal(teacherConfirm.status, 403);

  // Learner (B) confirms: credits move exactly once.
  const completed = await request(app).post(`/api/sessions/${sessionId}/confirm`)
    .set(auth(tokenB));
  assert.equal(completed.status, 200);
  assert.equal(completed.body.session.status, 'completed');
  assert.equal(completed.body.session.creditsTransferred, true);
  assert.equal(completed.body.credits.fromBalance, 0.5); // B: 2 - 1.5
  assert.equal(completed.body.credits.toBalance, 3.5); // A: 2 + 1.5

  const again = await request(app).patch(`/api/sessions/${sessionId}`)
    .set(auth(tokenA)).send({ status: 'completed' });
  assert.equal(again.status, 409);
  const reconfirm = await request(app).post(`/api/sessions/${sessionId}/confirm`)
    .set(auth(tokenB));
  assert.equal(reconfirm.status, 409);

  const walletB = await request(app).get('/api/credits/me').set(auth(tokenB));
  assert.equal(walletB.body.wallet.balance, 0.5);
  assert.equal(walletB.body.wallet.totalSpent, 1.5);
  assert.equal(walletB.body.wallet.hoursLearned, 1.5);
  const walletA = await request(app).get('/api/credits/me').set(auth(tokenA));
  assert.equal(walletA.body.wallet.totalEarned, 1.5);
  assert.equal(walletA.body.wallet.hoursTaught, 1.5);

  const list = await request(app).get('/api/mentorships').set(auth(tokenB));
  assert.equal(list.body.mentorships[0].completedSessions, 1);
  assert.equal(list.body.mentorships[0].completedHours, 1.5);
});

test('insufficient credits block learner confirmation and leave the session awaiting', async () => {
  const proposed = await request(app).post('/api/sessions').set(auth(tokenA)).send({
    mentorship: mentorshipId, topic: 'Advanced hooks deep dive',
    scheduledAt: future(2), durationHours: 2, mode: 'online',
  });
  const id = proposed.body.session._id;
  await request(app).patch(`/api/sessions/${id}`).set(auth(tokenB)).send({ status: 'confirmed' });
  const marked = await request(app).patch(`/api/sessions/${id}`)
    .set(auth(tokenA)).send({ status: 'completed' });
  assert.equal(marked.status, 200);
  assert.equal(marked.body.session.status, 'awaiting_confirmation');
  const completed = await request(app).post(`/api/sessions/${id}/confirm`)
    .set(auth(tokenB));
  assert.equal(completed.status, 400);
  assert.match(completed.body.message, /Insufficient skill credits/);

  const sessions = await request(app).get('/api/sessions?status=awaiting_confirmation').set(auth(tokenA));
  assert.ok(sessions.body.sessions.some((s) => s._id === id));
  const walletB = await request(app).get('/api/credits/me').set(auth(tokenB));
  assert.equal(walletB.body.wallet.balance, 0.5); // unchanged, never negative
});

test('credit service: transaction detection, self-transfer and idempotent replay', async () => {
  assert.equal(supportsTransactions({ setName: 'rs0' }), true);
  assert.equal(supportsTransactions({}), false);
  assert.equal(supportsTransactions(null), false);

  await assert.rejects(
    transferCredits({ from: idA, to: idA, amount: 1, reference: 'test:self' }),
    /yourself/
  );
  const first = await transferCredits({
    from: idA, to: idC, amount: 0.5, reference: 'test:manual-1', note: 'Manual test transfer',
  });
  const replay = await transferCredits({
    from: idA, to: idC, amount: 0.5, reference: 'test:manual-1', note: 'Manual test transfer',
  });
  assert.equal(replay.via, 'idempotent-replay');
  assert.equal(replay.fromBalance, first.fromBalance);
  const walletC = await request(app).get('/api/credits/me').set(auth(tokenC));
  assert.equal(walletC.body.wallet.balance, 2.5); // grant 2 + 0.5, charged once
});

test('active mentorship unlocks chat without an exchange', async () => {
  const res = await request(app).post('/api/chat/messages').set(auth(tokenB))
    .send({ recipientId: idA, text: 'Thanks for the React session!' });
  assert.equal(res.status, 201);
  const partners = await request(app).get('/api/chat/partners').set(auth(tokenB));
  assert.ok(partners.body.partners.some((p) => p.partner._id === idA));
});

test('project collaboration: apply, accept, tasks, authorisation, complete', async () => {
  const created = await request(app).post('/api/projects').set(auth(tokenA)).send({
    title: 'Website for local bakery', description: 'A designer + developer build a real site.',
    category: 'Programming', skillsNeeded: ['React', 'UI Design'],
    rolesNeeded: ['UI Designer', 'Developer'], maxTeamSize: 4,
  });
  assert.equal(created.status, 201);
  projectId = created.body.project._id;

  const outsiderTask = await request(app).post(`/api/projects/${projectId}/tasks`)
    .set(auth(tokenC)).send({ title: 'Sneaky task' });
  assert.equal(outsiderTask.status, 403);

  const applied = await request(app).post(`/api/projects/${projectId}/apply`)
    .set(auth(tokenB)).send({ role: 'UI Designer', message: 'I can design it in Figma' });
  assert.equal(applied.status, 201);
  const applicationId = applied.body.project.applications[0]._id;

  const accepted = await request(app)
    .patch(`/api/projects/${projectId}/applications/${applicationId}`)
    .set(auth(tokenA)).send({ status: 'accepted' });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.project.members.length, 2);
  assert.equal(accepted.body.project.status, 'in-progress');

  const task = await request(app).post(`/api/projects/${projectId}/tasks`)
    .set(auth(tokenA)).send({ title: 'Design homepage in Figma', assignee: idB });
  assert.equal(task.status, 201);
  const taskId = task.body.project.tasks[0]._id;

  const done = await request(app).patch(`/api/projects/${projectId}/tasks/${taskId}`)
    .set(auth(tokenB)).send({ status: 'done' });
  assert.equal(done.status, 200);
  assert.equal(done.body.project.tasks[0].status, 'done');

  const completed = await request(app).patch(`/api/projects/${projectId}`)
    .set(auth(tokenA)).send({ status: 'completed' });
  assert.equal(completed.body.project.status, 'completed');
  assert.ok(completed.body.project.completedAt);

  const list = await request(app).get('/api/projects?search=bakery').set(auth(tokenC));
  assert.equal(list.body.total, 1);
});

test('proof of skills: portfolio item + verified collaborator endorsement rules', async () => {
  const created = await request(app).post('/api/portfolio').set(auth(tokenB))
    .field('title', 'Bakery website UI')
    .field('description', 'Designed the full site in Figma, shipped with Dev A.')
    .field('skills', 'UI Design, Figma')
    .field('link', 'https://example.com/bakery')
    .field('project', projectId);
  assert.equal(created.status, 201);
  portfolioId = created.body.item._id;
  assert.deepEqual(created.body.item.skills, ['UI Design', 'Figma']);

  const selfEndorse = await request(app).post(`/api/portfolio/${portfolioId}/endorse`)
    .set(auth(tokenB)).send({ feedback: 'I am great' });
  assert.equal(selfEndorse.status, 400);

  const outsider = await request(app).post(`/api/portfolio/${portfolioId}/endorse`)
    .set(auth(tokenC)).send({ feedback: 'Looks nice from outside' });
  assert.equal(outsider.status, 403);

  const endorsed = await request(app).post(`/api/portfolio/${portfolioId}/endorse`)
    .set(auth(tokenA)).send({ feedback: 'Designer B delivered a beautiful, usable UI on time.' });
  assert.equal(endorsed.status, 201);
  assert.equal(endorsed.body.endorsement.sourceType, 'project');

  const duplicate = await request(app).post(`/api/portfolio/${portfolioId}/endorse`)
    .set(auth(tokenA)).send({ feedback: 'Again!' });
  assert.equal(duplicate.status, 409);

  const list = await request(app).get(`/api/portfolio/user/${idB}`).set(auth(tokenA));
  assert.equal(list.body.items[0].endorsementCount, 1);
  assert.equal(list.body.items[0].endorsements[0].endorser.name, 'Dev A');
});

test('campus communities: create, join, admin-only events, RSVP rules', async () => {
  const created = await request(app).post('/api/communities').set(auth(tokenA)).send({
    name: 'Frigga Coding Club', institution: 'Test College',
    description: 'Weekly skill-sharing meetups.', type: 'club',
  });
  assert.equal(created.status, 201);
  communityId = created.body.community._id;
  assert.equal(created.body.community.isVerified, false);

  const joined = await request(app).post(`/api/communities/${communityId}/join`).set(auth(tokenB));
  assert.equal(joined.status, 200);
  const rejoin = await request(app).post(`/api/communities/${communityId}/join`).set(auth(tokenB));
  assert.equal(rejoin.status, 409);

  const memberEvent = await request(app).post(`/api/communities/${communityId}/events`)
    .set(auth(tokenB)).send({ title: 'Member event', startsAt: future(3) });
  assert.equal(memberEvent.status, 403);

  const event = await request(app).post(`/api/communities/${communityId}/events`)
    .set(auth(tokenA)).send({
      title: 'React + Design skill-share evening', startsAt: future(3),
      mode: 'in-person', location: 'Library hall', capacity: 30,
    });
  assert.equal(event.status, 201);
  eventId = event.body.event._id;

  const rsvp = await request(app)
    .post(`/api/communities/${communityId}/events/${eventId}/rsvp`)
    .set(auth(tokenB)).send({ attending: true });
  assert.equal(rsvp.status, 200);
  assert.equal(rsvp.body.event.attendees.length, 2);

  const outsiderRsvp = await request(app)
    .post(`/api/communities/${communityId}/events/${eventId}/rsvp`)
    .set(auth(tokenC)).send({ attending: true });
  assert.equal(outsiderRsvp.status, 403);

  const notifications = await request(app).get('/api/notifications').set(auth(tokenB));
  assert.ok(notifications.body.notifications.some((n) => n.type === 'community_event'));
});

test('public outcome metrics reflect real activity', async () => {
  const res = await request(app).get('/api/stats');
  assert.equal(res.status, 200);
  const { stats } = res.body;
  assert.equal(stats.students, 3);
  assert.equal(stats.completedSessions, 1);
  assert.equal(stats.learningHours, 1.5);
  assert.equal(stats.projectsCreated, 1);
  assert.equal(stats.projectsCompleted, 1);
  assert.equal(stats.portfolioItems, 1);
  assert.equal(stats.communities, 1);
  assert.equal(stats.events, 1);
  assert.ok(stats.creditsCirculated >= 2); // 1.5 session + 0.5 manual
});
