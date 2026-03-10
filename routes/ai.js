const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { ask } = require('../controllers/aiController');

// POST /api/ai/ask
router.post('/ask', protect, ask);

module.exports = router;