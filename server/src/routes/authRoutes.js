const express = require('express');
const { body } = require('express-validator');
const { register, login, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

const skillArray = (field) => [
  body(field).optional().isArray().withMessage(`${field} must be an array`),
  body(`${field}.*.name`).optional().isString().trim().notEmpty().withMessage('Skill name is required'),
  body(`${field}.*.category`).optional().isIn(require('../models/User').CATEGORIES)
    .withMessage('Invalid skill category'),
];

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
    body('email').isEmail().withMessage('Provide a valid email').normalizeEmail(),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('college').optional().isString().trim(),
    ...skillArray('skillsOffered'),
    ...skillArray('skillsWanted'),
  ],
  validate,
  register
);

router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Provide a valid email').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  login
);

router.get('/me', protect, getMe);
module.exports = router;
