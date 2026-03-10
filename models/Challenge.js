const mongoose = require('mongoose');

const challengeSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    description: {
        type: String,
        trim: true,
        maxlength: 500
    },
    type: {
        type: String,
        enum: ['task_completion', 'streak', 'gpa', 'pomodoro', 'habit'],
        required: true
    },
    creator: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    participants: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        joinedAt: {
            type: Date,
            default: Date.now
        },
        progress: {
            type: Number,
            default: 0
        },
        score: {
            type: Number,
            default: 0
        },
        status: {
            type: String,
            enum: ['active', 'completed', 'abandoned'],
            default: 'active'
        }
    }],
    startDate: {
        type: Date,
        required: true
    },
    endDate: {
        type: Date,
        required: true
    },
    goal: {
        target: {
            type: Number,
            required: true
        },
        unit: {
            type: String,
            enum: ['tasks', 'days', 'hours', 'points', 'percentage'],
            default: 'tasks'
        }
    },
    rewards: {
        gems: {
            type: Number,
            default: 0
        },
        xp: {
            type: Number,
            default: 0
        },
        badge: {
            type: String,
            trim: true
        }
    },
    status: {
        type: String,
        enum: ['upcoming', 'active', 'completed', 'cancelled'],
        default: 'upcoming'
    },
    maxParticipants: {
        type: Number,
        default: 10,
        min: 2,
        max: 50
    },
    isPublic: {
        type: Boolean,
        default: false
    },
    chat: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        message: {
            type: String,
            required: true,
            maxlength: 500
        },
        timestamp: {
            type: Date,
            default: Date.now
        }
    }],
    leaderboard: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        score: {
            type: Number,
            default: 0
        },
        rank: {
            type: Number
        }
    }]
}, {
    timestamps: true
});

// Indexes
challengeSchema.index({ creator: 1, status: 1 });
challengeSchema.index({ 'participants.user': 1 });
challengeSchema.index({ status: 1, endDate: 1 });
challengeSchema.index({ isPublic: 1, status: 1 });

// Update leaderboard
challengeSchema.methods.updateLeaderboard = function() {
    const sortedParticipants = [...this.participants]
        .filter(p => p.status === 'active')
        .sort((a, b) => b.score - a.score);
    
    this.leaderboard = sortedParticipants.map((p, index) => ({
        user: p.user,
        score: p.score,
        rank: index + 1
    }));
};

// Check if challenge is completed
challengeSchema.methods.checkCompletion = function() {
    const now = new Date();
    if (now > this.endDate && this.status === 'active') {
        this.status = 'completed';
        this.updateLeaderboard();
    }
};

// Auto-update status based on dates
challengeSchema.pre('save', function(next) {
    const now = new Date();
    
    if (this.status === 'upcoming' && now >= this.startDate) {
        this.status = 'active';
    }
    
    if (this.status === 'active' && now > this.endDate) {
        this.status = 'completed';
    }
    
    next();
});

module.exports = mongoose.model('Challenge', challengeSchema);