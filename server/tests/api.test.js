process.env.JWT_SECRET = 'test-secret-for-skillswap';
process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');

let mongo;
let tokenA; let tokenB; let userBId; let requestId;

const userA = {
  name: 'Test Student A', email: 'a@test.dev', password: 'secret123', college: 'Test College',
  skillsOffered: [{ name: 'React', category: 'Programming', level: 'Advanced' }],
  skillsWanted: [{ name: 'Guitar', category: 'Music', level: 'Beginner' }],
};
const userB = {
  name: 'Test Student B', email: 'b@test.dev', password: 'secret123', college: 'Test College',
  skillsOffered: [{ name: 'Guitar', category: 'Music', level: 'Advanced' }],
  skillsWanted: [{ name: 'React', category: 'Programming', level: 'Beginner' }],
};

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { args: ['--wiredTigerCacheSizeGB', '0.25'] } });
  await mongoose.connect(mongo.getUri());
});
after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

test('health check responds ok', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('register creates a user, returns a token and never leaks the password', async () => {
  const res = await request(app).post('/api/auth/register').send(userA);
  assert.equal(res.status, 201);
  assert.ok(res.body.token);
  assert.equal(res.body.user.email, userA.email);
  assert.equal(res.body.user.password, undefined);
  tokenA = res.body.token;
});

test('register rejects invalid input with 400 and field errors', async () => {
  const res = await request(app).post('/api/auth/register')
    .send({ name: 'X', email: 'not-an-email', password: '123' });
  assert.equal(res.status, 400);
  assert.ok(Array.isArray(res.body.errors));
  assert.ok(res.body.errors.length >= 3);
});

test('register rejects a duplicate email with 409', async () => {
  const res = await request(app).post('/api/auth/register').send(userA);
  assert.equal(res.status, 409);
});

test('login works with correct credentials and fails with wrong ones', async () => {
  const ok = await request(app).post('/api/auth/login')
    .send({ email: userA.email, password: userA.password });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);

  const bad = await request(app).post('/api/auth/login')
    .send({ email: userA.email, password: 'wrong-password' });
  assert.equal(bad.status, 401);
});

test('protected routes reject requests without a token', async () => {
  const res = await request(app).get('/api/users');
  assert.equal(res.status, 401);
  const res2 = await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage');
  assert.equal(res2.status, 401);
});

test('browse + search + category filter find matching students', async () => {
  const reg = await request(app).post('/api/auth/register').send(userB);
  assert.equal(reg.status, 201);
  tokenB = reg.body.token;
  userBId = reg.body.user._id;

  const all = await request(app).get('/api/users').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(all.status, 200);
  assert.equal(all.body.count, 1); // excludes self

  const search = await request(app).get('/api/users?search=guitar').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(search.body.count, 1);
  assert.equal(search.body.users[0].email, userB.email);

  const none = await request(app).get('/api/users?category=Sports').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(none.body.count, 0);
});

test('exchange request lifecycle: create -> duplicate blocked -> accept -> locked', async () => {
  const created = await request(app).post('/api/requests')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ to: userBId, offeredSkill: 'React', wantedSkill: 'Guitar', message: 'Swap?' });
  assert.equal(created.status, 201);
  assert.equal(created.body.request.status, 'pending');
  requestId = created.body.request._id;

  const duplicate = await request(app).post('/api/requests')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ to: userBId, offeredSkill: 'React', wantedSkill: 'Guitar' });
  assert.equal(duplicate.status, 409);

  // Sender cannot accept their own request.
  const selfAccept = await request(app).patch(`/api/requests/${requestId}`)
    .set('Authorization', `Bearer ${tokenA}`).send({ status: 'accepted' });
  assert.equal(selfAccept.status, 403);

  const accepted = await request(app).patch(`/api/requests/${requestId}`)
    .set('Authorization', `Bearer ${tokenB}`).send({ status: 'accepted' });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.request.status, 'accepted');

  // A decided request cannot change again.
  const again = await request(app).patch(`/api/requests/${requestId}`)
    .set('Authorization', `Bearer ${tokenB}`).send({ status: 'rejected' });
  assert.equal(again.status, 409);

  const sent = await request(app).get('/api/requests?box=sent').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(sent.body.count, 1);
  const received = await request(app).get('/api/requests?box=received').set('Authorization', `Bearer ${tokenB}`);
  assert.equal(received.body.count, 1);
});

test('profile update persists skills and validation still applies', async () => {
  const res = await request(app).put('/api/users/me')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ bio: 'Updated bio', skillsOffered: [{ name: 'Node.js', category: 'Programming' }] });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.bio, 'Updated bio');
  assert.equal(res.body.user.skillsOffered[0].name, 'Node.js');

  const bad = await request(app).put('/api/users/me')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ skillsOffered: [{ name: 'X', category: 'NotACategory' }] });
  assert.equal(bad.status, 400);
});

test('unknown routes return a JSON 404', async () => {
  const res = await request(app).get('/api/does-not-exist');
  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
});
