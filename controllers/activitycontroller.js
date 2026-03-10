const Activity = require('../models/Activity');

// @desc    Get user activities
// @route   GET /api/activity
// @access  Private
exports.getActivities = async (req, res) => {
    try {
        const { type, limit = 20 } = req.query;
        const query = { user: req.user._id };

        if (type) {
            query.type = type;
        }

        const activities = await Activity.find(query)
            .sort({ timestamp: -1 })
            .limit(parseInt(limit));

        res.json({
            success: true,
            count: activities.length,
            data: activities
        });
    } catch (error) {
        console.error('Get activities error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching activities',
            error: error.message
        });
    }
};

// @desc    Get activities by date range
// @route   GET /api/activity/range
// @access  Private
exports.getActivitiesByDateRange = async (req, res) => {
    try {
        const { startDate, endDate, type } = req.query;
        const query = { user: req.user._id };

        if (startDate && endDate) {
            query.timestamp = {
                $gte: new Date(startDate),
                $lte: new Date(endDate)
            };
        }

        if (type) {
            query.type = type;
        }

        const activities = await Activity.find(query)
            .sort({ timestamp: -1 });

        res.json({
            success: true,
            count: activities.length,
            data: activities
        });
    } catch (error) {
        console.error('Get activities by date range error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching activities',
            error: error.message
        });
    }
};

// @desc    Get activity statistics
// @route   GET /api/activity/stats
// @access  Private
exports.getActivityStats = async (req, res) => {
    try {
        const { days = 7 } = req.query;
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days));

        const activities = await Activity.find({
            user: req.user._id,
            timestamp: { $gte: startDate }
        });

        const stats = {
            total: activities.length,
            byType: {},
            byAction: {},
            recent: activities.slice(0, 5)
        };

        activities.forEach(activity => {
            // Count by type
            if (!stats.byType[activity.type]) {
                stats.byType[activity.type] = 0;
            }
            stats.byType[activity.type]++;

            // Count by action
            if (!stats.byAction[activity.action]) {
                stats.byAction[activity.action] = 0;
            }
            stats.byAction[activity.action]++;
        });

        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('Get activity stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching activity statistics',
            error: error.message
        });
    }
};

// @desc    Delete old activities
// @route   DELETE /api/activity/cleanup
// @access  Private
exports.cleanupOldActivities = async (req, res) => {
    try {
        const { days = 30 } = req.query;
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));

        const result = await Activity.deleteMany({
            user: req.user._id,
            timestamp: { $lt: cutoffDate }
        });

        res.json({
            success: true,
            message: `Deleted ${result.deletedCount} old activities`,
            deletedCount: result.deletedCount
        });
    } catch (error) {
        console.error('Cleanup activities error:', error);
        res.status(500).json({
            success: false,
            message: 'Error cleaning up activities',
            error: error.message
        });
    }
};