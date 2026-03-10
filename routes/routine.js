const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const DailyRoutine = require('../models/DailyRoutine');
const routineController = require('../controllers/routinecontroller');

// Stats phải đặt TRƯỚC /:id để không bị match nhầm
router.get('/stats', protect, routineController.getRoutineStats);   // FIX: getStatistics -> getRoutineStats

router.get('/', protect, async (req, res) => {
  try {
    const routines = await DailyRoutine.find({ user: req.user._id }).sort({ date: -1 });
    res.json({ success: true, data: routines });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi tải dữ liệu', error: error.message });
  }
});

router.get('/date/:date', protect, routineController.getDailyRoutine);  // FIX: getRoutineByDate -> getDailyRoutine

router.post('/', protect, async (req, res) => {
  try {
    const routine = await DailyRoutine.create({ ...req.body, user: req.user._id });
    res.status(201).json({ success: true, data: routine });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi tạo lịch trình', error: error.message });
  }
});

router.put('/:id', protect, async (req, res) => {
  try {
    const routine = await DailyRoutine.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      req.body,
      { new: true }
    );
    res.json({ success: true, data: routine });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi cập nhật lịch trình', error: error.message });
  }
});

router.delete('/:id', protect, routineController.deleteDailyRoutine);

// Quản lý activities trong routine
router.post('/:id/activity', protect, routineController.addRoutineActivity);
router.put('/:id/activity/:activityId', protect, routineController.updateRoutineActivity);
router.delete('/:id/activity/:activityId', protect, routineController.deleteRoutineActivity);

// Mood
router.put('/:id/mood', protect, routineController.updateMood);

// Habits
router.put('/:id/habits', protect, routineController.updateHabits);
router.patch('/:id/habit/:habitId/toggle', protect, routineController.toggleHabit);

module.exports = router;