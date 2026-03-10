const mongoose = require('mongoose');

const todoSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    title: {
        type: String,
        required: [true, 'Please provide a task title'],
        trim: true,
        maxlength: [200, 'Title cannot exceed 200 characters']
    },
    description: {
        type: String,
        trim: true
    },
    priority: {
        type: String,
        enum: ['high', 'medium', 'low'],
        default: 'medium'
    },
    status: {
        type: String,
        enum: ['scheduled', 'in-progress', 'completed', 'overdue'],
        default: 'scheduled'
    },
    category: {
        type: String,
        enum: ['study', 'work', 'personal', 'health', 'shopping', 'other'],
        default: 'other'
    },
    dueDate: {
        type: Date
    },
    dueTime: {
        type: String,
        match: /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/ // HH:MM format
    },
    estimatedTime: {
        type: Number, // in minutes
        default: 30
    },
    tags: [{
        type: String,
        trim: true
    }],
    subtasks: [{
        title: {
            type: String,
            required: true,
            trim: true
        },
        completed: {
            type: Boolean,
            default: false
        },
        completedAt: {
            type: Date
        }
    }],
    completed: {
        type: Boolean,
        default: false
    },
    completedAt: {
        type: Date
    },
    reminders: [{
        date: {
            type: Date,
            required: true
        },
        sent: {
            type: Boolean,
            default: false
        }
    }],
    notes: {
        type: String,
        trim: true
    },
    attachments: [{
        filename: {
            type: String,
            required: true
        },
        url: {
            type: String,
            required: true
        },
        uploadedAt: {
            type: Date,
            default: Date.now
        }
    }],
    recurrence: {
        enabled: {
            type: Boolean,
            default: false
        },
        frequency: {
            type: String,
            enum: ['daily', 'weekly', 'monthly'],
            default: 'daily'
        },
        endDate: {
            type: Date
        }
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

// Indexes
todoSchema.index({ user: 1, status: 1 });
todoSchema.index({ user: 1, dueDate: 1 });
todoSchema.index({ user: 1, priority: 1 });

// Virtual for subtask completion percentage
todoSchema.virtual('subtaskProgress').get(function() {
    if (this.subtasks.length === 0) return 100;
    const completed = this.subtasks.filter(st => st.completed).length;
    return Math.round((completed / this.subtasks.length) * 100);
});

// Check if task is overdue
todoSchema.virtual('isOverdue').get(function() {
    if (!this.dueDate || this.completed) return false;
    return new Date() > this.dueDate;
});

// Auto-update status to overdue
todoSchema.pre('save', function(next) {
    if (this.dueDate && !this.completed && new Date() > this.dueDate) {
        this.status = 'overdue';
    }
    next();
});

// Update completedAt when marking as completed
todoSchema.pre('save', function(next) {
    if (this.isModified('completed') && this.completed) {
        this.completedAt = new Date();
        this.status = 'completed';
    }
    next();
});

module.exports = mongoose.model('Todo', todoSchema);
