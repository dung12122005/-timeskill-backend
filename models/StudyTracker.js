const mongoose = require('mongoose');

const studyTrackerSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    subjects: [{
        name: {
            type: String,
            required: true,
            trim: true
        },
        code: {
            type: String,
            trim: true
        },
        credits: {
            type: Number,
            default: 3
        },
        instructor: {
            type: String,
            trim: true
        },
        color: {
            type: String,
            default: '#667eea'
        },
        semester: {
            type: String,
            trim: true
        },
        grades: [{
            type: {
                type: String,
                enum: ['assignment', 'midterm', 'final', 'quiz', 'project', 'participation'],
                required: true
            },
            name: {
                type: String,
                required: true
            },
            score: {
                type: Number,
                required: true,
                min: 0,
                max: 100
            },
            weight: {
                type: Number,
                default: 1,
                min: 0,
                max: 100
            },
            date: {
                type: Date,
                default: Date.now
            }
        }],
        finalGrade: {
            type: Number,
            min: 0,
            max: 4.0
        },
        status: {
            type: String,
            enum: ['active', 'completed', 'dropped'],
            default: 'active'
        }
    }],
    assignments: [{
        subject: {
            type: String,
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
        dueDate: {
            type: Date,
            required: true
        },
        priority: {
            type: String,
            enum: ['high', 'medium', 'low'],
            default: 'medium'
        },
        status: {
            type: String,
            enum: ['todo', 'in-progress', 'completed', 'overdue'],
            default: 'todo'
        },
        completedAt: {
            type: Date
        },
        grade: {
            type: Number,
            min: 0,
            max: 100
        },
        weight: {
            type: Number,
            min: 0,
            max: 100,
            default: 10,
            required: true
        },
        notes: {
            type: String,
            trim: true
        }
    }],
    semester: {
        name: {
            type: String,
            required: true,
            trim: true
        },
        startDate: {
            type: Date,
            required: true
        },
        endDate: {
            type: Date,
            required: true
        },
        isCurrent: {
            type: Boolean,
            default: true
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

// Index for efficient queries
studyTrackerSchema.index({ user: 1, 'semester.isCurrent': 1 });

// Calculate GPA for active subjects
studyTrackerSchema.methods.calculateGPA = function() {
    const activeSubjects = this.subjects.filter(s => s.status === 'active' && s.finalGrade);
    if (activeSubjects.length === 0) return 0;
    
    let totalPoints = 0;
    let totalCredits = 0;
    
    activeSubjects.forEach(subject => {
        totalPoints += subject.finalGrade * subject.credits;
        totalCredits += subject.credits;
    });
    
    return totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : 0;
};

// Calculate subject average grade
studyTrackerSchema.methods.calculateSubjectAverage = function(subjectId) {
    const subject = this.subjects.id(subjectId);
    if (!subject || subject.grades.length === 0) return 0;
    
    let totalWeightedScore = 0;
    let totalWeight = 0;
    
    subject.grades.forEach(grade => {
        totalWeightedScore += grade.score * grade.weight;
        totalWeight += grade.weight;
    });
    
    return totalWeight > 0 ? (totalWeightedScore / totalWeight).toFixed(2) : 0;
};

module.exports = mongoose.model('StudyTracker', studyTrackerSchema);