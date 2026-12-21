const express = require('express');
const { body, query } = require('express-validator');
const c = require('../controllers/projectController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const User = require('../models/User');
const router = express.Router();
router.use(protect);
const stringArray = (field, max) => [
  body(field).optional().isArray({ max }).withMessage(`${field} must be an array`),
  body(`${field}.*`).optional().isString().trim().notEmpty().isLength({ max: 60 }),
];
router.post('/', [
  body('title').trim().isLength({ min: 3, max: 120 }).withMessage('Title must be 3–120 characters'),
  body('description').trim().notEmpty().isLength({ max: 1500 }).withMessage('Description is required'),
  body('category').optional().isIn(User.CATEGORIES).withMessage('Invalid category'),
  ...stringArray('skillsNeeded', 12),
  ...stringArray('rolesNeeded', 8),
  body('maxTeamSize').optional().isInt({ min: 2, max: 20 }),
], validate, c.createProject);
router.get('/', [
  query('search').optional().isString().trim(),
  query('category').optional().isIn(['', ...User.CATEGORIES]),
  query('status').optional().isIn(['open', 'in-progress', 'completed', 'cancelled']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
], validate, c.listProjects);
router.get('/:id', c.getProject);
router.patch('/:id', [
  body('title').optional().trim().isLength({ min: 3, max: 120 }),
  body('description').optional().trim().notEmpty().isLength({ max: 1500 }),
  body('category').optional().isIn(User.CATEGORIES),
  ...stringArray('skillsNeeded', 12),
  ...stringArray('rolesNeeded', 8),
  body('maxTeamSize').optional().isInt({ min: 2, max: 20 }),
  body('status').optional().isIn(['open', 'in-progress', 'completed', 'cancelled']),
], validate, c.updateProject);
router.post('/:id/apply', [
  body('role').optional().isString().trim().isLength({ max: 80 }),
  body('message').optional().isString().trim().isLength({ max: 500 }),
], validate, c.applyToProject);
router.patch('/:id/applications/:applicationId', [
  body('status').isIn(['accepted', 'rejected']).withMessage('Status must be accepted or rejected'),
], validate, c.decideApplication);
router.post('/:id/tasks', [
  body('title').trim().notEmpty().isLength({ max: 160 }).withMessage('Task title is required'),
  body('description').optional().isString().trim().isLength({ max: 500 }),
  body('assignee').optional({ values: 'falsy' }).isMongoId(),
], validate, c.createTask);
router.patch('/:id/tasks/:taskId', [
  body('title').optional().trim().notEmpty().isLength({ max: 160 }),
  body('description').optional().isString().trim().isLength({ max: 500 }),
  body('status').optional().isIn(['todo', 'doing', 'done']),
  body('assignee').optional({ values: 'falsy' }).isMongoId(),
], validate, c.updateTask);
module.exports = router;
