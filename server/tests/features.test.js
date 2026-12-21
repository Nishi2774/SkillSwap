process.env.JWT_SECRET='test-secret';
process.env.NODE_ENV='test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { io: ioClient } = require('socket.io-client');
const app = require('../src/app');
const User = require('../src/models/User');
const { createToken } = require('../src/utils/tokens');
const { computeMatch } = require('../src/utils/matching');
const { limits } = require('../src/middleware/rateLimit');
const { initSocket } = require('../src/realtime');

let mongo; let server; let baseUrl;
let tokenA; let tokenB; let tokenC; let idA; let idB; let idC; let requestAB;

const mkUser = (name, email, offered, wanted) => ({
  name, email, password:'secret123', college:'Test College',
  skillsOffered: offered.map((n) => ({ name:n, category:'Programming' })),
  skillsWanted: wanted.map((n) => ({ name:n, category:'Music' })),
});
const auth = (t) => ({ Authorization:`Bearer ${t}` });

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { args: ['--wiredTigerCacheSizeGB', '0.25'] } });
  await mongoose.connect(mongo.getUri());
  server = http.createServer(app);
  initSocket(server);
  await new Promise((r) => server.listen(0, r));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const a = await request(app).post('/api/auth/register')
    .send(mkUser('User A','a2@test.dev',['React','JavaScript'],['Guitar','Spanish']));
  const b = await request(app).post('/api/auth/register')
    .send(mkUser('User B','b2@test.dev',['Guitar','Spanish'],['React']));
  const c = await request(app).post('/api/auth/register')
    .send(mkUser('User C','c2@test.dev',['Cooking'],['Dancing']));
  tokenA = a.body.token; idA = a.body.user._id;
  tokenB = b.body.token; idB = b.body.user._id;
  tokenC = c.body.token; idC = c.body.user._id;
});
after(async () => {
  await new Promise((r) => server.close(r));
  await mongoose.disconnect();
  await mongo.stop();
});

test('matching: two-directional overlap scores highest', () => {
  const me = { skillsOffered:[{name:'React'}], skillsWanted:[{name:'Guitar'},{name:'Spanish'}] };
  const perfect = { skillsOffered:[{name:'Guitar'},{name:'Spanish'}], skillsWanted:[{name:'React'}] };
  const none = { skillsOffered:[{name:'Cooking'}], skillsWanted:[{name:'Dancing'}] };
  assert.equal(computeMatch(me, perfect).matchPercentage, 100);
  assert.equal(computeMatch(me, none).matchPercentage, 0);
});

test('browse returns match %, pagination meta and respects limit/minMatch', async () => {
  const res = await request(app).get('/api/users?sort=match&page=1&limit=1').set(auth(tokenA));
  assert.equal(res.status, 200);
  assert.equal(res.body.total, 2);
  assert.equal(res.body.pages, 2);
  assert.equal(res.body.users.length, 1);
  assert.equal(res.body.users[0]._id, idB); // best match first
  assert.ok(res.body.users[0].matchPercentage >= 90);
  assert.ok(res.body.users[0].matchedSkills.length >= 2);
  assert.equal(typeof res.body.users[0].profileCompletion, 'number');

  const filtered = await request(app).get('/api/users?minMatch=50').set(auth(tokenA));
  assert.equal(filtered.body.total, 1);
  const page2 = await request(app).get('/api/users?limit=1&page=2').set(auth(tokenA));
  assert.equal(page2.body.users[0]._id, idC);
});

test('recommendations returns matched partners only', async () => {
  const res = await request(app).get('/api/users/recommendations').set(auth(tokenA));
  assert.equal(res.status, 200);
  assert.equal(res.body.count, 1);
  assert.equal(res.body.users[0]._id, idB);
});

test('profile update stores experience + social links and completion grows', async () => {
  const beforeRes = await request(app).get('/api/auth/me').set(auth(tokenA));
  const res = await request(app).put('/api/users/me').set(auth(tokenA)).send({
    experience:'2 years of React', bio:'Hello!',
    socialLinks:{ github:'https://github.com/user-a', linkedin:'', portfolio:'' },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.experience, '2 years of React');
  assert.equal(res.body.user.socialLinks.github, 'https://github.com/user-a');
  assert.ok(res.body.user.profileCompletion > beforeRes.body.user.profileCompletion);

  const bad = await request(app).put('/api/users/me').set(auth(tokenA))
    .send({ socialLinks:{ github:'not-a-url' } });
  assert.equal(bad.status, 400);
});

test('avatar upload validates type and size, accepts a real PNG', async () => {
  const badType = await request(app).post('/api/users/me/avatar').set(auth(tokenA))
    .attach('avatar', Buffer.from('not an image'), { filename:'evil.txt', contentType:'text/plain' });
  assert.equal(badType.status, 400);
  assert.match(badType.body.message, /PNG, JPG/);

  // Minimal valid 1x1 PNG.
  const png = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6360000000020001e221bc330000000049454e44ae426082',
    'hex');
  const ok = await request(app).post('/api/users/me/avatar').set(auth(tokenA))
    .attach('avatar', png, { filename:'me.png', contentType:'image/png' });
  assert.equal(ok.status, 200);
  assert.match(ok.body.user.avatarUrl, /^\/uploads\/avatars\//);
});

test('email verification flow: register unverified, token verifies, bad token rejected', async () => {
  const me = await request(app).get('/api/auth/me').set(auth(tokenC));
  assert.equal(me.body.user.isEmailVerified, false);
  // Login still works while unverified (documented behaviour).
  const login = await request(app).post('/api/auth/login')
    .send({ email:'c2@test.dev', password:'secret123' });
  assert.equal(login.status, 200);

  const bad = await request(app).post('/api/auth/verify-email').send({ token:'wrong-token' });
  assert.equal(bad.status, 400);

  const { raw, hash } = createToken();
  await User.findByIdAndUpdate(idC, {
    emailVerificationTokenHash:hash,
    emailVerificationExpires:new Date(Date.now() + 60 * 60 * 1000),
  });
  const ok = await request(app).post('/api/auth/verify-email').send({ token:raw });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.isEmailVerified, true);
});

test('forgot/reset password: generic response, token resets, old password fails', async () => {
  const unknown = await request(app).post('/api/auth/forgot-password').send({ email:'nobody@test.dev' });
  const known = await request(app).post('/api/auth/forgot-password').send({ email:'c2@test.dev' });
  assert.equal(unknown.status, 200);
  assert.equal(known.body.message, unknown.body.message); // no user enumeration

  const bad = await request(app).post('/api/auth/reset-password')
    .send({ token:'nope', password:'newsecret1' });
  assert.equal(bad.status, 400);

  const { raw, hash } = createToken();
  await User.findByIdAndUpdate(idC, {
    passwordResetTokenHash:hash,
    passwordResetExpires:new Date(Date.now() + 60 * 60 * 1000),
  });
  const ok = await request(app).post('/api/auth/reset-password')
    .send({ token:raw, password:'newsecret1' });
  assert.equal(ok.status, 200);
  const oldLogin = await request(app).post('/api/auth/login')
    .send({ email:'c2@test.dev', password:'secret123' });
  assert.equal(oldLogin.status, 401);
  const newLogin = await request(app).post('/api/auth/login')
    .send({ email:'c2@test.dev', password:'newsecret1' });
  assert.equal(newLogin.status, 200);
  tokenC = newLogin.body.token;
});

test('chat is forbidden before an accepted exchange, allowed after', async () => {
  const denied = await request(app).post('/api/chat/messages').set(auth(tokenA))
    .send({ recipientId:idC, text:'hi stranger' });
  assert.equal(denied.status, 403);

  const created = await request(app).post('/api/requests').set(auth(tokenA))
    .send({ to:idB, offeredSkill:'React', wantedSkill:'Guitar' });
  assert.equal(created.status, 201);
  requestAB = created.body.request._id;

  const stillDenied = await request(app).post('/api/chat/messages').set(auth(tokenA))
    .send({ recipientId:idB, text:'too soon' });
  assert.equal(stillDenied.status, 403); // pending is not enough

  const accepted = await request(app).patch(`/api/requests/${requestAB}`)
    .set(auth(tokenB)).send({ status:'accepted' });
  assert.equal(accepted.status, 200);

  const sent = await request(app).post('/api/chat/messages').set(auth(tokenA))
    .send({ recipientId:idB, text:'Hi! Ready for our swap?' });
  assert.equal(sent.status, 201);

  const partners = await request(app).get('/api/chat/partners').set(auth(tokenB));
  assert.equal(partners.body.count, 1);
  const convos = await request(app).get('/api/chat/conversations').set(auth(tokenB));
  assert.equal(convos.body.totalUnread, 1);
  const history = await request(app).get(`/api/chat/with/${idA}`).set(auth(tokenB));
  assert.equal(history.body.count, 1);
  const afterRead = await request(app).get('/api/chat/conversations').set(auth(tokenB));
  assert.equal(afterRead.body.totalUnread, 0); // opening history marks read
});

test('notifications are created for requests, acceptance and messages; mark read works', async () => {
  const forB = await request(app).get('/api/notifications').set(auth(tokenB));
  assert.ok(forB.body.notifications.some((n) => n.type === 'exchange_request'));
  assert.ok(forB.body.notifications.some((n) => n.type === 'new_message'));
  const forA = await request(app).get('/api/notifications').set(auth(tokenA));
  assert.ok(forA.body.notifications.some((n) => n.type === 'request_accepted'));
  assert.ok(forA.body.unreadCount >= 1);

  const first = forA.body.notifications[0];
  const marked = await request(app).patch(`/api/notifications/${first._id}/read`).set(auth(tokenA));
  assert.equal(marked.body.notification.isRead, true);
  await request(app).patch('/api/notifications/read-all').set(auth(tokenA));
  const afterAll = await request(app).get('/api/notifications').set(auth(tokenA));
  assert.equal(afterAll.body.unreadCount, 0);
});

test('complete -> review rules: only completed, once per party, aggregates update', async () => {
  const tooEarly = await request(app).post('/api/reviews').set(auth(tokenA))
    .send({ exchangeRequestId:requestAB, rating:5, comment:'great' });
  assert.equal(tooEarly.status, 409); // accepted but not completed

  const completed = await request(app).patch(`/api/requests/${requestAB}`)
    .set(auth(tokenA)).send({ status:'completed' });
  assert.equal(completed.status, 200);
  assert.equal(completed.body.request.status, 'completed');

  const again = await request(app).patch(`/api/requests/${requestAB}`)
    .set(auth(tokenB)).send({ status:'completed' });
  assert.equal(again.status, 409); // cannot complete twice

  const outsider = await request(app).post('/api/reviews').set(auth(tokenC))
    .send({ exchangeRequestId:requestAB, rating:1 });
  assert.equal(outsider.status, 403);

  const review = await request(app).post('/api/reviews').set(auth(tokenA))
    .send({ exchangeRequestId:requestAB, rating:5, comment:'Excellent guitar teacher' });
  assert.equal(review.status, 201);
  const duplicate = await request(app).post('/api/reviews').set(auth(tokenA))
    .send({ exchangeRequestId:requestAB, rating:4 });
  assert.equal(duplicate.status, 409);

  const profile = await request(app).get(`/api/reviews/user/${idB}`).set(auth(tokenA));
  assert.equal(profile.body.averageRating, 5);
  assert.equal(profile.body.ratingCount, 1);
  assert.equal(profile.body.completedExchangesCount, 1);

  const notifB = await request(app).get('/api/notifications').set(auth(tokenB));
  assert.ok(notifB.body.notifications.some((n) => n.type === 'new_review'));
  assert.ok(notifB.body.notifications.some((n) => n.type === 'exchange_completed'));
});

test('rate limiting is configured and headers are present', async () => {
  assert.ok(Number.isFinite(limits.api.max) && limits.api.max > 0);
  assert.ok(Number.isFinite(limits.auth.max) && limits.auth.max > 0);
  const res = await request(app).get('/api/users').set(auth(tokenA));
  assert.ok(res.headers['ratelimit-limit'] || res.headers['x-ratelimit-limit']);
});

test('API docs are served', async () => {
  const spec = await request(app).get('/api/docs.json');
  assert.equal(spec.status, 200);
  assert.ok(spec.body.paths['/api/chat/messages']);
  assert.ok(spec.body.paths['/api/reviews']);
  const ui = await request(app).get('/api/docs/');
  assert.equal(ui.status, 200);
  assert.match(ui.text, /swagger/i);
});

test('socket handshake rejects a bad token and accepts a valid one; chat round-trips', async () => {
  const bad = ioClient(baseUrl, { auth:{ token:'invalid' }, transports:['websocket'], reconnection:false });
  const badErr = await new Promise((resolve) => {
    bad.on('connect_error', (e) => resolve(e.message));
    bad.on('connect', () => resolve('connected'));
  });
  assert.match(badErr, /Not authorised/);
  bad.close();

  const socketB = ioClient(baseUrl, { auth:{ token:tokenB }, transports:['websocket'] });
  const socketA = ioClient(baseUrl, { auth:{ token:tokenA }, transports:['websocket'] });
  await Promise.all([
    new Promise((r) => socketA.on('connect', r)),
    new Promise((r) => socketB.on('connect', r)),
  ]);
  const received = new Promise((r) => socketB.on('message:new', r));
  const ack = await new Promise((resolve) => {
    socketA.emit('message:send', { recipientId:idB, text:'Socket hello!' }, resolve);
  });
  assert.equal(ack.success, true);
  const msg = await received;
  assert.equal(msg.text, 'Socket hello!');

  // Non-accepted pair is rejected over the socket too.
  const deniedAck = await new Promise((resolve) => {
    socketA.emit('message:send', { recipientId:idC, text:'nope' }, resolve);
  });
  assert.equal(deniedAck.success, false);
  socketA.close(); socketB.close();
});
