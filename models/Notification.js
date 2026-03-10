const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
        type: String,
        // ✅ FIX: Thêm 'friend_accepted', 'system', 'deadline_reminder',
        //         'routine_reminder', 'morning_summary' - bị thiếu gây ValidationError
        enum: [
            'friend_request', 'friend_accepted',
            'challenge_invite', 'challenge_started', 'challenge_completed',
            'achievement_unlocked', 'level_up', 'streak_warning',
            'room_invite', 'mention', 'task_reminder', 'deadline_approaching',
            'kudos_received',
            'system',
            'deadline_reminder',
            'routine_reminder',
            'morning_summary'
        ],
        required: true
    },
    title:     { type: String, required: true, trim: true, maxlength: 200 },
    message:   { type: String, required: true, trim: true, maxlength: 1000 },
    data:      { type: mongoose.Schema.Types.Mixed, default: {} },
    sender:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    isRead:    { type: Boolean, default: false },
    readAt:    { type: Date },
    actionUrl: { type: String, trim: true },
    icon:      { type: String, default: '🔔' },
    priority:  { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
    expiresAt: { type: Date }
}, { timestamps: true });

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ user: 1, type: 1 });
notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
// Auto-delete sau 30 ngày
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2592000 });

notificationSchema.methods.markAsRead = function () {
    if (!this.isRead) { this.isRead = true; this.readAt = new Date(); }
    return this;
};

module.exports = mongoose.model('Notification', notificationSchema);