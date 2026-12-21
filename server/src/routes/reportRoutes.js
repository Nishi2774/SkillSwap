const express = require('express');
const { body } = require('express-validator');
const c = require('../controllers/reportController');
const { protect, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const Report = require('../models/Report');

const router = express.Router();
router.post('/', protect, requireRole('student'), [
  body('targetType').isIn(['organisation', 'challenge'])
    .withMessage('targetType must be organisation or challenge'),
  body('targetId').isMongoId().withMessage('targetId is required'),
  body('reason').optional().isIn(Report.REASONS).withMessage('Invalid report reason'),
  body('category').optional().isIn(Report.REASONS).withMessage('Invalid report reason'),
  body('details').optional().isString().trim().isLength({ max: 2000 }),
], validate, c.createReport);
router.get('/mine', protect, requireRole('student'), c.myReports);
module.exports = router;
