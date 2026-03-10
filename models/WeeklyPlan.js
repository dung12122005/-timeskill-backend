const mongoose = require('mongoose');

const weeklyPlanSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    weekStartDate: {
        type: Date,
        required: true
    },
    weekEndDate: {
        type: Date,
        required: true
    },
    weekNumber: {
        type: Number,
        required: true
    },
    year: {
        type: Number,
        required: true
    },
    tasks: [{
        name: {
            type: String,
            required: true,
            trim: true
        },
        description: {
            type: String,
            trim: true
        },
        priority: {
            type: String,
            enum: ['urgent', 'normal', 'low'],
            default: 'normal'
        },
        dueDate: {
            type: Date
        },
        estimatedTime: {
            type: Number, // in hours
            default: 1
        },
        completed: {
            type: Boolean,
            default: false
        },
        completedAt: {
            type: Date
        },
        category: {
            type: String,
            enum: ['study', 'work', 'personal', 'health', 'other'],
            default: 'other'
        },
        dayIndex: {
            type: Number,  // 0=T2, 1=T3, ..., 6=CN
            min: 0,
            max: 6
        },
        scheduledTime: {
            type: String   // "08:00", "14:30", ...
        }
    }],
    dailyCheckins: [{
        date: {
            type: Date,
            required: true
        },
        status: {
            type: String,
            enum: ['complete', 'pending', 'incomplete'],
            default: 'pending'
        },
        notes: {
            type: String,
            trim: true
        },
        mood: {
            type: String,
            enum: ['excellent', 'good', 'neutral', 'bad', 'terrible'],
            default: 'neutral'
        }
    }],
    selfReview: {
        goalClarity: {
            type: Number,
            min: 1,
            max: 5,
            default: 3
        },
        prioritization: {
            type: Number,
            min: 1,
            max: 5,
            default: 3
        },
        deadlineMet: {
            type: Number,
            min: 1,
            max: 5,
            default: 3
        },
        selfAssessment: {
            type: Number,
            min: 1,
            max: 5,
            default: 3
        },
        notes: {
            type: String,
            trim: true
        }
    },
    mentorFeedback: {
        goalClarity: {
            type: Number,
            min: 1,
            max: 5
        },
        prioritization: {
            type: Number,
            min: 1,
            max: 5
        },
        deadlineMet: {
            type: Number,
            min: 1,
            max: 5
        },
        selfAssessment: {
            type: Number,
            min: 1,
            max: 5
        },
        feedback: {
            type: String,
            trim: true
        },
        totalScore: {
            type: Number,
            min: 1,
            max: 5
        },
        reviewedAt: {
            type: Date
        }
    },
    status: {
        type: String,
        enum: ['active', 'completed', 'archived'],
        default: 'active'
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Index for efficient queries
weeklyPlanSchema.index({ user: 1, weekStartDate: 1 });
weeklyPlanSchema.index({ user: 1, status: 1 });

// Virtual for progress percentage
weeklyPlanSchema.virtual('progressPercentage').get(function() {
    if (this.tasks.length === 0) return 0;
    const completed = this.tasks.filter(task => task.completed).length;
    return Math.round((completed / this.tasks.length) * 100);
});

// Calculate total score for self review
weeklyPlanSchema.methods.calculateSelfScore = function() {
    const { goalClarity, prioritization, deadlineMet, selfAssessment } = this.selfReview;
    return ((goalClarity + prioritization + deadlineMet + selfAssessment) / 4).toFixed(1);
};

// Validate weekEndDate must be after weekStartDate
weeklyPlanSchema.pre('save', function(next) {
    if (this.weekEndDate <= this.weekStartDate) {
        return next(new Error('Ngày kết thúc phải sau ngày bắt đầu'));
    }
    next();
});

module.exports = mongoose.model('WeeklyPlan', weeklyPlanSchema);