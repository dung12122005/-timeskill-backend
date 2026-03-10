const Todo = require('../models/Todo');
const Activity = require('../models/Activity');

// @desc    Get all todos
// @route   GET /api/todo
// @access  Private
exports.getTodos = async (req, res) => {
    try {
        const { status, priority, category } = req.query;
        const query = { user: req.user._id };

        if (status) query.status = status;
        if (priority) query.priority = priority;
        if (category) query.category = category;

        const todos = await Todo.find(query).sort({ dueDate: 1, priority: -1 });

        res.json({
            success: true,
            count: todos.length,
            data: todos
        });
    } catch (error) {
        console.error('Get todos error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching todos',
            error: error.message
        });
    }
};

// @desc    Get single todo
// @route   GET /api/todo/:id
// @access  Private
exports.getTodo = async (req, res) => {
    try {
        const todo = await Todo.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!todo) {
            return res.status(404).json({
                success: false,
                message: 'Todo not found'
            });
        }

        res.json({
            success: true,
            data: todo
        });
    } catch (error) {
        console.error('Get todo error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching todo',
            error: error.message
        });
    }
};

// @desc    Create new todo
// @route   POST /api/todo
// @access  Private
exports.createTodo = async (req, res) => {
    try {
        const todoData = {
            ...req.body,
            user: req.user._id
        };

        const todo = await Todo.create(todoData);

        // Log activity
        await Activity.create({
            user: req.user._id,
            type: 'todolist',
            action: 'created',
            title: 'Tạo task mới',
            description: todo.title
        });

        res.status(201).json({
            success: true,
            message: 'Todo created successfully',
            data: todo
        });
    } catch (error) {
        console.error('Create todo error:', error);
        res.status(500).json({
            success: false,
            message: 'Error creating todo',
            error: error.message
        });
    }
};

// @desc    Update todo
// @route   PUT /api/todo/:id
// @access  Private
exports.updateTodo = async (req, res) => {
    try {
        let todo = await Todo.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!todo) {
            return res.status(404).json({
                success: false,
                message: 'Todo not found'
            });
        }

        // Store old completed state
        const wasCompleted = todo.completed;

        todo = await Todo.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );

        // Log activity if completed
        if (req.body.completed && !wasCompleted) {
            await Activity.create({
                user: req.user._id,
                type: 'todolist',
                action: 'completed',
                title: 'Hoàn thành task',
                description: todo.title
            });
        }

        res.json({
            success: true,
            message: 'Todo updated successfully',
            data: todo
        });
    } catch (error) {
        console.error('Update todo error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating todo',
            error: error.message
        });
    }
};

// @desc    Delete todo
// @route   DELETE /api/todo/:id
// @access  Private
exports.deleteTodo = async (req, res) => {
    try {
        const todo = await Todo.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!todo) {
            return res.status(404).json({
                success: false,
                message: 'Todo not found'
            });
        }

        await todo.deleteOne();

        // Log activity
        await Activity.create({
            user: req.user._id,
            type: 'todolist',
            action: 'deleted',
            title: 'Xóa task',
            description: todo.title
        });

        res.json({
            success: true,
            message: 'Todo deleted successfully'
        });
    } catch (error) {
        console.error('Delete todo error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting todo',
            error: error.message
        });
    }
};

// @desc    Toggle todo completion
// @route   PATCH /api/todo/:id/toggle
// @access  Private
exports.toggleTodo = async (req, res) => {
    try {
        const todo = await Todo.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!todo) {
            return res.status(404).json({
                success: false,
                message: 'Todo not found'
            });
        }

        // ✅ FIX: Toggle completed state
        todo.completed = !todo.completed;
        
        // ✅ FIX: Update status and timestamps properly
        if (todo.completed) {
            todo.completedAt = new Date();
            todo.status = 'completed';
            
            // Log activity
            await Activity.create({
                user: req.user._id,
                type: 'todolist',
                action: 'completed',
                title: 'Hoàn thành task',
                description: todo.title
            });
        } else {
            todo.completedAt = null;
            // Check if overdue
            if (todo.dueDate && new Date() > new Date(todo.dueDate)) {
                todo.status = 'overdue';
            } else {
                todo.status = 'scheduled';
            }
        }

        // ✅ FIX: IMPORTANT - Must save to persist changes
        await todo.save();

        res.json({
            success: true,
            message: todo.completed ? 'Todo marked as completed' : 'Todo marked as incomplete',
            data: todo
        });
    } catch (error) {
        console.error('Toggle todo error:', error);
        res.status(500).json({
            success: false,
            message: 'Error toggling todo',
            error: error.message
        });
    }
};

// @desc    Add subtask to todo
// @route   POST /api/todo/:id/subtask
// @access  Private
exports.addSubtask = async (req, res) => {
    try {
        const todo = await Todo.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!todo) {
            return res.status(404).json({
                success: false,
                message: 'Todo not found'
            });
        }

        todo.subtasks.push(req.body);
        await todo.save();

        res.status(201).json({
            success: true,
            message: 'Subtask added successfully',
            data: todo
        });
    } catch (error) {
        console.error('Add subtask error:', error);
        res.status(500).json({
            success: false,
            message: 'Error adding subtask',
            error: error.message
        });
    }
};

// @desc    Update subtask
// @route   PUT /api/todo/:id/subtask/:subtaskId
// @access  Private
exports.updateSubtask = async (req, res) => {
    try {
        const todo = await Todo.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!todo) {
            return res.status(404).json({
                success: false,
                message: 'Todo not found'
            });
        }

        const subtask = todo.subtasks.id(req.params.subtaskId);
        if (!subtask) {
            return res.status(404).json({
                success: false,
                message: 'Subtask not found'
            });
        }

        Object.assign(subtask, req.body);

        // Update completedAt if marking as completed
        if (req.body.completed && !subtask.completedAt) {
            subtask.completedAt = new Date();
        } else if (!req.body.completed) {
            subtask.completedAt = null;
        }

        await todo.save();

        res.json({
            success: true,
            message: 'Subtask updated successfully',
            data: todo
        });
    } catch (error) {
        console.error('Update subtask error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating subtask',
            error: error.message
        });
    }
};

// @desc    Delete subtask
// @route   DELETE /api/todo/:id/subtask/:subtaskId
// @access  Private
exports.deleteSubtask = async (req, res) => {
    try {
        const todo = await Todo.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!todo) {
            return res.status(404).json({
                success: false,
                message: 'Todo not found'
            });
        }

        todo.subtasks.pull(req.params.subtaskId);
        await todo.save();

        res.json({
            success: true,
            message: 'Subtask deleted successfully',
            data: todo
        });
    } catch (error) {
        console.error('Delete subtask error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting subtask',
            error: error.message
        });
    }
};

// @desc    Get todo statistics
// @route   GET /api/todo/stats
// @access  Private
exports.getTodoStats = async (req, res) => {
    try {
        const todos = await Todo.find({ user: req.user._id });

        const stats = {
            total: todos.length,
            completed: todos.filter(t => t.completed).length,
            pending: todos.filter(t => !t.completed && t.status !== 'overdue').length,
            overdue: todos.filter(t => t.status === 'overdue').length,
            byPriority: {
                high: todos.filter(t => t.priority === 'high').length,
                medium: todos.filter(t => t.priority === 'medium').length,
                low: todos.filter(t => t.priority === 'low').length
            },
            byCategory: {}
        };

        // Count by category
        todos.forEach(todo => {
            if (!stats.byCategory[todo.category]) {
                stats.byCategory[todo.category] = 0;
            }
            stats.byCategory[todo.category]++;
        });

        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('Get todo stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching todo statistics',
            error: error.message
        });
    }
};

// ✅ NEW: Get todos by calendar (grouped by date)
// @desc    Get todos by calendar
// @route   GET /api/todo/calendar
// @access  Private
exports.getTodosByCalendar = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        
        const query = {
            user: req.user._id,
            dueDate: {
                $exists: true,
                $ne: null
            }
        };

        if (startDate && endDate) {
            query.dueDate.$gte = new Date(startDate);
            query.dueDate.$lte = new Date(endDate);
        }

        const todos = await Todo.find(query).sort({ dueDate: 1 });

        // Group by date
        const calendar = {};
        todos.forEach(todo => {
            const dateKey = new Date(todo.dueDate).toISOString().split('T')[0];
            if (!calendar[dateKey]) {
                calendar[dateKey] = {
                    date: dateKey,
                    todos: [],
                    highPriority: 0,
                    mediumPriority: 0,
                    lowPriority: 0,
                    total: 0,
                    completed: 0
                };
            }
            
            calendar[dateKey].todos.push(todo);
            calendar[dateKey][todo.priority + 'Priority']++;
            calendar[dateKey].total++;
            if (todo.completed) {
                calendar[dateKey].completed++;
            }
        });

        res.json({
            success: true,
            data: Object.values(calendar)
        });
    } catch (error) {
        console.error('Get calendar todos error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching calendar todos',
            error: error.message
        });
    }
};

module.exports = exports;