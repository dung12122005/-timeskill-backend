const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const WeeklyPlan = require('../models/WeeklyPlan');
const Activity = require('../models/Activity');
const plannerController = require('../controllers/plannercontroller');

router.get('/', protect, async (req, res) => {
  try {
    const plans = await WeeklyPlan.find({ user: req.user._id }).sort({ weekStartDate: -1 });
    res.json({ success: true, data: plans });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi tải dữ liệu', error: error.message });
  }
});

router.get('/current', protect, async (req, res) => {
  try {
    const now = new Date();
    const plan = await WeeklyPlan.findOne({
      user: req.user._id,
      weekStartDate: { $lte: now },
      weekEndDate: { $gte: now }
    });
    res.json({ success: true, data: plan });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi tải dữ liệu', error: error.message });
  }
});

router.post('/', protect, async (req, res) => {
  try {
    const plan = await WeeklyPlan.create({ ...req.body, user: req.user._id });

    await Activity.create({
      user: req.user._id,
      type: 'planner',
      action: 'created',
      title: 'Tạo kế hoạch tuần'
    });

    res.status(201).json({ success: true, data: plan });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi tạo kế hoạch', error: error.message });
  }
});

router.put('/:id', protect, async (req, res) => {
  try {
    const plan = await WeeklyPlan.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      req.body,
      { new: true }
    );
    res.json({ success: true, data: plan });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi cập nhật kế hoạch', error: error.message });
  }
});

router.delete('/:id', protect, async (req, res) => {
  try {
    await WeeklyPlan.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi xóa kế hoạch', error: error.message });
  }
});

router.put('/:id/self-review', protect, plannerController.submitSelfReview);

module.exports = router;