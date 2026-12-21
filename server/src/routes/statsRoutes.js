const express = require('express');
const c = require('../controllers/statsController');
const router = express.Router();
// Public: outcome metrics shown on the landing page.
router.get('/', c.getStats);
module.exports = router;
