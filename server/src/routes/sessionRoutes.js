const express = require('express');
const { body, query } = require('express-validator');
const c = require('../controllers/sessionController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const router = express.Router();
router.use(protect);
router.post('/', [
  body('mentorship').isMongoId().withMessage('Mentorship id must be valid'),
  body('topic').trim().notEmpty().isLength({ max: 160 }).withMessage('Session topic is required'),
  body('scheduledAt').isISO8601().withMessage('scheduledAt must be a valid date/time'),
  body('durationHours').isFloat({ min: 0.5, max: 4 })
    .custom((v) => Number.isInteger(Number(v) * 2))
    .withMessage('Duration must be 0.5–4 hours in 0.5 increments'),
  body('mode').optional().isIn(['online', 'in-person']),
  body('location').optional().isString().trim().isLength({ max: 200 }),
], validate, c.createSession);
router.get('/', [
  query('when').optional().isIn(['upcoming', 'past']),
  query('status').optional().isIn(['proposed', 'confirmed', 'declined', 'cancelled', 'completed', 'no-show', 'awaiting_confirmation', 'disputed']),
], validate, c.listSessions);
router.patch('/:id', [
  body('status').isIn(['confirmed', 'declined', 'cancelled', 'completed', 'no-show']).withMessage('Invalid status'),
  body('progressNotes').optional().isString().trim().isLength({ max: 1000 }),
], validate, c.updateSession);

// Learner confirmation / dispute of a teacher-marked session (credits move
// only on confirm; dispute freezes them for admin resolution).
router.post('/:id/confirm', c.confirmSession);
router.post('/:id/dispute', [
  body('reason').optional().isString().trim().isLength({ min: 1, max: 1000 })
    .withMessage('A dispute reason is required'),
  body('disputeReason').optional().isString().trim().isLength({ min: 1, max: 1000 }),
], validate, c.disputeSession);
module.exports = router;
