const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const Todo = require('../models/Todo');
const todoController = require('../controllers/todocontroller');

// Statistics & Calendar phải đặt TRƯỚC /:id để không bị match nhầm
router.get('/stats', protect, todoController.getTodoStats);
router.get('/calendar', protect, todoController.getTodosByCalendar);

router.get('/', protect, async (req, res) => {
  try {
    const todos = await Todo.find({ user: req.user._id }).sort({ dueDate: 1 });
    res.json({ success: true, data: todos });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi tải dữ liệu', error: error.message });
  }
});

router.get('/:id', protect, todoController.getTodo);

router.post('/', protect, async (req, res) => {
  try {
    const todo = await Todo.create({ ...req.body, user: req.user._id });
    res.status(201).json({ success: true, data: todo });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi tạo task', error: error.message });
  }
});

router.put('/:id', protect, async (req, res) => {
  try {
    const todo = await Todo.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      req.body,
      { new: true }
    );
    res.json({ success: true, data: todo });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi cập nhật task', error: error.message });
  }
});

router.patch('/:id/toggle', protect, todoController.toggleTodo);

router.delete('/:id', protect, async (req, res) => {
  try {
    await Todo.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Lỗi xóa task', error: error.message });
  }
});

// Subtasks
router.post('/:id/subtask', protect, todoController.addSubtask);
router.put('/:id/subtask/:subtaskId', protect, todoController.updateSubtask);
router.delete('/:id/subtask/:subtaskId', protect, todoController.deleteSubtask);

module.exports = router;