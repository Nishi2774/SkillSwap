const express = require('express');
const { body, query } = require('express-validator');
const c = require('../controllers/adminController');
const sessions = require('../controllers/sessionController');
const { protect, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();
router.use(protect, requireRole('admin'));
router.get('/organisations', [
  query('status').optional().isIn(['', 'pending', 'verified', 'rejected', 'suspended']),
], validate, c.listOrganisations);
router.patch('/organisations/:id/verify', [
  body('decision').isIn(['verified', 'rejected', 'suspended'])
    .withMessage('decision must be verified, rejected or suspended'),
  body('reviewNotes').optional().isString().trim().isLength({ max: 1000 }),
], validate, c.verifyOrganisation);
router.get('/challenges', [
  query('status').optional().isIn(['', 'draft', 'open', 'closed', 'in-progress', 'completed', 'cancelled']),
  query('search').optional().isString().trim(),
], validate, c.listChallenges);
router.patch('/challenges/:id/moderate', [
  body('action').isIn(['flag', 'remove', 'restore', 'close'])
    .withMessage('action must be flag, remove, restore or close'),
  body('reason').optional().isString().trim().isLength({ max: 500 }),
], validate, c.moderateChallenge);
router.get('/reports', [
  query('status').optional().isIn(['', 'open', 'resolved', 'dismissed']),
], validate, c.listReports);
router.patch('/reports/:id', [
  body('status').isIn(['resolved', 'dismissed'])
    .withMessage('status must be resolved or dismissed'),
  body('adminNotes').optional().isString().trim().isLength({ max: 2000 }),
], validate, c.updateReport);
router.get('/sessions', [
  query('status').optional().isIn(['proposed', 'confirmed', 'awaiting_confirmation', 'disputed', 'declined', 'cancelled', 'completed', 'no-show']),
], validate, sessions.listAdminSessions);
router.post('/sessions/:id/resolve', [
  body('outcome').isIn(['release', 'cancel'])
    .withMessage("outcome must be 'release' or 'cancel'"),
], validate, sessions.resolveDisputedSession);
router.get('/metrics', c.metrics);
module.exports = router;
