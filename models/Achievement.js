const mongoose = require('mongoose');

const achievementSchema = new mongoose.Schema({
    code: {
        type: String,
        required: true,
        unique: true,
        uppercase: true
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        enum: ['streak', 'productivity', 'academic', 'social', 'special'],
        required: true
    },
    icon: {
        type: String,
        required: true
    },
    rarity: {
        type: String,
        enum: ['common', 'rare', 'epic', 'legendary'],
        default: 'common'
    },
    criteria: {
        type: {
            type: String,
            enum: [
                'streak_days', 'tasks_completed', 'perfect_week',
                'gpa_threshold', 'study_hours', 'early_bird', 'night_owl',
                'challenges_won', 'friends_count', 'help_count',
                'level_reached', 'custom'
            ],
            required: true
        },
        value: {
            type: Number,
            required: true
        }
    },
    rewards: {
        xp: {
            type: Number,
            default: 0
        },
        gems: {
            type: Number,
            default: 0
        }
    },
    isActive: {
        type: Boolean,
        default: true
    },
    order: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true
});

// User Achievement tracking
const userAchievementSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    achievement: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Achievement',
        required: true
    },
    unlockedAt: {
        type: Date,
        default: Date.now
    },
    progress: {
        current: {
            type: Number,
            default: 0
        },
        target: {
            type: Number,
            required: true
        }
    },
    isCompleted: {
        type: Boolean,
        default: false
    },
    notified: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});

// Indexes
achievementSchema.index({ category: 1, rarity: 1 });
achievementSchema.index({ code: 1 }, { unique: true });

userAchievementSchema.index({ user: 1, achievement: 1 }, { unique: true });
userAchievementSchema.index({ user: 1, isCompleted: 1 });

// Virtual for percentage complete
userAchievementSchema.virtual('percentage').get(function() {
    if (this.progress.target === 0) return 0;
    return Math.min(100, Math.round((this.progress.current / this.progress.target) * 100));
});

// Check if achievement is unlocked
userAchievementSchema.methods.checkUnlock = function() {
    if (!this.isCompleted && this.progress.current >= this.progress.target) {
        this.isCompleted = true;
        this.unlockedAt = new Date();
        return true;
    }
    return false;
};

const Achievement = mongoose.model('Achievement', achievementSchema);
const UserAchievement = mongoose.model('UserAchievement', userAchievementSchema);

module.exports = { Achievement, UserAchievement };