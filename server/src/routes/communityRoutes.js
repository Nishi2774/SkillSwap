const express = require('express');
const { body, query } = require('express-validator');
const c = require('../controllers/communityController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const router = express.Router();
router.use(protect);
const communityFields = [
  body('name').trim().isLength({ min: 3, max: 120 }).withMessage('Name must be 3–120 characters'),
  body('institution').optional().isString().trim().isLength({ max: 160 }),
  body('description').optional().isString().trim().isLength({ max: 1000 }),
  body('type').optional().isIn(['campus', 'club', 'community']),
];
router.post('/', communityFields, validate, c.createCommunity);
router.get('/', [
  query('search').optional().isString().trim(),
  query('type').optional().isIn(['campus', 'club', 'community']),
], validate, c.listCommunities);
router.get('/:id', c.getCommunity);
router.patch('/:id', [
  body('name').optional().trim().isLength({ min: 3, max: 120 }),
  body('institution').optional().isString().trim().isLength({ max: 160 }),
  body('description').optional().isString().trim().isLength({ max: 1000 }),
  body('type').optional().isIn(['campus', 'club', 'community']),
], validate, c.updateCommunity);
router.post('/:id/join', c.joinCommunity);
router.post('/:id/leave', c.leaveCommunity);
router.post('/:id/events', [
  body('title').trim().isLength({ min: 3, max: 140 }).withMessage('Event title is required'),
  body('description').optional().isString().trim().isLength({ max: 1000 }),
  body('startsAt').isISO8601().withMessage('startsAt must be a valid date/time'),
  body('mode').optional().isIn(['online', 'in-person', 'hybrid']),
  body('location').optional().isString().trim().isLength({ max: 200 }),
  body('capacity').optional().isInt({ min: 0, max: 1000 }),
], validate, c.createEvent);
router.post('/:id/events/:eventId/rsvp', [
  body('attending').optional().isBoolean(),
], validate, c.rsvpEvent);
module.exports = router;
