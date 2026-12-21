process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const User = require('../src/models/User');

let mongo;
const PILOT = 'Pune Pilot College';
const future = () => new Date(Date.now() + 30 * 86400000).toISOString();
const auth = (token) => ({ Authorization: `Bearer ${token}` });

let student; let student2; let student3; let org; let org2; let admin;
let creditChallengeId; let applicationId; let application2Id;

const register = async (body) => {
  const res = await request(app).post('/api/auth/register').send(body);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return { token: res.body.token, user: res.body.user };
};
const orgBody = (email, name, type = 'ngo') => ({
  name, email, password: 'secret123', role: 'organisation',
  organisation: {
    name, type, description: `${name} description`, city: 'Pune', area: 'Kothrud',
    contactEmail: email, registrationNumber: 'REG-123', proofLink: 'https://example.com/proof',
  },
});
const challengeBody = (overrides = {}) => ({
  title: 'Build a donation tracker',
  problemDescription: 'Track donations for our community kitchen.',
  requiredSkills: ['React', 'Node.js'],
  category: 'Programming',
  deadline: future(),
  deliverables: ['Working web app'],
  teamSize: 2,
  location: { city: 'Pune', area: 'Kothrud', mode: 'hybrid' },
  eligibility: 'all',
  compensation: { type: 'credit-based', credits: 5, note: '5 credits per student' },
  certificateOffered: true,
  certificateIssuer: 'Pune Community Trust',
  status: 'draft',
  ...overrides,
});

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { args: ['--wiredTigerCacheSizeGB', '0.25'] } });
  await mongoose.connect(mongo.getUri());
});
after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

test('admin cannot self-register; student and organisation roles register with role in response', async () => {
  const blocked = await request(app).post('/api/auth/register')
    .send({ name: 'Sneaky Admin', email: 'sneaky@test.dev', password: 'secret123', role: 'admin' });
  assert.equal(blocked.status, 400);

  student = await register({
    name: 'Pilot Student', email: 'pilot@test.dev', password: 'secret123', college: PILOT,
    skillsOffered: [{ name: 'React', category: 'Programming', level: 'Advanced' }],
  });
  assert.equal(student.user.role, 'student');
  assert.equal(student.user.organisation, null);

  student2 = await register({
    name: 'Other Student', email: 'other@test.dev', password: 'secret123', college: 'Elsewhere College',
  });
  student3 = await register({
    name: 'Third Student', email: 'third@test.dev', password: 'secret123', college: PILOT,
  });

  org = await register(orgBody('ngo@test.dev', 'Pune Community Trust'));
  assert.equal(org.user.role, 'organisation');
  assert.equal(org.user.organisation.verificationStatus, 'pending');
  assert.equal(org.user.organisation.city, 'Pune');

  org2 = await register(orgBody('startup@test.dev', 'QuickKart Labs', 'startup'));

  await User.create({
    name: 'Admin', email: 'admin@test.dev', password: 'secret123',
    role: 'admin', isEmailVerified: true,
  });
  const login = await request(app).post('/api/auth/login')
    .send({ email: 'admin@test.dev', password: 'secret123' });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.role, 'admin');
  admin = { token: login.body.token, user: login.body.user };
});

test('RBAC: students cannot create challenges, orgs cannot apply/report, non-admins cannot use admin routes', async () => {
  const asStudent = await request(app).post('/api/challenges')
    .set(auth(student.token)).send(challengeBody());
  assert.equal(asStudent.status, 403);

  const orgApply = await request(app).post(`/api/challenges/${new mongoose.Types.ObjectId()}/apply`)
    .set(auth(org.token)).send({ coverNote: 'hi' });
  assert.equal(orgApply.status, 403);

  const orgReport = await request(app).post('/api/reports').set(auth(org.token))
    .send({ targetType: 'organisation', targetId: org2.user._id, reason: 'suspicious' });
  assert.equal(orgReport.status, 403);

  for (const token of [student.token, org.token]) {
    const res = await request(app).get('/api/admin/organisations').set(auth(token));
    assert.equal(res.status, 403);
  }
  const anon = await request(app).get('/api/organisations/me/dashboard');
  assert.equal(anon.status, 401);
});

test('unverified org can draft but cannot publish; compensation/certificate validation', async () => {
  const draft = await request(app).post('/api/challenges')
    .set(auth(org.token)).send(challengeBody());
  assert.equal(draft.status, 201, JSON.stringify(draft.body));
  assert.equal(draft.body.challenge.status, 'draft');
  creditChallengeId = draft.body.challenge._id;

  const publish = await request(app).post(`/api/challenges/${creditChallengeId}/publish`)
    .set(auth(org.token));
  assert.equal(publish.status, 403);
  assert.match(publish.body.message, /verified/);

  const publishOnCreate = await request(app).post('/api/challenges')
    .set(auth(org.token)).send(challengeBody({ status: 'open', title: 'Sneaky open challenge' }));
  assert.equal(publishOnCreate.status, 403);

  const paidNoAmount = await request(app).post('/api/challenges').set(auth(org.token))
    .send(challengeBody({ compensation: { type: 'paid', amount: 0 } }));
  assert.equal(paidNoAmount.status, 400);

  const creditNoCredits = await request(app).post('/api/challenges').set(auth(org.token))
    .send(challengeBody({ compensation: { type: 'credit-based', credits: 0 } }));
  assert.equal(creditNoCredits.status, 400);

  const certNoIssuer = await request(app).post('/api/challenges').set(auth(org.token))
    .send(challengeBody({ certificateOffered: true, certificateIssuer: '' }));
  assert.equal(certNoIssuer.status, 400);

  const badTeamSize = await request(app).post('/api/challenges').set(auth(org.token))
    .send(challengeBody({ teamSize: 21 }));
  assert.equal(badTeamSize.status, 400);

  // Draft is hidden from the public and other students.
  const publicList = await request(app).get('/api/challenges');
  assert.equal(publicList.body.total, 0);
  const publicGet = await request(app).get(`/api/challenges/${creditChallengeId}`);
  assert.equal(publicGet.status, 404);
  const ownerGet = await request(app).get(`/api/challenges/${creditChallengeId}`)
    .set(auth(org.token));
  assert.equal(ownerGet.status, 200);
});

test('admin verifies org; verified org publishes; public list + filters work', async () => {
  const pending = await request(app).get('/api/admin/organisations?status=pending')
    .set(auth(admin.token));
  assert.equal(pending.status, 200);
  assert.ok(pending.body.organisations.some((o) => o._id === org.user._id));
  // Admin sees verification internals.
  assert.equal(
    pending.body.organisations.find((o) => o._id === org.user._id).organisation.registrationNumber,
    'REG-123'
  );

  const verify = await request(app).patch(`/api/admin/organisations/${org.user._id}/verify`)
    .set(auth(admin.token)).send({ decision: 'verified', reviewNotes: 'Documents checked' });
  assert.equal(verify.status, 200);
  assert.equal(verify.body.organisation.organisation.verificationStatus, 'verified');
  assert.ok(verify.body.organisation.organisation.verifiedAt);

  // Top up org credits so completion can pay 5 credits x 2 students.
  await User.findByIdAndUpdate(org.user._id, { creditBalance: 50 });

  const publish = await request(app).post(`/api/challenges/${creditChallengeId}/publish`)
    .set(auth(org.token));
  assert.equal(publish.status, 200, JSON.stringify(publish.body));
  assert.equal(publish.body.challenge.status, 'open');

  const list = await request(app).get('/api/challenges?compensationType=credit-based&skill=react&city=Pune&mode=hybrid');
  assert.equal(list.status, 200);
  assert.equal(list.body.total, 1);
  assert.equal(list.body.meta.total, 1);
  // Public view hides registration number / proof link.
  assert.equal(list.body.challenges[0].organisation.organisation.registrationNumber, undefined);
  assert.equal(list.body.challenges[0].organisation.organisation.verificationStatus, 'verified');

  const noMatch = await request(app).get('/api/challenges?compensationType=paid');
  assert.equal(noMatch.body.total, 0);

  const orgs = await request(app).get('/api/organisations?verifiedOnly=true&type=ngo');
  assert.equal(orgs.body.total, 1);
  const orgProfile = await request(app).get(`/api/organisations/${org.user._id}`);
  assert.equal(orgProfile.status, 200);
  assert.equal(orgProfile.body.organisation.organisation.proofLink, undefined);
});

test('identity-field edit resets verification to pending; non-identity edit does not', async () => {
  const bioEdit = await request(app).put('/api/organisations/me').set(auth(org.token))
    .send({ description: 'Updated description' });
  assert.equal(bioEdit.status, 200);
  assert.equal(bioEdit.body.verificationStatus, 'verified');
  assert.equal(bioEdit.body.verificationReset, false);

  const identityEdit = await request(app).put('/api/organisations/me').set(auth(org.token))
    .send({ registrationNumber: 'REG-999' });
  assert.equal(identityEdit.body.verificationStatus, 'pending');
  assert.equal(identityEdit.body.verificationReset, true);

  // Re-verify for the rest of the flow.
  const verify = await request(app).patch(`/api/admin/organisations/${org.user._id}/verify`)
    .set(auth(admin.token)).send({ decision: 'verified' });
  assert.equal(verify.status, 200);
});

test('apply, duplicate blocked, withdraw and re-apply; pilot-college eligibility enforced', async () => {
  const apply = await request(app).post(`/api/challenges/${creditChallengeId}/apply`)
    .set(auth(student.token)).send({ coverNote: 'I can build this', availability: 'Weekends' });
  assert.equal(apply.status, 201, JSON.stringify(apply.body));
  applicationId = apply.body.application._id;

  const duplicate = await request(app).post(`/api/challenges/${creditChallengeId}/apply`)
    .set(auth(student.token)).send({ coverNote: 'again' });
  assert.equal(duplicate.status, 409);

  const mine = await request(app).get('/api/applications/mine').set(auth(student.token));
  assert.equal(mine.body.count, 1);
  assert.equal(mine.body.applications[0].challenge.title, 'Build a donation tracker');

  const withdraw = await request(app).post(`/api/applications/${applicationId}/withdraw`)
    .set(auth(student.token));
  assert.equal(withdraw.status, 200);
  assert.equal(withdraw.body.application.status, 'withdrawn');

  const reapply = await request(app).post(`/api/challenges/${creditChallengeId}/apply`)
    .set(auth(student.token)).send({ coverNote: 'Back again' });
  assert.equal(reapply.status, 201);
  assert.equal(reapply.body.application._id, applicationId); // reactivated row
  assert.equal(reapply.body.application.status, 'applied');

  // Pilot-college challenge: outsider blocked, pilot student allowed.
  const pilot = await request(app).post('/api/challenges').set(auth(org.token)).send(challengeBody({
    title: 'Pilot only challenge', eligibility: 'pilot-college', pilotCollege: PILOT,
    compensation: { type: 'unpaid' }, status: 'open',
  }));
  assert.equal(pilot.status, 201, JSON.stringify(pilot.body));
  const outsider = await request(app).post(`/api/challenges/${pilot.body.challenge._id}/apply`)
    .set(auth(student2.token)).send({ coverNote: 'please' });
  assert.equal(outsider.status, 403);
  assert.match(outsider.body.message, /Pune Pilot College/);
  const insider = await request(app).post(`/api/challenges/${pilot.body.challenge._id}/apply`)
    .set(auth(student3.token)).send({ coverNote: 'I study there' });
  assert.equal(insider.status, 201);
});

test('reject requires reason; accept respects teamSize; terms gate workspace', async () => {
  // student2 and student3 also apply to the credit challenge (teamSize 2).
  const apply2 = await request(app).post(`/api/challenges/${creditChallengeId}/apply`)
    .set(auth(student2.token)).send({ coverNote: 'me too' });
  application2Id = apply2.body.application._id;
  const apply3 = await request(app).post(`/api/challenges/${creditChallengeId}/apply`)
    .set(auth(student3.token)).send({ coverNote: 'and me' });
  const application3Id = apply3.body.application._id;

  const rejectNoReason = await request(app).patch(`/api/applications/${application3Id}/status`)
    .set(auth(org.token)).send({ status: 'rejected' });
  assert.equal(rejectNoReason.status, 400);

  const shortlist = await request(app).patch(`/api/applications/${applicationId}/status`)
    .set(auth(org.token)).send({ status: 'shortlisted', orgMessage: 'Strong profile' });
  assert.equal(shortlist.status, 200);

  const accept1 = await request(app).patch(`/api/applications/${applicationId}/status`)
    .set(auth(org.token)).send({ status: 'accepted', role: 'Frontend developer' });
  assert.equal(accept1.status, 200);
  const accept2 = await request(app).patch(`/api/applications/${application2Id}/status`)
    .set(auth(org.token)).send({ status: 'accepted' });
  assert.equal(accept2.status, 200);

  const accept3 = await request(app).patch(`/api/applications/${application3Id}/status`)
    .set(auth(org.token)).send({ status: 'accepted' });
  assert.equal(accept3.status, 409); // team full

  const reject3 = await request(app).patch(`/api/applications/${application3Id}/status`)
    .set(auth(org.token)).send({ status: 'rejected', rejectionReason: 'Team is full this time' });
  assert.equal(reject3.status, 200);
  assert.equal(reject3.body.application.rejectionReason, 'Team is full this time');

  // Invited (terms not accepted) student cannot enter the workspace.
  const blocked = await request(app).get(`/api/challenges/${creditChallengeId}/workspace`)
    .set(auth(student.token));
  assert.equal(blocked.status, 403);
  assert.match(blocked.body.message, /accept the challenge terms/i);

  const outsider = await request(app).get(`/api/challenges/${creditChallengeId}/workspace`)
    .set(auth(student3.token));
  assert.equal(outsider.status, 403);

  const acceptTerms = await request(app).post(`/api/challenges/${creditChallengeId}/accept-terms`)
    .set(auth(student.token));
  assert.equal(acceptTerms.status, 200);
  assert.ok(acceptTerms.body.application.termsAcceptedAt);

  const workspace = await request(app).get(`/api/challenges/${creditChallengeId}/workspace`)
    .set(auth(student.token));
  assert.equal(workspace.status, 200);
  assert.equal(workspace.body.workspace.team.length, 2);
  assert.equal(workspace.body.workspace.progressPercent, 0);

  // Second student accepts terms too (needed for completion reviews).
  const acceptTerms2 = await request(app).post(`/api/challenges/${creditChallengeId}/accept-terms`)
    .set(auth(student2.token));
  assert.equal(acceptTerms2.status, 200);
});

test('workspace tasks, announcements and submissions with review rules', async () => {
  const task = await request(app).post(`/api/challenges/${creditChallengeId}/tasks`)
    .set(auth(org.token)).send({ title: 'Design the schema', assignee: student.user._id });
  assert.equal(task.status, 201, JSON.stringify(task.body));
  const taskId = task.body.task._id;

  const badAssignee = await request(app).post(`/api/challenges/${creditChallengeId}/tasks`)
    .set(auth(org.token)).send({ title: 'Nope', assignee: student3.user._id });
  assert.equal(badAssignee.status, 400);

  const outsiderTask = await request(app).post(`/api/challenges/${creditChallengeId}/tasks`)
    .set(auth(student3.token)).send({ title: 'Sneaky task' });
  assert.equal(outsiderTask.status, 403);

  const done = await request(app).patch(`/api/challenges/${creditChallengeId}/tasks/${taskId}`)
    .set(auth(student.token)).send({ status: 'done' });
  assert.equal(done.status, 200);
  assert.equal(done.body.workspace.progressPercent, 100);

  const announcement = await request(app).post(`/api/challenges/${creditChallengeId}/announcements`)
    .set(auth(org.token)).send({ title: 'Kickoff Friday', body: 'Bring laptops' });
  assert.equal(announcement.status, 201);

  const studentAnnouncement = await request(app)
    .post(`/api/challenges/${creditChallengeId}/announcements`)
    .set(auth(student.token)).send({ title: 'Student announcement' });
  assert.equal(studentAnnouncement.status, 403);

  const noLink = await request(app).post(`/api/challenges/${creditChallengeId}/submissions`)
    .set(auth(student.token)).send({ title: 'Empty submission' });
  assert.equal(noLink.status, 400);

  const submission = await request(app).post(`/api/challenges/${creditChallengeId}/submissions`)
    .set(auth(student.token))
    .send({ title: 'Donation tracker v1', link: 'https://github.com/example/tracker', note: 'MVP done' });
  assert.equal(submission.status, 201);
  const submissionId = submission.body.submission._id;

  const changesNoFeedback = await request(app).patch(`/api/submissions/${submissionId}/review`)
    .set(auth(org.token)).send({ status: 'changes-requested' });
  assert.equal(changesNoFeedback.status, 400);

  const changes = await request(app).patch(`/api/submissions/${submissionId}/review`)
    .set(auth(org.token)).send({ status: 'changes-requested', feedback: 'Add export to CSV' });
  assert.equal(changes.status, 200);
  assert.equal(changes.body.submission.status, 'changes-requested');

  const approve = await request(app).patch(`/api/submissions/${submissionId}/review`)
    .set(auth(org.token)).send({ status: 'approved', feedback: 'Great work' });
  assert.equal(approve.status, 200);

  const list = await request(app).get(`/api/challenges/${creditChallengeId}/submissions`)
    .set(auth(student2.token));
  assert.equal(list.body.count, 1);
});

test('chat unlocks between org and active team member, not for outsiders', async () => {
  const ok = await request(app).post('/api/chat/messages').set(auth(org.token))
    .send({ recipientId: student.user._id, text: 'Welcome to the team!' });
  assert.equal(ok.status, 201, JSON.stringify(ok.body));

  const blocked = await request(app).post('/api/chat/messages').set(auth(org.token))
    .send({ recipientId: student3.user._id, text: 'Hello?' });
  assert.equal(blocked.status, 403);
});

test('completion requires feedback for all, pays credits once, creates verified portfolio', async () => {
  const beforeStudent = await User.findById(student.user._id);
  const beforeOrg = await User.findById(org.user._id);

  const missingReview = await request(app).post(`/api/challenges/${creditChallengeId}/complete`)
    .set(auth(org.token))
    .send({ reviews: [{ student: student.user._id, rating: 5, feedback: 'Excellent' }] });
  assert.equal(missingReview.status, 400);

  const complete = await request(app).post(`/api/challenges/${creditChallengeId}/complete`)
    .set(auth(org.token))
    .send({
      reviews: [
        { student: student.user._id, rating: 5, feedback: 'Excellent frontend work', role: 'Frontend developer' },
        { student: student2.user._id, rating: 4, feedback: 'Solid backend help' },
      ],
    });
  assert.equal(complete.status, 200, JSON.stringify(complete.body));
  assert.equal(complete.body.challenge.status, 'completed');
  assert.equal(complete.body.verifiedCompletions.length, 2);
  assert.equal(complete.body.verifiedCompletions[0].compensation.credits, 5);
  assert.equal(complete.body.verifiedCompletions[0].compensation.certificateIssuer, 'Pune Community Trust');

  const afterStudent = await User.findById(student.user._id);
  const afterOrg = await User.findById(org.user._id);
  assert.equal(afterStudent.creditBalance, beforeStudent.creditBalance + 5);
  assert.equal(afterOrg.creditBalance, beforeOrg.creditBalance - 10);

  // Idempotent: second completion is a 409 and pays nothing more.
  const again = await request(app).post(`/api/challenges/${creditChallengeId}/complete`)
    .set(auth(org.token))
    .send({
      reviews: [
        { student: student.user._id, rating: 5, feedback: 'Excellent' },
        { student: student2.user._id, rating: 4, feedback: 'Solid' },
      ],
    });
  assert.equal(again.status, 409);
  const finalStudent = await User.findById(student.user._id);
  assert.equal(finalStudent.creditBalance, afterStudent.creditBalance);

  const verified = await request(app).get(`/api/verified-completions/student/${student.user._id}`);
  assert.equal(verified.status, 200);
  assert.equal(verified.body.count, 1);
  assert.equal(verified.body.verifiedCompletions[0].rating, 5);

  const mine = await request(app).get('/api/challenges/verified-completions/mine')
    .set(auth(student.token));
  assert.equal(mine.body.count, 1);

  const portfolio = await request(app).get(`/api/portfolio/user/${student.user._id}`)
    .set(auth(student.token));
  const item = portfolio.body.items.find((i) => i.source === 'organisation-challenge');
  assert.ok(item, 'verified portfolio item exists');
  assert.equal(item.verified, true);
  assert.equal(item.endorsementCount, 1);
  assert.equal(item.endorsements[0].sourceType, 'organisation-challenge');

  // Completed challenge cannot be edited.
  const edit = await request(app).put(`/api/challenges/${creditChallengeId}`)
    .set(auth(org.token)).send({ title: 'Rename attempt' });
  assert.equal(edit.status, 409);
});

test('credit completion is blocked when the org balance is insufficient', async () => {
  // Verify org2, publish a credit challenge it cannot afford, accept student.
  await request(app).patch(`/api/admin/organisations/${org2.user._id}/verify`)
    .set(auth(admin.token)).send({ decision: 'verified' });
  await User.findByIdAndUpdate(org2.user._id, { creditBalance: 1 });
  const created = await request(app).post('/api/challenges').set(auth(org2.token))
    .send(challengeBody({
      title: 'Unaffordable credit challenge', teamSize: 1, status: 'open',
      compensation: { type: 'credit-based', credits: 20 },
      certificateOffered: false, certificateIssuer: '',
    }));
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = created.body.challenge._id;
  const apply = await request(app).post(`/api/challenges/${id}/apply`)
    .set(auth(student3.token)).send({ coverNote: 'yes' });
  await request(app).patch(`/api/applications/${apply.body.application._id}/status`)
    .set(auth(org2.token)).send({ status: 'accepted' });
  await request(app).post(`/api/challenges/${id}/accept-terms`).set(auth(student3.token));

  const complete = await request(app).post(`/api/challenges/${id}/complete`)
    .set(auth(org2.token))
    .send({ reviews: [{ student: student3.user._id, rating: 5, feedback: 'Great' }] });
  assert.equal(complete.status, 400);
  assert.match(complete.body.message, /Insufficient skill credits/);

  const still = await request(app).get(`/api/challenges/${id}`).set(auth(org2.token));
  assert.equal(still.body.challenge.status, 'open'); // not marked complete
});

test('reports and admin resolution notify/track status', async () => {
  const report = await request(app).post('/api/reports').set(auth(student.token))
    .send({
      targetType: 'organisation', targetId: org2.user._id,
      reason: 'suspicious', details: 'Asked for payment outside the platform',
    });
  assert.equal(report.status, 201, JSON.stringify(report.body));
  assert.equal(report.body.report.targetName, 'QuickKart Labs');

  const mine = await request(app).get('/api/reports/mine').set(auth(student.token));
  assert.equal(mine.body.count, 1);
  assert.equal(mine.body.reports[0].status, 'open');

  const adminList = await request(app).get('/api/admin/reports?status=open').set(auth(admin.token));
  assert.equal(adminList.body.count, 1);

  const resolved = await request(app).patch(`/api/admin/reports/${report.body.report._id}`)
    .set(auth(admin.token)).send({ status: 'resolved', adminNotes: 'Warned the organisation' });
  assert.equal(resolved.status, 200);
  assert.equal(resolved.body.report.status, 'resolved');

  const mineAfter = await request(app).get('/api/reports/mine').set(auth(student.token));
  assert.equal(mineAfter.body.reports[0].status, 'resolved');
});

test('admin suspend closes open challenges and hides the org; moderation removes challenges', async () => {
  const created = await request(app).post('/api/challenges').set(auth(org2.token))
    .send(challengeBody({
      title: 'Startup paid challenge', status: 'open',
      compensation: { type: 'paid', amount: 15000 },
      certificateOffered: false, certificateIssuer: '',
    }));
  assert.equal(created.status, 201);
  const paidId = created.body.challenge._id;

  const moderate = await request(app).patch(`/api/admin/challenges/${paidId}/moderate`)
    .set(auth(admin.token)).send({ action: 'flag', reason: 'Checking payment terms' });
  assert.equal(moderate.status, 200);
  assert.equal(moderate.body.challenge.moderation.flagged, true);

  const suspend = await request(app).patch(`/api/admin/organisations/${org2.user._id}/verify`)
    .set(auth(admin.token)).send({ decision: 'suspended', reviewNotes: 'Under review' });
  assert.equal(suspend.status, 200);
  assert.ok(suspend.body.closedChallenges >= 1);

  const list = await request(app).get('/api/challenges?search=Startup%20paid');
  assert.equal(list.body.total, 0);
  const orgProfile = await request(app).get(`/api/organisations/${org2.user._id}`);
  assert.equal(orgProfile.status, 404);
  const publish = await request(app).post(`/api/challenges/${paidId}/publish`).set(auth(org2.token));
  assert.equal(publish.status, 403);

  const remove = await request(app).patch(`/api/admin/challenges/${paidId}/moderate`)
    .set(auth(admin.token)).send({ action: 'remove', reason: 'Misleading terms' });
  assert.equal(remove.body.challenge.moderation.removed, true);
  assert.equal(remove.body.challenge.status, 'closed');
});

test('org dashboard, browse excludes orgs/admins, stats include new metrics', async () => {
  const dashboard = await request(app).get('/api/organisations/me/dashboard')
    .set(auth(org.token));
  assert.equal(dashboard.status, 200);
  assert.ok(dashboard.body.dashboard.challenges >= 2);
  assert.ok(dashboard.body.dashboard.applications >= 3);
  assert.equal(dashboard.body.dashboard.completed, 1);
  assert.equal(dashboard.body.dashboard.verificationStatus, 'verified');

  const browse = await request(app).get('/api/users?limit=50').set(auth(student.token));
  assert.equal(browse.status, 200);
  assert.ok(browse.body.users.every((u) => (u.role || 'student') === 'student'));

  const stats = await request(app).get('/api/stats');
  assert.equal(stats.status, 200);
  assert.equal(stats.body.stats.organisations.total, 2);
  assert.equal(stats.body.stats.organisations.byType.ngo, 1);
  assert.ok(stats.body.stats.challenges.posted >= 3);
  assert.equal(stats.body.stats.challenges.completed, 1);
  assert.ok(stats.body.stats.applications >= 4);
  assert.ok(stats.body.stats.teamsFormed >= 1);
  assert.equal(stats.body.stats.verifiedCompletions, 2);
  assert.equal(stats.body.stats.reportsResolved, 1);
  assert.ok('students' in stats.body.stats && 'creditsCirculated' in stats.body.stats);

  const metrics = await request(app).get('/api/admin/metrics').set(auth(admin.token));
  assert.equal(metrics.status, 200);
  assert.equal(metrics.body.metrics.verifiedCompletions, 2);
});

test('org logo upload reuses image validation/storage', async () => {
  const png = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489'
    + '0000000a49444154789c6360000000020001e221bc330000000049454e44ae426082',
    'hex'
  );
  const res = await request(app).post('/api/organisations/me/logo')
    .set(auth(org.token))
    .attach('logo', png, 'logo.png');
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.match(res.body.logoUrl, /\/uploads\/logos\//);

  const bad = await request(app).post('/api/organisations/me/logo')
    .set(auth(org.token))
    .attach('logo', Buffer.from('not an image'), 'logo.txt');
  assert.equal(bad.status, 400);
});
