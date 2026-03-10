const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const gamificationController = require('../controllers/gamificationController');

// Get achievements
router.get('/', protect, gamificationController.getAchievements);

module.exports = router;