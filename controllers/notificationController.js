const Notification = require('../models/Notification');
const User = require('../models/User');

// @desc    Get user notifications
// @route   GET /api/notifications
// @access  Private
exports.getNotifications = async (req, res) => {
    try {
        const { limit = 20, skip = 0, isRead, type } = req.query;
        
        const query = { user: req.user._id };
        if (isRead !== undefined) query.isRead = isRead === 'true';
        if (type) query.type = type;
        
        const notifications = await Notification.find(query)
            .populate('sender', 'username fullName avatar')
            .sort({ createdAt: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(skip));
        
        const total = await Notification.countDocuments(query);
        const unreadCount = await Notification.countDocuments({
            user: req.user._id,
            isRead: false
        });
        
        res.json({
            success: true,
            count: notifications.length,
            total,
            unreadCount,
            data: notifications
        });
    } catch (error) {
        console.error('Get notifications error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching notifications',
            error: error.message
        });
    }
};

// @desc    Get single notification
// @route   GET /api/notifications/:id
// @access  Private
exports.getNotification = async (req, res) => {
    try {
        const notification = await Notification.findOne({
            _id: req.params.id,
            user: req.user._id
        }).populate('sender', 'username fullName avatar');
        
        if (!notification) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }
        
        res.json({
            success: true,
            data: notification
        });
    } catch (error) {
        console.error('Get notification error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching notification',
            error: error.message
        });
    }
};

// @desc    Create notification (for testing or system use)
// @route   POST /api/notifications
// @access  Private
exports.createNotification = async (req, res) => {
    try {
        const notificationData = {
            ...req.body,
            user: req.body.user || req.user._id
        };
        
        const notification = await Notification.create(notificationData);
        
        res.status(201).json({
            success: true,
            message: 'Notification created successfully',
            data: notification
        });
    } catch (error) {
        console.error('Create notification error:', error);
        res.status(500).json({
            success: false,
            message: 'Error creating notification',
            error: error.message
        });
    }
};

// @desc    Mark notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
exports.markAsRead = async (req, res) => {
    try {
        const notification = await Notification.findOne({
            _id: req.params.id,
            user: req.user._id
        });
        
        if (!notification) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }
        
        notification.markAsRead();
        await notification.save();
        
        res.json({
            success: true,
            message: 'Notification marked as read',
            data: notification
        });
    } catch (error) {
        console.error('Mark as read error:', error);
        res.status(500).json({
            success: false,
            message: 'Error marking notification as read',
            error: error.message
        });
    }
};

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private
exports.markAllAsRead = async (req, res) => {
    try {
        const result = await Notification.updateMany(
            {
                user: req.user._id,
                isRead: false
            },
            {
                $set: {
                    isRead: true,
                    readAt: new Date()
                }
            }
        );
        
        res.json({
            success: true,
            message: `Marked ${result.modifiedCount} notifications as read`,
            modifiedCount: result.modifiedCount
        });
    } catch (error) {
        console.error('Mark all as read error:', error);
        res.status(500).json({
            success: false,
            message: 'Error marking all notifications as read',
            error: error.message
        });
    }
};

// @desc    Delete notification
// @route   DELETE /api/notifications/:id
// @access  Private
exports.deleteNotification = async (req, res) => {
    try {
        const notification = await Notification.findOne({
            _id: req.params.id,
            user: req.user._id
        });
        
        if (!notification) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }
        
        await notification.deleteOne();
        
        res.json({
            success: true,
            message: 'Notification deleted successfully'
        });
    } catch (error) {
        console.error('Delete notification error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting notification',
            error: error.message
        });
    }
};

// @desc    Delete all notifications
// @route   DELETE /api/notifications
// @access  Private
exports.deleteAllNotifications = async (req, res) => {
    try {
        const result = await Notification.deleteMany({
            user: req.user._id
        });
        
        res.json({
            success: true,
            message: `Deleted ${result.deletedCount} notifications`,
            deletedCount: result.deletedCount
        });
    } catch (error) {
        console.error('Delete all notifications error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting notifications',
            error: error.message
        });
    }
};

// @desc    Get notification count
// @route   GET /api/notifications/count
// @access  Private
exports.getNotificationCount = async (req, res) => {
    try {
        const total = await Notification.countDocuments({
            user: req.user._id
        });
        
        const unread = await Notification.countDocuments({
            user: req.user._id,
            isRead: false
        });
        
        res.json({
            success: true,
            data: {
                total,
                unread,
                read: total - unread
            }
        });
    } catch (error) {
        console.error('Get notification count error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching notification count',
            error: error.message
        });
    }
};

// @desc    Get notification settings
// @route   GET /api/notifications/settings
// @access  Private
exports.getNotificationSettings = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('preferences.notifications');
        
        res.json({
            success: true,
            data: user.preferences.notifications
        });
    } catch (error) {
        console.error('Get notification settings error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching notification settings',
            error: error.message
        });
    }
};

// @desc    Update notification settings
// @route   PUT /api/notifications/settings
// @access  Private
exports.updateNotificationSettings = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        
        user.preferences.notifications = {
            ...user.preferences.notifications,
            ...req.body
        };
        
        await user.save();
        
        res.json({
            success: true,
            message: 'Notification settings updated',
            data: user.preferences.notifications
        });
    } catch (error) {
        console.error('Update notification settings error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating notification settings',
            error: error.message
        });
    }
};

module.exports = exports;