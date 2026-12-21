const express = require('express');
const { body, query } = require('express-validator');
const c = require('../controllers/challengeController');
const { protect, optionalProtect, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

const stringArray = (field, max, itemMax = 200) => [
  body(field).optional().isArray({ max }).withMessage(`${field} must be an array`),
  body(`${field}.*`).optional().isString().trim().notEmpty().isLength({ max: itemMax }),
];
// Shared create/update field validation. Business rules that need the merged
// document (paid amount, certificate issuer, publish deadline) live in
// services/challengeService.validateChallengeRules.
const challengeFields = (required) => [
  body('title')[required ? 'notEmpty' : 'optional']()
    .trim().isLength({ min: 3, max: 160 }).withMessage('Title must be 3-160 characters'),
  body('problemDescription')[required ? 'notEmpty' : 'optional']()
    .trim().isLength({ max: 4000 }).withMessage('Problem description is required'),
  ...stringArray('requiredSkills', 20, 60),
  body('category').optional().isString().trim().isLength({ max: 60 }),
  body('deadline').optional({ values: 'falsy' }).isISO8601().withMessage('deadline must be a date'),
  ...stringArray('deliverables', 20, 200),
  body('teamSize').optional().isInt({ min: 1, max: 20 }).withMessage('teamSize must be between 1 and 20'),
  body('location').optional().isObject(),
  body('location.city').optional().isString().trim().isLength({ max: 80 }),
  body('location.area').optional().isString().trim().isLength({ max: 80 }),
  body('location.mode').optional().isIn(['remote', 'on-site', 'hybrid']),
  body('eligibility').optional().isIn(['pilot-college', 'all']),
  body('pilotCollege').optional().isString().trim().isLength({ max: 120 }),
  body('compensation').optional().isObject(),
  body('compensation.type').optional().isIn(['paid', 'unpaid', 'credit-based'])
    .withMessage('compensation.type must be paid, unpaid or credit-based'),
  body('compensation.amount').optional().isFloat({ min: 0 }),
  body('compensation.credits').optional().isFloat({ min: 0 }),
  body('compensation.note').optional().isString().trim().isLength({ max: 300 }),
  body('certificateOffered').optional().isBoolean(),
  body('certificateIssuer').optional().isString().trim().isLength({ max: 160 }),
  body('termsText').optional().isString().trim().isLength({ max: 4000 }),
  body('status').optional().isIn(['draft', 'open', 'closed', 'in-progress', 'completed', 'cancelled']),
];

router.post('/', protect, requireRole('organisation'),
  challengeFields(true), validate, c.createChallenge);
router.get('/', optionalProtect, [
  query('search').optional().isString().trim(),
  query('skill').optional().isString().trim(),
  query('category').optional().isString().trim(),
  query('compensationType').optional().isIn(['', 'paid', 'unpaid', 'credit-based']),
  query('mode').optional().isIn(['', 'remote', 'on-site', 'hybrid']),
  query('city').optional().isString().trim(),
  query('eligibility').optional().isIn(['', 'pilot-college', 'all']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
], validate, c.listChallenges);
// Static segments before /:id.
router.get('/mine', protect, requireRole('organisation'), c.myChallenges);
router.get('/verified-completions/mine', protect, requireRole('student'), c.myVerifiedCompletions);
router.get('/:id', optionalProtect, c.getChallenge);
router.put('/:id', protect, requireRole('organisation'),
  challengeFields(false), validate, c.updateChallenge);
router.post('/:id/publish', protect, requireRole('organisation'), c.publishChallenge);
router.post('/:id/close', protect, requireRole('organisation'), c.closeChallenge);
router.post('/:id/apply', protect, requireRole('student'), [
  body('coverNote').optional().isString().trim().isLength({ max: 2000 }),
  body('skillsExplanation').optional().isString().trim().isLength({ max: 2000 }),
  body('availability').optional().isString().trim().isLength({ max: 300 }),
  body('portfolioItems').optional().isArray({ max: 10 }),
  body('portfolioItems.*').optional().isMongoId(),
], validate, c.applyToChallenge);
router.get('/:id/applications', protect, requireRole('organisation', 'admin'), c.challengeApplications);
router.post('/:id/accept-terms', protect, requireRole('student'), c.acceptTerms);
router.get('/:id/workspace', protect, c.getWorkspace);
router.post('/:id/tasks', protect, [
  body('title').trim().notEmpty().isLength({ max: 160 }).withMessage('Task title is required'),
  body('description').optional().isString().trim().isLength({ max: 500 }),
  body('assignee').optional({ values: 'falsy' }).isMongoId(),
], validate, c.createChallengeTask);
router.patch('/:id/tasks/:taskId', protect, [
  body('title').optional().trim().notEmpty().isLength({ max: 160 }),
  body('description').optional().isString().trim().isLength({ max: 500 }),
  body('status').optional().isIn(['todo', 'doing', 'done']),
  body('assignee').optional({ values: 'falsy' }).isMongoId(),
], validate, c.updateChallengeTask);
router.post('/:id/announcements', protect, requireRole('organisation'), [
  body('title').trim().notEmpty().isLength({ max: 160 }).withMessage('Announcement title is required'),
  body('body').optional().isString().trim().isLength({ max: 2000 }),
], validate, c.createAnnouncement);
router.post('/:id/submissions', protect, requireRole('student'), [
  body('title').trim().notEmpty().isLength({ max: 160 }).withMessage('Submission title is required'),
  body('link').optional({ values: 'falsy' }).isString().trim().isLength({ max: 500 }),
  body('fileUrl').optional({ values: 'falsy' }).isString().trim().isLength({ max: 500 }),
  body('note').optional().isString().trim().isLength({ max: 2000 }),
], validate, c.createSubmission);
router.get('/:id/submissions', protect, c.listSubmissions);
router.post('/:id/complete', protect, requireRole('organisation'), [
  body('reviews').isArray({ min: 1 }).withMessage('reviews are required for every active team member'),
  body('reviews.*.student').optional().isMongoId().withMessage('Each review needs a student id'),
  body('reviews.*.studentId').optional().isMongoId(),
  body('reviews.*.rating').isFloat({ min: 1, max: 5 }).withMessage('rating must be between 1 and 5'),
  body('reviews.*.feedback').trim().notEmpty().isLength({ max: 2000 })
    .withMessage('feedback is required for every active team member'),
  body('reviews.*.role').optional().isString().trim().isLength({ max: 80 }),
  body('reviews.*.skills').optional().isArray({ max: 20 }),
], validate, c.completeChallenge);
module.exports = router;
