const express = require('express');
const { body } = require('express-validator');
const c = require('../controllers/portfolioController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { uploadPortfolioImage } = require('../middleware/upload');
const router = express.Router();
router.use(protect);
router.post('/', uploadPortfolioImage, [
  body('title').trim().isLength({ min: 3, max: 120 }).withMessage('Title must be 3–120 characters'),
  body('description').optional().isString().trim().isLength({ max: 1000 }),
  body('link').optional({ values: 'falsy' }).isURL().withMessage('link must be a valid URL'),
  body('project').optional({ values: 'falsy' }).isMongoId(),
  body('exchangeRequest').optional({ values: 'falsy' }).isMongoId(),
], validate, c.createItem);
router.get('/user/:id', c.listForUser);
router.delete('/:id', c.deleteItem);
router.post('/:id/endorse', [
  body('feedback').trim().isLength({ min: 3, max: 600 }).withMessage('Feedback must be 3–600 characters'),
], validate, c.endorseItem);
module.exports = router;
