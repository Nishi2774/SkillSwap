const express = require('express');
const { body, query } = require('express-validator');
const c = require('../controllers/organisationController');
const { protect, optionalProtect, requireRole } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { uploadImage } = require('../middleware/upload');

const router = express.Router();
router.get('/', [
  query('type').optional().isIn(['', 'small-business', 'startup', 'ngo']),
  query('city').optional().isString().trim(),
  query('search').optional().isString().trim(),
  query('verifiedOnly').optional().isIn(['true', 'false', '1', '0', 'yes', 'no']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
], validate, c.listOrganisations);
// /me routes must precede /:id.
router.get('/me', protect, requireRole('organisation'), c.getMe);
router.put('/me', protect, requireRole('organisation'), [
  body('name').optional().trim().isLength({ min: 2, max: 120 }),
  body('type').optional().isIn(['small-business', 'startup', 'ngo']),
  body('description').optional().isString().trim().isLength({ max: 1000 }),
  body('website').optional({ values: 'falsy' }).isString().trim().isLength({ max: 300 }),
  body('city').optional().isString().trim().isLength({ max: 80 }),
  body('area').optional().isString().trim().isLength({ max: 80 }),
  body('contactEmail').optional({ values: 'falsy' }).isEmail(),
  body('logoUrl').optional({ values: 'falsy' }).isString().trim().isLength({ max: 500 }),
  body('registrationNumber').optional().isString().trim().isLength({ max: 80 }),
  body('proofLink').optional({ values: 'falsy' }).isString().trim().isLength({ max: 300 }),
], validate, c.updateMe);
router.post('/me/logo', protect, requireRole('organisation'), uploadImage('logo'), c.uploadLogo);
router.get('/me/dashboard', protect, requireRole('organisation'), c.dashboard);
router.get('/:id', optionalProtect, c.getOrganisation);
module.exports = router;
