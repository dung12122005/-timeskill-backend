const express = require('express');
const router = express.Router();

const { protect } = require('../middleware/auth');
const Activity = require('../models/Activity');
const activityController = require('../controllers/activitycontroller');

// GET: lấy 20 activity gần nhất
router.get('/', protect, async (req, res) => {
  try {
    const activities = await Activity.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({
      success: true,
      data: activities
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// GET: activity theo khoảng ngày
router.get('/range', protect, activityController.getActivitiesByDateRange);

// GET: thống kê activity
router.get('/stats', protect, activityController.getActivityStats);

// DELETE: dọn activity cũ
router.delete('/cleanup', protect, activityController.cleanupOldActivities);

module.exports = router;
