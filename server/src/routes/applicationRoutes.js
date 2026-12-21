const express = require('express');
const { body } = require('express-validator');
const c = require('../controllers/challengeController');
const { protect, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();
router.get('/mine', protect, requireRole('student'), c.myApplications);
router.patch('/:id/status', protect, requireRole('organisation'), [
  body('status').optional().isIn(['shortlisted', 'accepted', 'rejected'])
    .withMessage('status must be shortlisted, accepted or rejected'),
  body('decision').optional().isIn(['shortlisted', 'accepted', 'rejected']),
  body('orgMessage').optional().isString().trim().isLength({ max: 1000 }),
  body('rejectionReason').optional().isString().trim().isLength({ max: 1000 }),
  body('role').optional().isString().trim().isLength({ max: 80 }),
], validate, c.updateApplicationStatus);
router.post('/:id/withdraw', protect, requireRole('student'), c.withdrawApplication);
module.exports = router;
