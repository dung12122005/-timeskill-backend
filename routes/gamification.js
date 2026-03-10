const express = require('express');
const router  = express.Router();
const { protect } = require('../middleware/auth');
const g = require('../controllers/gamificationController');

// Stats
router.get('/stats',           protect, g.getGamificationStats);

// XP / Gems
router.post('/xp',             protect, g.addXP);
router.post('/gems',           protect, g.addGems);

// Daily check-in
router.post('/checkin',        protect, g.dailyCheckIn);

// Leaderboard
router.get('/leaderboard',     protect, g.getLeaderboard);

// Power-ups
router.post('/powerup/use',    protect, g.usePowerUp);

// Shop / Power-up buy (hai alias)
router.post('/shop/buy',       protect, g.buyShopItem);
router.post('/powerup/buy',    protect, g.buyShopItem);

// Badges
router.get('/badges',          protect, g.getUnlockedAchievements);   // GET: list badges
router.put('/badges',          protect, g.setFeaturedBadges);          // PUT: set featured
router.put('/badges/featured', protect, g.setFeaturedBadges);          // alias

// Achievements (also via /achievements route)
router.get('/achievements',          protect, g.getAchievements);
router.get('/achievements/unlocked', protect, g.getUnlockedAchievements);

module.exports = router;