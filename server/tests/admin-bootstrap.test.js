process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const User = require('../src/models/User');
const { bootstrapAdmin } = require('../src/services/adminBootstrap');

let mongo;
const STRONG = 'Str0ng!AdminPass';
const OTHER_STRONG = 'An0ther!StrongPass';

function fakeLogger() {
  const lines = [];
  return {
    lines,
    log: (...a) => lines.push(a.join(' ')),
    warn: (...a) => lines.push(a.join(' ')),
    error: (...a) => lines.push(a.join(' ')),
  };
}

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { args: ['--wiredTigerCacheSizeGB', '0.25'] } });
  await mongoose.connect(mongo.getUri());
});
after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

test('absent env vars are a no-op', async () => {
  const logger = fakeLogger();
  const res = await bootstrapAdmin({}, logger);
  assert.equal(res.status, 'skipped');
  assert.equal(await User.countDocuments({ role: 'admin' }), 0);
});

test('only one of ADMIN_EMAIL / ADMIN_PASSWORD set is refused with a warning', async () => {
  const logger = fakeLogger();
  const res = await bootstrapAdmin({ ADMIN_EMAIL: 'boss@test.dev' }, logger);
  assert.equal(res.status, 'refused');
  assert.equal(res.reason, 'incomplete-config');
  assert.ok(logger.lines.some((l) => l.includes('must both be set')));
  assert.equal(await User.findOne({ email: 'boss@test.dev' }), null);
});

test('weak passwords are refused and never logged', async () => {
  for (const weak of ['short1!', 'alllowercaseletters', 'NoDigitsOrSymbolsHere']) {
    const logger = fakeLogger();
    const res = await bootstrapAdmin(
      { ADMIN_EMAIL: 'boss@test.dev', ADMIN_PASSWORD: weak }, logger,
    );
    assert.equal(res.status, 'refused', `expected refusal for weak password`);
    assert.equal(res.reason, 'weak-password');
    assert.ok(!logger.lines.join('\n').includes(weak), 'password must never be logged');
  }
  assert.equal(await User.findOne({ email: 'boss@test.dev' }), null);
});

test('invalid admin email is refused', async () => {
  const res = await bootstrapAdmin(
    { ADMIN_EMAIL: 'not-an-email', ADMIN_PASSWORD: STRONG }, fakeLogger(),
  );
  assert.equal(res.status, 'refused');
  assert.equal(res.reason, 'invalid-email');
});

test('creates a verified admin with a hashed password who can log in and use admin endpoints', async () => {
  const logger = fakeLogger();
  const res = await bootstrapAdmin(
    { ADMIN_EMAIL: 'Boss@Test.dev', ADMIN_PASSWORD: STRONG, ADMIN_NAME: 'Nishi Admin' }, logger,
  );
  assert.equal(res.status, 'created');
  assert.ok(!logger.lines.join('\n').includes(STRONG), 'password must never be logged');

  const stored = await User.findOne({ email: 'boss@test.dev' }).select('+password');
  assert.equal(stored.role, 'admin');
  assert.equal(stored.name, 'Nishi Admin');
  assert.equal(stored.isEmailVerified, true);
  assert.notEqual(stored.password, STRONG);
  assert.ok(await stored.matchPassword(STRONG));

  const login = await request(app).post('/api/auth/login')
    .send({ email: 'boss@test.dev', password: STRONG });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.role, 'admin');

  const queue = await request(app).get('/api/admin/organisations')
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(queue.status, 200);
  const metrics = await request(app).get('/api/admin/metrics')
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(metrics.status, 200);
});

test('second run is idempotent and a changed env password does not change the admin password', async () => {
  const again = await bootstrapAdmin(
    { ADMIN_EMAIL: 'boss@test.dev', ADMIN_PASSWORD: OTHER_STRONG }, fakeLogger(),
  );
  assert.equal(again.status, 'exists');
  assert.equal(await User.countDocuments({ email: 'boss@test.dev' }), 1);

  const oldLogin = await request(app).post('/api/auth/login')
    .send({ email: 'boss@test.dev', password: STRONG });
  assert.equal(oldLogin.status, 200);
  const newLogin = await request(app).post('/api/auth/login')
    .send({ email: 'boss@test.dev', password: OTHER_STRONG });
  assert.equal(newLogin.status, 401);
});

test('promotes an existing student without changing their password', async () => {
  const reg = await request(app).post('/api/auth/register').send({
    name: 'Future Admin', email: 'future@test.dev', password: 'student-pass-1',
    college: 'Test College',
    skillsOffered: [{ name: 'React', category: 'Programming', level: 'Advanced' }],
    skillsWanted: [{ name: 'Guitar', category: 'Music', level: 'Beginner' }],
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.user.role, 'student');

  // Student is blocked from admin endpoints before promotion.
  const blocked = await request(app).get('/api/admin/organisations')
    .set('Authorization', `Bearer ${reg.body.token}`);
  assert.equal(blocked.status, 403);

  const res = await bootstrapAdmin(
    { ADMIN_EMAIL: 'future@test.dev', ADMIN_PASSWORD: STRONG }, fakeLogger(),
  );
  assert.equal(res.status, 'promoted');

  // Original password still works; the env password does not become theirs.
  const login = await request(app).post('/api/auth/login')
    .send({ email: 'future@test.dev', password: 'student-pass-1' });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.role, 'admin');
  assert.equal(login.body.user.isEmailVerified, true);
  const envLogin = await request(app).post('/api/auth/login')
    .send({ email: 'future@test.dev', password: STRONG });
  assert.equal(envLogin.status, 401);

  const queue = await request(app).get('/api/admin/organisations')
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(queue.status, 200);
});

test('non-admin accounts remain blocked from admin endpoints', async () => {
  const reg = await request(app).post('/api/auth/register').send({
    name: 'Plain Student', email: 'plain@test.dev', password: 'student-pass-2',
    college: 'Test College',
    skillsOffered: [{ name: 'Python', category: 'Programming', level: 'Intermediate' }],
    skillsWanted: [{ name: 'Design', category: 'Design', level: 'Beginner' }],
  });
  assert.equal(reg.status, 201);
  for (const path of ['/api/admin/organisations', '/api/admin/metrics', '/api/admin/reports']) {
    const res = await request(app).get(path)
      .set('Authorization', `Bearer ${reg.body.token}`);
    assert.equal(res.status, 403, `${path} should be admin-only`);
  }
  const anon = await request(app).get('/api/admin/organisations');
  assert.equal(anon.status, 401);
});
