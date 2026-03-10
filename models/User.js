const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: [true, 'Username is required'],
        unique: true,
        trim: true,
        minlength: [3, 'Username must be at least 3 characters'],
        maxlength: [30, 'Username cannot exceed 30 characters']
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        trim: true,
        match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: [6, 'Password must be at least 6 characters'],
        select: false
    },
    fullName: {
        type: String,
        trim: true
    },
    avatar: {
        type: String,
        default: 'https://ui-avatars.com/api/?name=User&background=667eea&color=fff'
    },
    studentId: {
        type: String,
        trim: true
    },
    major: {
        type: String,
        trim: true
    },
    
    // ============ GAMIFICATION FIELDS ============
    level: {
        type: Number,
        default: 1,
        min: 1
    },
    xp: {
        type: Number,
        default: 0,
        min: 0
    },
    gems: {
        type: Number,
        default: 0,
        min: 0
    },
    
    // Streak tracking
    streak: {
        current: {
            type: Number,
            default: 0,
            min: 0
        },
        longest: {
            type: Number,
            default: 0,
            min: 0
        },
        lastCheckIn: {
            type: Date
        }
    },
    
    // Achievements
    achievements: [{
        achievement: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Achievement'
        },
        unlockedAt: {
            type: Date,
            default: Date.now
        },
        progress: {
            current: { type: Number, default: 0 },
            target: { type: Number, required: true }
        },
        isCompleted: {
            type: Boolean,
            default: false
        }
    }],
    
    // Badges display (max 5 featured badges)
    featuredBadges: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Achievement'
    }],
    
    // Statistics
    stats: {
        tasksCompleted: {
            type: Number,
            default: 0
        },
        totalFocusTime: {
            type: Number,
            default: 0 // in minutes
        },
        studyHours: {
            type: Number,
            default: 0
        },
        perfectDays: {
            type: Number,
            default: 0
        },
        challengesWon: {
            type: Number,
            default: 0
        },
        helpCount: {
            type: Number,
            default: 0
        }
    },
    
    // Social
    friendsCount: {
        type: Number,
        default: 0
    },
    
    // Online status
    isOnline: {
        type: Boolean,
        default: false
    },
    lastOnline: {
        type: Date,
        default: Date.now
    },
    
    // Bio / giới thiệu bản thân
    bio: {
        type: String,
        maxlength: [300, 'Bio không được quá 300 ký tự'],
        default: ''
    },

    // FCM Push Notification Tokens (1 user nhiều thiết bị)
    fcmTokens: [{
        token: {
            type: String,
            required: true
        },
        device: {
            type: String,
            enum: ['android', 'ios', 'web'],
            default: 'android'
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],

    // User preferences
    preferences: {
        theme: {
            type: String,
            enum: ['light', 'dark', 'auto'],
            default: 'light'
        },
        notifications: {
            email:        { type: Boolean, default: true },
            push:         { type: Boolean, default: true },  // ✅ FIX: bỏ duplicate key push
            streak:       { type: Boolean, default: true },
            achievements: { type: Boolean, default: true },
            friends:      { type: Boolean, default: true }
        },
        privacy: {
            showProfile:         { type: Boolean, default: true },
            showStats:           { type: Boolean, default: true },
            showActivity:        { type: Boolean, default: false },
            profilePublic:       { type: Boolean, default: true },
            showLeaderboard:     { type: Boolean, default: true },
            allowFriendRequests: { type: Boolean, default: true }
        },
        display: {
            language:   { type: String, default: 'vi' },
            dateFormat: { type: String, default: 'dd/mm/yyyy' },
            weekStart:  { type: String, enum: ['monday', 'sunday'], default: 'monday' }
        }
    },
    
    // Power-ups inventory
    powerUps: [{
        type: {
            type: String,
            enum: ['2x_xp', 'streak_freeze', 'extra_time', 'auto_reminder'],
            required: true
        },
        quantity: {
            type: Number,
            default: 1,
            min: 0
        },
        expiresAt: {
            type: Date
        }
    }],
    
    // Active power-up effects
    activeEffects: [{
        type: {
            type: String,
            enum: ['2x_xp', 'streak_freeze', 'extra_time'],
            required: true
        },
        activatedAt: {
            type: Date,
            default: Date.now
        },
        expiresAt: {
            type: Date,
            required: true
        }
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

// Indexes
userSchema.index({ username: 1 });
userSchema.index({ email: 1 });
userSchema.index({ level: -1, xp: -1 });
userSchema.index({ 'streak.current': -1 });

// Virtual for level progress
userSchema.virtual('levelProgress').get(function() {
    const xpForNextLevel = this.getXPForNextLevel();
    const xpForCurrentLevel = this.getXPForLevel(this.level);
    const xpInCurrentLevel = this.xp - xpForCurrentLevel;
    const xpNeededForLevel = xpForNextLevel - xpForCurrentLevel;
    
    return {
        current: xpInCurrentLevel,
        needed: xpNeededForLevel,
        percentage: Math.round((xpInCurrentLevel / xpNeededForLevel) * 100)
    };
});

// Virtual for rank/title based on level
userSchema.virtual('rank').get(function() {
    if (this.level >= 26) return 'Legend';
    if (this.level >= 21) return 'Master';
    if (this.level >= 16) return 'Expert';
    if (this.level >= 11) return 'Achiever';
    if (this.level >= 6) return 'Learner';
    return 'Newbie';
});

// Hash password before saving
userSchema.pre('save', async function(next) {
    if (!this.isModified('password')) return next();
    
    try {
        const salt = await bcrypt.genSalt(10);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Update avatar if username changes
userSchema.pre('save', function(next) {
    if (this.isModified('username') && !this.avatar.includes('cloudinary')) {
        this.avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(this.username)}&background=667eea&color=fff`;
    }
    next();
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

// Get XP required for specific level
userSchema.methods.getXPForLevel = function(level) {
    if (level <= 1) return 0;
    
    // Progressive XP formula
    const baseXP = 100;
    const multiplier = 1.5;
    
    let totalXP = 0;
    for (let i = 1; i < level; i++) {
        totalXP += Math.floor(baseXP * Math.pow(multiplier, i - 1));
    }
    
    return totalXP;
};

// Get XP required for next level
userSchema.methods.getXPForNextLevel = function() {
    return this.getXPForLevel(this.level + 1);
};

// Add XP and check for level up
userSchema.methods.addXP = function(amount) {
    // Check for 2x XP boost
    const has2xBoost = this.activeEffects.some(
        effect => effect.type === '2x_xp' && effect.expiresAt > new Date()
    );
    
    const xpToAdd = has2xBoost ? amount * 2 : amount;
    this.xp += xpToAdd;
    
    const levelsGained = [];
    
    // Check for level ups
    while (this.xp >= this.getXPForNextLevel()) {
        this.level++;
        levelsGained.push(this.level);
    }
    
    return {
        xpAdded: xpToAdd,
        newXP: this.xp,
        newLevel: this.level,
        levelsGained,
        leveledUp: levelsGained.length > 0
    };
};

// Add gems
userSchema.methods.addGems = function(amount) {
    this.gems += amount;
    return this.gems;
};

// Spend gems
userSchema.methods.spendGems = function(amount) {
    if (this.gems < amount) {
        throw new Error('Not enough gems');
    }
    this.gems -= amount;
    return this.gems;
};

// Update streak
userSchema.methods.updateStreak = function() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    if (!this.streak.lastCheckIn) {
        // First check-in
        this.streak.current = 1;
        this.streak.longest = 1;
        this.streak.lastCheckIn = today;
        return { streakIncreased: true, newStreak: 1 };
    }
    
    const lastCheckIn = new Date(this.streak.lastCheckIn);
    const lastCheckInDate = new Date(lastCheckIn.getFullYear(), lastCheckIn.getMonth(), lastCheckIn.getDate());
    
    const daysDiff = Math.floor((today - lastCheckInDate) / (1000 * 60 * 60 * 24));
    
    if (daysDiff === 0) {
        // Already checked in today
        return { streakIncreased: false, newStreak: this.streak.current, alreadyCheckedIn: true };
    } else if (daysDiff === 1) {
        // Consecutive day
        this.streak.current++;
        if (this.streak.current > this.streak.longest) {
            this.streak.longest = this.streak.current;
        }
        this.streak.lastCheckIn = today;
        return { streakIncreased: true, newStreak: this.streak.current };
    } else {
        // Check for streak freeze
        const hasStreakFreeze = this.activeEffects.some(
            effect => effect.type === 'streak_freeze' && effect.expiresAt > new Date()
        );
        
        if (hasStreakFreeze && daysDiff === 2) {
            // Use streak freeze (allows 1 day skip)
            this.activeEffects = this.activeEffects.filter(
                effect => effect.type !== 'streak_freeze'
            );
            this.streak.current++;
            if (this.streak.current > this.streak.longest) {
                this.streak.longest = this.streak.current;
            }
            this.streak.lastCheckIn = today;
            return { streakIncreased: true, newStreak: this.streak.current, usedStreakFreeze: true };
        } else {
            // Streak broken
            const oldStreak = this.streak.current;
            this.streak.current = 1;
            this.streak.lastCheckIn = today;
            return { streakIncreased: false, newStreak: 1, streakBroken: true, oldStreak };
        }
    }
};

// Check if user has power-up
userSchema.methods.hasPowerUp = function(type) {
    const powerUp = this.powerUps.find(p => p.type === type && p.quantity > 0);
    return !!powerUp;
};

// Use power-up
userSchema.methods.usePowerUp = function(type, durationHours = 24) {
    const powerUp = this.powerUps.find(p => p.type === type);
    
    if (!powerUp || powerUp.quantity <= 0) {
        throw new Error('Power-up not available');
    }
    
    powerUp.quantity--;
    
    // Add to active effects
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + durationHours);
    
    this.activeEffects.push({
        type,
        activatedAt: new Date(),
        expiresAt
    });
    
    return { success: true, expiresAt };
};

// Clean expired effects
userSchema.methods.cleanExpiredEffects = function() {
    const now = new Date();
    this.activeEffects = this.activeEffects.filter(effect => effect.expiresAt > now);
};

module.exports = mongoose.model('User', userSchema);