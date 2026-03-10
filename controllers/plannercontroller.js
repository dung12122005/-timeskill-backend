const WeeklyPlan = require('../models/WeeklyPlan');
const Activity = require('../models/Activity');

// Helper function to get week number
function getWeekNumber(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

// @desc    Get all weekly plans
// @route   GET /api/planner
// @access  Private
exports.getWeeklyPlans = async (req, res) => {
    try {
        const plans = await WeeklyPlan.find({ user: req.user._id })
            .sort({ weekStartDate: -1 });

        res.json({
            success: true,
            count: plans.length,
            data: plans
        });
    } catch (error) {
        console.error('Get weekly plans error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching weekly plans',
            error: error.message
        });
    }
};

// @desc    Get current week plan
// @route   GET /api/planner/current
// @access  Private
exports.getCurrentWeekPlan = async (req, res) => {
    try {
        const today = new Date();
        const dayOfWeek = today.getDay();
        const diff = today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
        
        const weekStart = new Date(today.setDate(diff));
        weekStart.setHours(0, 0, 0, 0);
        
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);
        weekEnd.setHours(23, 59, 59, 999);

        let plan = await WeeklyPlan.findOne({
            user: req.user._id,
            weekStartDate: { $lte: weekEnd },
            weekEndDate: { $gte: weekStart }
        });

        if (!plan) {
            // Create new plan for current week
            plan = await WeeklyPlan.create({
                user: req.user._id,
                weekStartDate: weekStart,
                weekEndDate: weekEnd,
                weekNumber: getWeekNumber(weekStart),
                year: weekStart.getFullYear(),
                tasks: [],
                weeklyGoals: '',
                status: 'in-progress'
            });
        }

        res.json({
            success: true,
            data: plan
        });
    } catch (error) {
        console.error('Get current week plan error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching current week plan',
            error: error.message
        });
    }
};

// @desc    Get single weekly plan
// @route   GET /api/planner/:id
// @access  Private
exports.getWeeklyPlan = async (req, res) => {
    try {
        const plan = await WeeklyPlan.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!plan) {
            return res.status(404).json({
                success: false,
                message: 'Weekly plan not found'
            });
        }

        res.json({
            success: true,
            data: plan
        });
    } catch (error) {
        console.error('Get weekly plan error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching weekly plan',
            error: error.message
        });
    }
};

// @desc    Create new weekly plan
// @route   POST /api/planner
// @access  Private
exports.createWeeklyPlan = async (req, res) => {
    try {
        const {
            weekStartDate,
            weekEndDate,
            weekNumber,
            year,
            tasks,
            weeklyGoals,
            dailyCheckins,
            selfReview
        } = req.body;

        // ✅ FIX: Validate required fields
        if (!weekStartDate || !weekEndDate) {
            return res.status(400).json({
                success: false,
                message: 'Week start date and end date are required'
            });
        }

        // ✅ FIX: Prepare plan data with proper defaults
        const planData = {
            user: req.user._id,
            weekStartDate: new Date(weekStartDate),
            weekEndDate: new Date(weekEndDate),
            weekNumber: weekNumber || getWeekNumber(new Date(weekStartDate)),
            year: year || new Date(weekStartDate).getFullYear(),
            tasks: tasks || [],
            weeklyGoals: weeklyGoals || '',
            dailyCheckins: dailyCheckins || [],
            selfReview: selfReview || {},
            status: 'in-progress'
        };

        const plan = await WeeklyPlan.create(planData);

        // Log activity
        await Activity.create({
            user: req.user._id,
            type: 'planner',
            action: 'created',
            title: 'Tạo kế hoạch tuần mới',
            description: `Tuần ${plan.weekNumber} - ${plan.year}`
        });

        res.status(201).json({
            success: true,
            message: 'Weekly plan created successfully',
            data: plan
        });
    } catch (error) {
        console.error('Create weekly plan error:', error);
        res.status(500).json({
            success: false,
            message: 'Error creating weekly plan',
            error: error.message
        });
    }
};

// @desc    Update weekly plan
// @route   PUT /api/planner/:id
// @access  Private
exports.updateWeeklyPlan = async (req, res) => {
    try {
        let plan = await WeeklyPlan.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!plan) {
            return res.status(404).json({
                success: false,
                message: 'Weekly plan not found'
            });
        }

        // ✅ FIX: Update fields properly
        const allowedUpdates = [
            'tasks',
            'weeklyGoals',
            'dailyCheckins',
            'selfReview',
            'mentorFeedback',
            'status'
        ];

        // ✅ FIX: Update each field individually to ensure it persists
        allowedUpdates.forEach(field => {
            if (req.body[field] !== undefined) {
                plan[field] = req.body[field];
            }
        });

        // ✅ FIX: Mark modified and save
        plan.markModified('tasks');
        plan.markModified('weeklyGoals');
        plan.markModified('dailyCheckins');
        plan.markModified('selfReview');
        
        await plan.save();

        // Log activity
        await Activity.create({
            user: req.user._id,
            type: 'planner',
            action: 'updated',
            title: 'Cập nhật kế hoạch tuần',
            description: `Tuần ${plan.weekNumber} - ${plan.year}`
        });

        res.json({
            success: true,
            message: 'Weekly plan updated successfully',
            data: plan
        });
    } catch (error) {
        console.error('Update weekly plan error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating weekly plan',
            error: error.message
        });
    }
};

// @desc    Delete weekly plan
// @route   DELETE /api/planner/:id
// @access  Private
exports.deleteWeeklyPlan = async (req, res) => {
    try {
        const plan = await WeeklyPlan.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!plan) {
            return res.status(404).json({
                success: false,
                message: 'Weekly plan not found'
            });
        }

        await plan.deleteOne();

        res.json({
            success: true,
            message: 'Weekly plan deleted successfully'
        });
    } catch (error) {
        console.error('Delete weekly plan error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting weekly plan',
            error: error.message
        });
    }
};

// @desc    Add task to weekly plan
// @route   POST /api/planner/:id/task
// @access  Private
exports.addTask = async (req, res) => {
    try {
        const plan = await WeeklyPlan.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!plan) {
            return res.status(404).json({
                success: false,
                message: 'Weekly plan not found'
            });
        }

        // ✅ FIX: Validate task data
        const { name, description, dueDate, priority } = req.body;
        
        if (!name) {
            return res.status(400).json({
                success: false,
                message: 'Task name is required'
            });
        }

        const newTask = {
            name: name.trim(),
            description: description || '',
            dueDate: dueDate || null,
            priority: priority || 'medium',
            completed: false,
            createdAt: new Date()
        };

        plan.tasks.push(newTask);
        plan.markModified('tasks');
        await plan.save();

        res.status(201).json({
            success: true,
            message: 'Task added successfully',
            data: plan
        });
    } catch (error) {
        console.error('Add task error:', error);
        res.status(500).json({
            success: false,
            message: 'Error adding task',
            error: error.message
        });
    }
};

// @desc    Update task in weekly plan
// @route   PUT /api/planner/:id/task/:taskId
// @access  Private
exports.updateTask = async (req, res) => {
    try {
        const plan = await WeeklyPlan.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!plan) {
            return res.status(404).json({
                success: false,
                message: 'Weekly plan not found'
            });
        }

        const task = plan.tasks.id(req.params.taskId);
        if (!task) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        // ✅ FIX: Update task fields
        const allowedFields = ['name', 'description', 'dueDate', 'priority', 'completed', 'notes'];
        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                task[field] = req.body[field];
            }
        });

        // Update completedAt
        if (req.body.completed && !task.completedAt) {
            task.completedAt = new Date();
        } else if (req.body.completed === false) {
            task.completedAt = null;
        }

        plan.markModified('tasks');
        await plan.save();

        res.json({
            success: true,
            message: 'Task updated successfully',
            data: plan
        });
    } catch (error) {
        console.error('Update task error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating task',
            error: error.message
        });
    }
};

// @desc    Delete task from weekly plan
// @route   DELETE /api/planner/:id/task/:taskId
// @access  Private
exports.deleteTask = async (req, res) => {
    try {
        const plan = await WeeklyPlan.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!plan) {
            return res.status(404).json({
                success: false,
                message: 'Weekly plan not found'
            });
        }

        plan.tasks.pull(req.params.taskId);
        plan.markModified('tasks');
        await plan.save();

        res.json({
            success: true,
            message: 'Task deleted successfully',
            data: plan
        });
    } catch (error) {
        console.error('Delete task error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting task',
            error: error.message
        });
    }
};

// @desc    Add daily check-in
// @route   POST /api/planner/:id/checkin
// @access  Private
exports.addDailyCheckin = async (req, res) => {
    try {
        const plan = await WeeklyPlan.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!plan) {
            return res.status(404).json({
                success: false,
                message: 'Weekly plan not found'
            });
        }

        const { date, notes, mood, productivity } = req.body;

        // Check if check-in already exists for this date
        const existingIndex = plan.dailyCheckins.findIndex(
            checkin => new Date(checkin.date).toDateString() === new Date(date).toDateString()
        );

        if (existingIndex >= 0) {
            // Update existing check-in
            plan.dailyCheckins[existingIndex] = {
                date: new Date(date),
                notes: notes || '',
                mood: mood || 'neutral',
                productivity: productivity || 5
            };
        } else {
            // Add new check-in
            plan.dailyCheckins.push({
                date: new Date(date),
                notes: notes || '',
                mood: mood || 'neutral',
                productivity: productivity || 5
            });
        }

        plan.markModified('dailyCheckins');
        await plan.save();

        res.json({
            success: true,
            message: 'Daily check-in saved successfully',
            data: plan
        });
    } catch (error) {
        console.error('Add daily check-in error:', error);
        res.status(500).json({
            success: false,
            message: 'Error saving daily check-in',
            error: error.message
        });
    }
};

// @desc    Submit self review
// @route   POST /api/planner/:id/review
// @access  Private
exports.submitSelfReview = async (req, res) => {
    try {
        const plan = await WeeklyPlan.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!plan) {
            return res.status(404).json({
                success: false,
                message: 'Weekly plan not found'
            });
        }

        plan.selfReview = {
            achievements: req.body.achievements || '',
            challenges: req.body.challenges || '',
            lessonsLearned: req.body.lessonsLearned || '',
            nextWeekGoals: req.body.nextWeekGoals || '',
            rating: req.body.rating || 0,
            submittedAt: new Date()
        };

        plan.status = 'reviewed';
        plan.markModified('selfReview');
        await plan.save();

        // Log activity
        await Activity.create({
            user: req.user._id,
            type: 'planner',
            action: 'completed',
            title: 'Hoàn thành review tuần',
            description: `Tuần ${plan.weekNumber} - Rating: ${plan.selfReview.rating}/10`
        });

        res.json({
            success: true,
            message: 'Self review submitted successfully',
            data: plan
        });
    } catch (error) {
        console.error('Submit self review error:', error);
        res.status(500).json({
            success: false,
            message: 'Error submitting self review',
            error: error.message
        });
    }
};

// @desc    Get planner statistics
// @route   GET /api/planner/stats
// @access  Private
exports.getPlannerStats = async (req, res) => {
    try {
        const plans = await WeeklyPlan.find({ user: req.user._id });

        const stats = {
            totalPlans: plans.length,
            completedPlans: plans.filter(p => p.status === 'reviewed').length,
            totalTasks: 0,
            completedTasks: 0,
            averageRating: 0
        };

        let totalRating = 0;
        let reviewedCount = 0;

        plans.forEach(plan => {
            stats.totalTasks += plan.tasks.length;
            stats.completedTasks += plan.tasks.filter(t => t.completed).length;
            
            if (plan.selfReview && plan.selfReview.rating) {
                totalRating += plan.selfReview.rating;
                reviewedCount++;
            }
        });

        if (reviewedCount > 0) {
            stats.averageRating = (totalRating / reviewedCount).toFixed(1);
        }

        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('Get planner stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching planner statistics',
            error: error.message
        });
    }
};

module.exports = exports;