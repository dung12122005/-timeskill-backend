const mongoose = require('mongoose');

// Level configuration schema
const levelSchema = new mongoose.Schema({
    level: {
        type: Number,
        required: true,
        unique: true,
        min: 1
    },
    xpRequired: {
        type: Number,
        required: true,
        min: 0
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    tier: {
        type: String,
        enum: ['Newbie', 'Learner', 'Achiever', 'Expert', 'Master', 'Legend'],
        required: true
    },
    rewards: {
        gems: {
            type: Number,
            default: 0
        },
        badge: {
            type: String,
            trim: true
        },
        unlocks: [{
            type: String,
            trim: true
        }]
    },
    icon: {
        type: String,
        default: '⭐'
    },
    color: {
        type: String,
        default: '#667eea'
    }
}, {
    timestamps: true
});

// Index
levelSchema.index({ level: 1 }, { unique: true });

// Static method to get level by XP
levelSchema.statics.getLevelByXP = async function(xp) {
    const levels = await this.find().sort({ level: 1 });
    
    let currentLevel = 1;
    for (const level of levels) {
        if (xp >= level.xpRequired) {
            currentLevel = level.level;
        } else {
            break;
        }
    }
    
    return await this.findOne({ level: currentLevel });
};

// Static method to calculate XP needed for level
levelSchema.statics.calculateXPForLevel = function(level) {
    if (level <= 1) return 0;
    
    const baseXP = 100;
    const multiplier = 1.5;
    
    let totalXP = 0;
    for (let i = 1; i < level; i++) {
        totalXP += Math.floor(baseXP * Math.pow(multiplier, i - 1));
    }
    
    return totalXP;
};

// Static method to initialize default levels
levelSchema.statics.initializeDefaultLevels = async function() {
    const count = await this.countDocuments();
    if (count > 0) return; // Already initialized
    
    const tiers = {
        'Newbie': { range: [1, 5], color: '#9ca3af' },
        'Learner': { range: [6, 10], color: '#3b82f6' },
        'Achiever': { range: [11, 15], color: '#8b5cf6' },
        'Expert': { range: [16, 20], color: '#f59e0b' },
        'Master': { range: [21, 25], color: '#ef4444' },
        'Legend': { range: [26, 50], color: '#fbbf24' }
    };
    
    const levels = [];
    
    for (let level = 1; level <= 50; level++) {
        let tier = 'Newbie';
        let color = '#9ca3af';
        
        for (const [tierName, config] of Object.entries(tiers)) {
            if (level >= config.range[0] && level <= config.range[1]) {
                tier = tierName;
                color = config.color;
                break;
            }
        }
        
        const xpRequired = this.calculateXPForLevel(level);
        const gemsReward = Math.floor(level * 10);
        
        levels.push({
            level,
            xpRequired,
            title: `Level ${level} ${tier}`,
            tier,
            rewards: {
                gems: gemsReward,
                badge: level % 5 === 0 ? `Level ${level} Badge` : null
            },
            icon: level <= 5 ? '⭐' : level <= 10 ? '🌟' : level <= 15 ? '✨' : level <= 20 ? '💫' : level <= 25 ? '🏆' : '👑',
            color
        });
    }
    
    await this.insertMany(levels);
    console.log('✅ Default levels initialized');
};

const Level = mongoose.model('Level', levelSchema);

module.exports = Level;