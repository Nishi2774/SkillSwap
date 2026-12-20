const express = require('express');
const { body, query } = require('express-validator');
const { createRequest, listRequests, updateRequestStatus } = require('../controllers/requestController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();
router.use(protect);

router.post(
  '/',
  [
    body('to').isMongoId().withMessage('Recipient id must be a valid user id'),
    body('offeredSkill').trim().notEmpty().withMessage('Tell them which skill you offer'),
    body('wantedSkill').trim().notEmpty().withMessage('Tell them which skill you want to learn'),
    body('message').optional().isString().trim().isLength({ max: 500 }),
  ],
  validate,
  createRequest
);

router.get(
  '/',
  [query('box').optional().isIn(['sent', 'received']).withMessage('box must be sent or received')],
  validate,
  listRequests
);

router.patch(
  '/:id',
  [body('status').isIn(['accepted', 'rejected', 'cancelled']).withMessage('Invalid status')],
  validate,
  updateRequestStatus
);

module.exports = router;
