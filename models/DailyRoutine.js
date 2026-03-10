const mongoose = require('mongoose');

const dailyRoutineSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    date: {
        type: Date,
        required: true
    },
    routines: [{
        time: {
            type: String,
            required: true,
            match: /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/ // HH:MM format
        },
        activity: {
            type: String,
            required: true,
            trim: true
        },
        duration: {
            type: Number, // in minutes
            default: 30
        },
        category: {
            type: String,
            enum: ['sleep', 'study', 'exercise', 'meal', 'work', 'leisure', 'social', 'other'],
            default: 'other'
        },
        completed: {
            type: Boolean,
            default: false
        },
        completedAt: {
            type: Date
        },
        notes: {
            type: String,
            trim: true
        },
        icon: {
            type: String,
            default: 'fa-circle'
        },
        isDefault: {
            type: Boolean,
            default: false   // true = hoạt động mặc định, tự copy sang ngày mới
        }
    }],
    habits: [{
        title: { type: String, required: true, trim: true },
        icon: { type: String, default: '⭐' },
        streak: { type: Number, default: 0 },
        completed: { type: Boolean, default: false },
        completedAt: { type: Date }
    }],
    mood: {
        morning: {
            type: String,
            enum: ['excellent', 'good', 'neutral', 'bad', 'terrible']
        },
        afternoon: {
            type: String,
            enum: ['excellent', 'good', 'neutral', 'bad', 'terrible']
        },
        evening: {
            type: String,
            enum: ['excellent', 'good', 'neutral', 'bad', 'terrible']
        }
    },
    waterIntake: {
        type: Number, // in glasses
        default: 0,
        min: 0,
        max: 20
    },
    sleepHours: {
        type: Number,
        min: 0,
        max: 24
    },
    productivityScore: {
        type: Number,
        min: 1,
        max: 10
    },
    dailyNotes: {
        type: String,
        trim: true
    },
    highlights: [{
        type: String,
        trim: true
    }],
    challenges: [{
        type: String,
        trim: true
    }],
    gratitude: [{
        type: String,
        trim: true
    }],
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
dailyRoutineSchema.index({ user: 1, date: -1 });

// Virtual for completion percentage
dailyRoutineSchema.virtual('completionPercentage').get(function() {
    if (this.routines.length === 0) return 0;
    const completed = this.routines.filter(r => r.completed).length;
    return Math.round((completed / this.routines.length) * 100);
});

// Calculate total hours by category
dailyRoutineSchema.methods.getTimeByCategory = function() {
    const categoryTime = {};
    
    this.routines.forEach(routine => {
        if (!categoryTime[routine.category]) {
            categoryTime[routine.category] = 0;
        }
        categoryTime[routine.category] += routine.duration;
    });
    
    return categoryTime;
};

// Get overall mood score for the day
dailyRoutineSchema.methods.getOverallMood = function() {
    const moods = ['terrible', 'bad', 'neutral', 'good', 'excellent'];
    const moodScores = {
        'terrible': 1,
        'bad': 2,
        'neutral': 3,
        'good': 4,
        'excellent': 5
    };
    
    const values = [
        this.mood.morning,
        this.mood.afternoon,
        this.mood.evening
    ].filter(m => m);
    
    if (values.length === 0) return 'neutral';
    
    const avgScore = values.reduce((sum, mood) => sum + moodScores[mood], 0) / values.length;
    const roundedScore = Math.round(avgScore);
    
    return moods[roundedScore - 1] || 'neutral';
};

module.exports = mongoose.model('DailyRoutine', dailyRoutineSchema);