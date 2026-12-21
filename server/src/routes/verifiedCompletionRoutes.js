const express = require('express');
const c = require('../controllers/challengeController');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();
router.get('/mine', protect, requireRole('student'), c.myVerifiedCompletions);
router.get('/student/:studentId', c.verifiedForStudent);
module.exports = router;
