const DailyRoutine = require('../models/DailyRoutine');
const Activity = require('../models/Activity');

// @desc    Get all daily routines
// @route   GET /api/routine
// @access  Private
exports.getDailyRoutines = async (req, res) => {
    try {
        const { date } = req.query;
        const query = { user: req.user._id };

        if (date) {
            const targetDate = new Date(date);
            const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
            const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));
            
            query.date = {
                $gte: startOfDay,
                $lte: endOfDay
            };
        }

        const routines = await DailyRoutine.find(query).sort({ date: -1 });

        res.json({
            success: true,
            count: routines.length,
            data: routines
        });
    } catch (error) {
        console.error('Get daily routines error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching daily routines',
            error: error.message
        });
    }
};

// @desc    Get today's routine
// @route   GET /api/routine/today
// @access  Private
exports.getTodayRoutine = async (req, res) => {
    try {
        const today = new Date();
        const startOfDay = new Date(today.setHours(0, 0, 0, 0));
        const endOfDay = new Date(today.setHours(23, 59, 59, 999));

        let routine = await DailyRoutine.findOne({
            user: req.user._id,
            date: {
                $gte: startOfDay,
                $lte: endOfDay
            }
        });

        // If no routine exists for today, create one
        if (!routine) {
            routine = await DailyRoutine.create({
                user: req.user._id,
                date: new Date(),
                routines: [],
                mood: {
                    morning: null,
                    evening: null
                }
            });
        }

        res.json({
            success: true,
            data: routine
        });
    } catch (error) {
        console.error('Get today routine error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching today routine',
            error: error.message
        });
    }
};

// @desc    Get routine by date (upsert: tạo mới nếu chưa có, copy default activities từ ngày trước)
// @route   GET /api/routine/date/:date
// @access  Private
exports.getDailyRoutine = async (req, res) => {
    try {
        // ✅ FIX: dùng đúng req.params.date thay vì req.params.id
        const dateStr = req.params.date;
        const targetDate = new Date(dateStr);
        const startOfDay = new Date(targetDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(targetDate);
        endOfDay.setHours(23, 59, 59, 999);

        let routine = await DailyRoutine.findOne({
            user: req.user._id,
            date: { $gte: startOfDay, $lte: endOfDay }
        });

        // Nếu chưa có routine ngày này, tạo mới và copy các activity isDefault từ ngày gần nhất
        if (!routine) {
            const lastRoutine = await DailyRoutine.findOne({ user: req.user._id })
                .sort({ date: -1 });

            const defaultActivities = lastRoutine
                ? lastRoutine.routines
                    .filter(r => r.isDefault)
                    .map(r => ({
                        time: r.time,
                        activity: r.activity,
                        duration: r.duration,
                        category: r.category,
                        icon: r.icon,
                        isDefault: true,
                        completed: false  // reset completed cho ngày mới
                    }))
                : [];

            routine = await DailyRoutine.create({
                user: req.user._id,
                date: startOfDay,
                routines: defaultActivities,
                mood: {},
                habits: lastRoutine ? lastRoutine.habits.map(h => ({
                    title: h.title,
                    icon: h.icon,
                    streak: h.streak,
                    completed: false  // reset completed
                })) : []
            });
        }

        res.json({ success: true, data: routine });
    } catch (error) {
        console.error('Get daily routine error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching daily routine',
            error: error.message
        });
    }
};

// @desc    Create daily routine
// @route   POST /api/routine
// @access  Private
exports.createDailyRoutine = async (req, res) => {
    try {
        const routineData = {
            ...req.body,
            user: req.user._id
        };

        const routine = await DailyRoutine.create(routineData);

        // Log activity
        await Activity.create({
            user: req.user._id,
            type: 'routine',
            action: 'created',
            title: 'Tạo lịch trình mới',
            description: new Date(routine.date).toLocaleDateString('vi-VN')
        });

        res.status(201).json({
            success: true,
            message: 'Daily routine created successfully',
            data: routine
        });
    } catch (error) {
        console.error('Create daily routine error:', error);
        res.status(500).json({
            success: false,
            message: 'Error creating daily routine',
            error: error.message
        });
    }
};

// @desc    Update daily routine
// @route   PUT /api/routine/:id
// @access  Private
exports.updateDailyRoutine = async (req, res) => {
    try {
        let routine = await DailyRoutine.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!routine) {
            return res.status(404).json({
                success: false,
                message: 'Daily routine not found'
            });
        }

        // Update allowed fields
        const allowedUpdates = ['routines', 'mood', 'notes'];
        allowedUpdates.forEach(field => {
            if (req.body[field] !== undefined) {
                routine[field] = req.body[field];
            }
        });

        routine.markModified('routines');
        routine.markModified('mood');
        await routine.save();

        res.json({
            success: true,
            message: 'Daily routine updated successfully',
            data: routine
        });
    } catch (error) {
        console.error('Update daily routine error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating daily routine',
            error: error.message
        });
    }
};

// @desc    Delete daily routine
// @route   DELETE /api/routine/:id
// @access  Private
exports.deleteDailyRoutine = async (req, res) => {
    try {
        const routine = await DailyRoutine.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!routine) {
            return res.status(404).json({
                success: false,
                message: 'Daily routine not found'
            });
        }

        await routine.deleteOne();

        res.json({
            success: true,
            message: 'Daily routine deleted successfully'
        });
    } catch (error) {
        console.error('Delete daily routine error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting daily routine',
            error: error.message
        });
    }
};

// @desc    Add routine activity
// @route   POST /api/routine/:id/activity
// @access  Private
exports.addRoutineActivity = async (req, res) => {
    try {
        const routine = await DailyRoutine.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!routine) {
            return res.status(404).json({
                success: false,
                message: 'Daily routine not found'
            });
        }

        const { time, activity, duration, category, icon } = req.body;
        
        if (!time || !activity) {
            return res.status(400).json({
                success: false,
                message: 'Time and activity are required'
            });
        }

        const newActivity = {
            time: time,
            activity: activity.trim(),
            duration: duration || 30,
            category: category || 'other',
            icon: icon || 'fa-circle',
            completed: false,
            notes: req.body.notes || '',
            isDefault: req.body.isDefault || false
        };

        routine.routines.push(newActivity);
        routine.markModified('routines');
        await routine.save();

        res.status(201).json({
            success: true,
            message: 'Routine activity added successfully',
            data: routine
        });
    } catch (error) {
        console.error('Add routine activity error:', error);
        res.status(500).json({
            success: false,
            message: 'Error adding routine activity',
            error: error.message
        });
    }
};

// @desc    Update routine activity
// @route   PUT /api/routine/:id/activity/:activityId
// @access  Private
exports.updateRoutineActivity = async (req, res) => {
    try {
        const routine = await DailyRoutine.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!routine) {
            return res.status(404).json({
                success: false,
                message: 'Daily routine not found'
            });
        }

        const activityToUpdate = routine.routines.id(req.params.activityId);
        
        if (!activityToUpdate) {
            return res.status(404).json({
                success: false,
                message: 'Routine activity not found'
            });
        }

        const allowedFields = ['time', 'activity', 'duration', 'category', 'completed', 'notes', 'icon', 'isDefault'];
        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                activityToUpdate[field] = req.body[field];
            }
        });

        if (req.body.completed && !activityToUpdate.completedAt) {
            activityToUpdate.completedAt = new Date();
        } else if (req.body.completed === false) {
            activityToUpdate.completedAt = null;
        }

        routine.markModified('routines');
        await routine.save();

        res.json({
            success: true,
            message: 'Routine activity updated successfully',
            data: routine
        });
    } catch (error) {
        console.error('Update routine activity error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating routine activity',
            error: error.message
        });
    }
};

// @desc    Delete routine activity
// @route   DELETE /api/routine/:id/activity/:activityId
// @access  Private
exports.deleteRoutineActivity = async (req, res) => {
    try {
        const routine = await DailyRoutine.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!routine) {
            return res.status(404).json({
                success: false,
                message: 'Daily routine not found'
            });
        }

        routine.routines.pull(req.params.activityId);
        routine.markModified('routines');
        await routine.save();

        res.json({
            success: true,
            message: 'Routine activity deleted successfully',
            data: routine
        });
    } catch (error) {
        console.error('Delete routine activity error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting routine activity',
            error: error.message
        });
    }
};

// @desc    Toggle routine activity completion
// @route   PATCH /api/routine/:id/activity/:activityId/toggle
// @access  Private
exports.toggleRoutineActivity = async (req, res) => {
    try {
        const routine = await DailyRoutine.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!routine) {
            return res.status(404).json({
                success: false,
                message: 'Daily routine not found'
            });
        }

        const activity = routine.routines.id(req.params.activityId);
        
        if (!activity) {
            return res.status(404).json({
                success: false,
                message: 'Routine activity not found'
            });
        }

        activity.completed = !activity.completed;
        
        if (activity.completed) {
            activity.completedAt = new Date();
        } else {
            activity.completedAt = null;
        }

        routine.markModified('routines');
        await routine.save();

        res.json({
            success: true,
            message: activity.completed ? 'Activity marked as completed' : 'Activity marked as incomplete',
            data: routine
        });
    } catch (error) {
        console.error('Toggle routine activity error:', error);
        res.status(500).json({
            success: false,
            message: 'Error toggling routine activity',
            error: error.message
        });
    }
};

// @desc    Update mood
// @route   PUT /api/routine/:id/mood
// @access  Private
exports.updateMood = async (req, res) => {
    try {
        const routine = await DailyRoutine.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!routine) {
            return res.status(404).json({
                success: false,
                message: 'Daily routine not found'
            });
        }

        const { type, value } = req.body;

        if (!type || !['morning', 'evening'].includes(type)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid mood type. Must be morning or evening'
            });
        }

        if (!value || !['great', 'good', 'neutral', 'bad', 'terrible'].includes(value)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid mood value'
            });
        }

        routine.mood[type] = value;
        routine.markModified('mood');
        await routine.save();

        res.json({
            success: true,
            message: 'Mood updated successfully',
            data: routine
        });
    } catch (error) {
        console.error('Update mood error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating mood',
            error: error.message
        });
    }
};

// @desc    Get routine statistics
// @route   GET /api/routine/stats
// @access  Private
exports.getRoutineStats = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        
        const query = { user: req.user._id };
        
        if (startDate && endDate) {
            query.date = {
                $gte: new Date(startDate),
                $lte: new Date(endDate)
            };
        }

        const routines = await DailyRoutine.find(query);

        let totalActivities = 0;
        let completedActivities = 0;
        let categoryStats = {};
        let moodStats = {
            morning: { great: 0, good: 0, neutral: 0, bad: 0, terrible: 0 },
            evening: { great: 0, good: 0, neutral: 0, bad: 0, terrible: 0 }
        };

        routines.forEach(routine => {
            totalActivities += routine.routines.length;
            completedActivities += routine.routines.filter(r => r.completed).length;

            routine.routines.forEach(r => {
                if (!categoryStats[r.category]) {
                    categoryStats[r.category] = { total: 0, completed: 0 };
                }
                categoryStats[r.category].total++;
                if (r.completed) {
                    categoryStats[r.category].completed++;
                }
            });

            if (routine.mood.morning) {
                moodStats.morning[routine.mood.morning]++;
            }
            if (routine.mood.evening) {
                moodStats.evening[routine.mood.evening]++;
            }
        });

        const stats = {
            totalRoutines: routines.length,
            totalActivities,
            completedActivities,
            completionRate: totalActivities > 0 ? 
                Math.round((completedActivities / totalActivities) * 100) : 0,
            avgCompletionRate: totalActivities > 0 ? 
                Math.round((completedActivities / totalActivities) * 100) : 0,
            categoryStats,
            moodStats
        };

        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('Get routine stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching routine statistics',
            error: error.message
        });
    }
};

// @desc    Update habits for a routine
// @route   PUT /api/routine/:id/habits
// @access  Private
exports.updateHabits = async (req, res) => {
    try {
        const routine = await DailyRoutine.findOne({
            _id: req.params.id,
            user: req.user._id
        });
        if (!routine) return res.status(404).json({ success: false, message: 'Routine not found' });

        routine.habits = req.body.habits;
        routine.markModified('habits');
        await routine.save();

        res.json({ success: true, data: routine });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error updating habits', error: error.message });
    }
};

// @desc    Toggle habit completion
// @route   PATCH /api/routine/:id/habit/:habitId/toggle
// @access  Private
exports.toggleHabit = async (req, res) => {
    try {
        const routine = await DailyRoutine.findOne({ _id: req.params.id, user: req.user._id });
        if (!routine) return res.status(404).json({ success: false, message: 'Routine not found' });

        const habit = routine.habits.id(req.params.habitId);
        if (!habit) return res.status(404).json({ success: false, message: 'Habit not found' });

        habit.completed = !habit.completed;
        if (habit.completed) {
            habit.completedAt = new Date();
            habit.streak = (habit.streak || 0) + 1;
        } else {
            habit.completedAt = null;
            habit.streak = Math.max(0, (habit.streak || 1) - 1);
        }

        routine.markModified('habits');
        await routine.save();
        res.json({ success: true, data: routine });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Error toggling habit', error: error.message });
    }
};

module.exports = exports;