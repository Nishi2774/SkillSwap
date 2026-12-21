const express = require('express');
const { query } = require('express-validator');
const c = require('../controllers/creditController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const router = express.Router();
router.use(protect);
router.get('/me', [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
], validate, c.getWallet);
module.exports = router;
