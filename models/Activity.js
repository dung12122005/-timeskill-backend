const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    type: {
        type: String,
        enum: ['planner', 'tracker', 'routine', 'todolist', 'system'],
        required: true
    },
    action: {
        type: String,
        enum: [
            'created', 'updated', 'deleted', 'completed',
            'checked-in', 'reviewed', 'graded', 'submitted',
            'login', 'logout', 'register'
        ],
        required: true
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    metadata: {
        type: mongoose.Schema.Types.Mixed
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    }
}, {
    timestamps: true
});

// Index for efficient queries
activitySchema.index({ user: 1, timestamp: -1 });
activitySchema.index({ user: 1, type: 1, timestamp: -1 });

// Auto-delete old activities (older than 30 days)
activitySchema.index({ timestamp: 1 }, { expireAfterSeconds: 2592000 }); // 30 days

module.exports = mongoose.model('Activity', activitySchema);
