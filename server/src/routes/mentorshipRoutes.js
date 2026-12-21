const express = require('express');
const { body, query } = require('express-validator');
const c = require('../controllers/mentorshipController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const router = express.Router();
router.use(protect);
router.post('/', [
  body('mentor').isMongoId().withMessage('Mentor id must be a valid user id'),
  body('skill').trim().notEmpty().withMessage('Which skill do you want mentoring in?'),
  body('message').optional().isString().trim().isLength({ max: 500 }),
  body('goals').optional().isArray({ max: 8 }),
  body('goals.*').optional().isString().trim().notEmpty().isLength({ max: 200 }),
], validate, c.createMentorship);
router.get('/', [
  query('role').optional().isIn(['mentor', 'mentee']),
  query('status').optional().isIn(['pending', 'active', 'declined', 'completed', 'cancelled']),
], validate, c.listMentorships);
router.patch('/:id', [
  body('status').isIn(['active', 'declined', 'completed', 'cancelled']).withMessage('Invalid status'),
], validate, c.updateMentorship);
router.put('/:id/goals', [
  body('goals').isArray({ max: 12 }).withMessage('goals must be an array'),
  body('goals.*.text').isString().trim().notEmpty().isLength({ max: 200 }),
  body('goals.*.done').optional().isBoolean(),
], validate, c.updateGoals);
module.exports = router;
