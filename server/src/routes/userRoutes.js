const express = require('express');
const { body, query } = require('express-validator');
const { browseUsers, getUser, updateProfile } = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const User = require('../models/User');

const router = express.Router();
router.use(protect);

router.get(
  '/',
  [
    query('search').optional().isString().trim(),
    query('category').optional().isIn(['', ...User.CATEGORIES]).withMessage('Invalid category'),
  ],
  validate,
  browseUsers
);

router.put(
  '/me',
  [
    body('name').optional().trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
    body('college').optional().isString().trim(),
    body('bio').optional().isString().trim().isLength({ max: 400 }).withMessage('Bio is too long'),
    body('skillsOffered').optional().isArray(),
    body('skillsWanted').optional().isArray(),
    body('skillsOffered.*.name').optional().isString().trim().notEmpty(),
    body('skillsWanted.*.name').optional().isString().trim().notEmpty(),
    body('skillsOffered.*.category').optional().isIn(User.CATEGORIES).withMessage('Invalid skill category'),
    body('skillsWanted.*.category').optional().isIn(User.CATEGORIES).withMessage('Invalid skill category'),
  ],
  validate,
  updateProfile
);

router.get('/:id', getUser);
module.exports = router;
