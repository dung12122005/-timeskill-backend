const mongoose = require('mongoose');

const studyRoomSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    description: {
        type: String,
        trim: true,
        maxlength: 300
    },
    host: {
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
        status: {
            type: String,
            enum: ['active', 'break', 'afk'],
            default: 'active'
        },
        currentTask: {
            type: String,
            trim: true
        },
        focusTime: {
            type: Number,
            default: 0 // in minutes
        },
        lastActivity: {
            type: Date,
            default: Date.now
        }
    }],
    settings: {
        mode: {
            type: String,
            enum: ['pomodoro', 'deep_work', 'flexible'],
            default: 'pomodoro'
        },
        pomodoroLength: {
            type: Number,
            default: 25 // minutes
        },
        breakLength: {
            type: Number,
            default: 5 // minutes
        },
        allowChat: {
            type: Boolean,
            default: true
        },
        musicEnabled: {
            type: Boolean,
            default: false
        },
        musicType: {
            type: String,
            enum: ['lofi', 'classical', 'nature', 'none'],
            default: 'none'
        }
    },
    timer: {
        currentPhase: {
            type: String,
            enum: ['focus', 'break', 'paused'],
            default: 'paused'
        },
        timeRemaining: {
            type: Number,
            default: 0 // in seconds
        },
        startedAt: {
            type: Date
        },
        sessionNumber: {
            type: Number,
            default: 0
        }
    },
    maxParticipants: {
        type: Number,
        default: 10,
        min: 2,
        max: 50
    },
    isPublic: {
        type: Boolean,
        default: true
    },
    tags: [{
        type: String,
        trim: true
    }],
    chat: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        username: {
            type: String
        },
        message: {
            type: String,
            required: true,
            maxlength: 500
        },
        type: {
            type: String,
            enum: ['message', 'system', 'reaction'],
            default: 'message'
        },
        timestamp: {
            type: Date,
            default: Date.now
        }
    }],
    motivationBoard: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        type: {
            type: String,
            enum: ['kudos', 'celebration', 'encouragement'],
            required: true
        },
        message: {
            type: String,
            maxlength: 200
        },
        targetUser: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        timestamp: {
            type: Date,
            default: Date.now
        }
    }],
    status: {
        type: String,
        enum: ['active', 'paused', 'ended'],
        default: 'active'
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    endedAt: {
        type: Date
    }
}, {
    timestamps: true
});

// Indexes
studyRoomSchema.index({ host: 1, status: 1 });
studyRoomSchema.index({ 'participants.user': 1 });
studyRoomSchema.index({ isPublic: 1, status: 1 });
studyRoomSchema.index({ tags: 1 });

// Get active participants count
studyRoomSchema.virtual('activeParticipantsCount').get(function() {
    return this.participants.filter(p => p.status === 'active').length;
});

// Check if room is full
studyRoomSchema.methods.isFull = function() {
    return this.participants.length >= this.maxParticipants;
};

// Add participant
studyRoomSchema.methods.addParticipant = function(userId, currentTask = '') {
    if (this.isFull()) {
        throw new Error('Room is full');
    }
    
    const exists = this.participants.some(p => p.user.toString() === userId.toString());
    if (exists) {
        throw new Error('User already in room');
    }
    
    this.participants.push({
        user: userId,
        currentTask,
        status: 'active'
    });
};

// Remove participant
studyRoomSchema.methods.removeParticipant = function(userId) {
    this.participants = this.participants.filter(
        p => p.user.toString() !== userId.toString()
    );
    
    // End room if no participants left
    if (this.participants.length === 0) {
        this.status = 'ended';
        this.endedAt = new Date();
    }
};

// Update participant status
studyRoomSchema.methods.updateParticipantStatus = function(userId, status, currentTask) {
    const participant = this.participants.find(
        p => p.user.toString() === userId.toString()
    );
    
    if (participant) {
        participant.status = status;
        if (currentTask !== undefined) {
            participant.currentTask = currentTask;
        }
        participant.lastActivity = new Date();
    }
};

// Start timer
studyRoomSchema.methods.startTimer = function() {
    this.timer.currentPhase = 'focus';
    this.timer.timeRemaining = this.settings.pomodoroLength * 60;
    this.timer.startedAt = new Date();
    this.timer.sessionNumber += 1;
};

// Send system message
studyRoomSchema.methods.sendSystemMessage = function(message) {
    this.chat.push({
        message,
        type: 'system',
        timestamp: new Date()
    });
};

module.exports = mongoose.model('StudyRoom', studyRoomSchema);