const express = require('express');
const { body } = require('express-validator');
const c = require('../controllers/challengeController');
const { protect, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();
router.patch('/:id/review', protect, requireRole('organisation'), [
  body('status').optional().isIn(['approved', 'changes-requested']),
  body('decision').optional().isIn(['approved', 'changes-requested']),
  body('feedback').optional().isString().trim().isLength({ max: 2000 }),
], validate, c.reviewSubmission);
module.exports = router;
