const User = require('../models/User');
const { Achievement, UserAchievement } = require('../models/Achievement');
const Level = require('../models/Level');
const Notification = require('../models/Notification');
const Activity = require('../models/Activity');

// @desc    Get user gamification stats
// @route   GET /api/gamification/stats
// @access  Private
exports.getGamificationStats = async (req, res) => {
    try {
        const user = await User.findById(req.user._id)
            .populate('achievements.achievement')
            .populate('featuredBadges');
        
        const levelInfo = await Level.findOne({ level: user.level });
        const nextLevelInfo = await Level.findOne({ level: user.level + 1 });
        
        res.json({
            success: true,
            data: {
                level: user.level,
                xp: user.xp,
                gems: user.gems,
                rank: user.rank,
                levelInfo,
                nextLevelInfo,
                nextLevelXP: nextLevelInfo ? nextLevelInfo.xpRequired : 0,
                levelProgress: user.levelProgress,
                streak: user.streak,
                stats: user.stats,
                achievements: user.achievements,
                featuredBadges: user.featuredBadges,
                powerUps: user.powerUps,
                activeEffects: user.activeEffects
            }
        });
    } catch (error) {
        console.error('Get gamification stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching gamification stats',
            error: error.message
        });
    }
};

// @desc    Add XP to user
// @route   POST /api/gamification/xp
// @access  Private
exports.addXP = async (req, res) => {
    try {
        const { amount, reason } = req.body;
        
        if (!amount || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid XP amount'
            });
        }
        
        const user = await User.findById(req.user._id);
        const result = user.addXP(amount);
        
        // ✅ FIX: Save một lần duy nhất trước khi xử lý level-up rewards
        await user.save();
        
        // Create notification if leveled up
        if (result.leveledUp) {
            for (const newLevel of result.levelsGained) {
                await Notification.create({
                    user: user._id,
                    type: 'level_up',
                    title: `🎉 Level Up! Bạn đạt Level ${newLevel}!`,
                    message: `Chúc mừng! Bạn đã lên Level ${newLevel}. Rank: ${user.rank}`,
                    icon: '🎉',
                    priority: 'high'
                });
                
                // Log activity
                await Activity.create({
                    user: user._id,
                    type: 'system',
                    action: 'completed',
                    title: 'Level Up!',
                    description: `Đạt Level ${newLevel} - ${user.rank}`
                });
                
                // Award level up rewards
                const levelInfo = await Level.findOne({ level: newLevel });
                if (levelInfo && levelInfo.rewards.gems > 0) {
                    user.addGems(levelInfo.rewards.gems);
                    await user.save(); // Save sau khi thêm gems
                }
            }
        }
        
        // ✅ FIX: checkAndUnlockAchievements tự save() ở cuối → không save thêm ở đây
        await checkAndUnlockAchievements(user);
        
        res.json({
            success: true,
            message: result.leveledUp ? `Level Up! Bạn đạt Level ${user.level}!` : 'XP added successfully',
            data: {
                xpAdded: result.xpAdded,
                newXP: user.xp,
                newLevel: user.level,
                leveledUp: result.leveledUp,
                levelsGained: result.levelsGained,
                newGems: user.gems
            }
        });
    } catch (error) {
        console.error('Add XP error:', error);
        res.status(500).json({
            success: false,
            message: 'Error adding XP',
            error: error.message
        });
    }
};

// @desc    Update daily streak
// @route   POST /api/gamification/checkin
// @access  Private
exports.dailyCheckIn = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        const result = user.updateStreak();
        
        await user.save();
        
        // Award XP for check-in
        if (result.streakIncreased) {
            const xpReward = 5 + (user.streak.current >= 7 ? 10 : 0); // Bonus for 7+ day streak
            user.addXP(xpReward);
            await user.save();
        }
        
        // Create notification
        if (result.streakBroken) {
            await Notification.create({
                user: user._id,
                type: 'streak_warning',
                title: '💔 Streak bị mất',
                message: `Streak ${result.oldStreak} ngày của bạn đã bị mất. Bắt đầu lại!`,
                icon: '💔',
                priority: 'medium'
            });
        } else if (result.alreadyCheckedIn) {
            // Do nothing
        } else {
            await Notification.create({
                user: user._id,
                type: 'streak_warning',
                title: `🔥 Streak ${user.streak.current} ngày!`,
                message: result.usedStreakFreeze 
                    ? `Bạn đã dùng Streak Freeze. Streak tiếp tục!`
                    : `Tuyệt vời! Tiếp tục duy trì!`,
                icon: '🔥',
                priority: 'low'
            });
        }
        
        // Check for streak achievements
        await checkAndUnlockAchievements(user);
        
        res.json({
            success: true,
            message: result.alreadyCheckedIn 
                ? 'Bạn đã check-in hôm nay rồi' 
                : `Check-in thành công! Streak: ${user.streak.current} ngày`,
            data: {
                streak: user.streak,
                ...result
            }
        });
    } catch (error) {
        console.error('Daily check-in error:', error);
        res.status(500).json({
            success: false,
            message: 'Error during check-in',
            error: error.message
        });
    }
};

// @desc    Get all achievements
// @route   GET /api/gamification/achievements
// @access  Private
exports.getAchievements = async (req, res) => {
    try {
        const { category } = req.query;
        
        const query = { isActive: true };
        if (category) query.category = category;
        
        const achievements = await Achievement.find(query).sort({ order: 1, rarity: 1 });
        
        // Get user's progress for each achievement
        const user = await User.findById(req.user._id).populate('achievements.achievement');
        
        const achievementsWithProgress = achievements.map(achievement => {
            // ✅ FIX: thêm optional chaining tránh crash khi achievement bị xóa khỏi DB
            const userAchievement = user.achievements.find(
                ua => ua.achievement?._id?.toString() === achievement._id.toString()
            );
            
            const up = userAchievement
                ? { progress: userAchievement.progress, isCompleted: userAchievement.isCompleted, unlockedAt: userAchievement.unlockedAt }
                : { progress: { current: 0, target: achievement.criteria.value }, isCompleted: false };

            return {
                ...achievement.toObject(),
                userProgress: up,
                isCompleted:     up.isCompleted,
                unlockedAt:      up.unlockedAt || null,
                currentProgress: up.progress?.current || 0,
                targetProgress:  up.progress?.target  || achievement.criteria.value
            };
        });
        
        res.json({
            success: true,
            count: achievementsWithProgress.length,
            data: achievementsWithProgress
        });
    } catch (error) {
        console.error('Get achievements error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching achievements',
            error: error.message
        });
    }
};

// @desc    Get user's unlocked achievements
// @route   GET /api/gamification/achievements/unlocked
// @access  Private
exports.getUnlockedAchievements = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).populate('achievements.achievement');
        
        const unlockedAchievements = user.achievements
            .filter(ua => ua.isCompleted)
            .map(ua => ({
                achievement: ua.achievement,
                unlockedAt: ua.unlockedAt
            }))
            .sort((a, b) => b.unlockedAt - a.unlockedAt);
        
        res.json({
            success: true,
            count: unlockedAchievements.length,
            data: unlockedAchievements
        });
    } catch (error) {
        console.error('Get unlocked achievements error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching unlocked achievements',
            error: error.message
        });
    }
};

// @desc    Set featured badges
// @route   PUT /api/gamification/badges/featured
// @access  Private
exports.setFeaturedBadges = async (req, res) => {
    try {
        const { badgeIds } = req.body;
        
        if (!Array.isArray(badgeIds) || badgeIds.length > 5) {
            return res.status(400).json({
                success: false,
                message: 'Maximum 5 featured badges allowed'
            });
        }
        
        const user = await User.findById(req.user._id);
        
        // Verify user has unlocked these badges
        for (const badgeId of badgeIds) {
            const hasUnlocked = user.achievements.some(
                ua => ua.achievement.toString() === badgeId && ua.isCompleted
            );
            
            if (!hasUnlocked) {
                return res.status(400).json({
                    success: false,
                    message: 'You have not unlocked all selected badges'
                });
            }
        }
        
        user.featuredBadges = badgeIds;
        await user.save();
        
        res.json({
            success: true,
            message: 'Featured badges updated',
            data: user.featuredBadges
        });
    } catch (error) {
        console.error('Set featured badges error:', error);
        res.status(500).json({
            success: false,
            message: 'Error setting featured badges',
            error: error.message
        });
    }
};

// @desc    Get leaderboard
// @route   GET /api/gamification/leaderboard
// @access  Private
exports.getLeaderboard = async (req, res) => {
    try {
        const { type = 'level', limit = 50 } = req.query;
        
        let sortBy = {};
        switch (type) {
            case 'level':
                sortBy = { level: -1, xp: -1 };
                break;
            case 'streak':
                sortBy = { 'streak.current': -1 };
                break;
            case 'tasks':
                sortBy = { 'stats.tasksCompleted': -1 };
                break;
            case 'gpa':
                sortBy = { level: -1 };
                break;
            default:
                sortBy = { level: -1, xp: -1 };
        }
        
        const users = await User.find()
            .select('username fullName avatar level xp streak stats')
            .sort(sortBy)
            .limit(parseInt(limit));
        
        // Find current user's rank
        const currentUserRank = await User.countDocuments({
            $or: [
                { level: { $gt: req.user.level } },
                { level: req.user.level, xp: { $gt: req.user.xp } }
            ]
        }) + 1;
        
        const leaderboard = users.map((user, index) => ({
            rank: index + 1,
            user: {
                id: user._id,
                username: user.username,
                fullName: user.fullName,
                avatar: user.avatar
            },
            level: user.level,
            xp: user.xp,
            streak: user.streak.current,
            stats: user.stats
        }));
        
        res.json({
            success: true,
            data: {
                leaderboard,
                currentUserRank,
                type
            }
        });
    } catch (error) {
        console.error('Get leaderboard error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching leaderboard',
            error: error.message
        });
    }
};

// @desc    Buy item from shop
// @route   POST /api/gamification/shop/buy
// @access  Private
exports.buyShopItem = async (req, res) => {
    try {
        const { itemType, itemId } = req.body;
        
        const user = await User.findById(req.user._id);
        
        // Shop items configuration
        const shopItems = {
            theme: {
                sakura: { price: 200, name: 'Sakura Theme' },
                ocean: { price: 200, name: 'Ocean Theme' },
                neon: { price: 300, name: 'Neon Gamer Theme' }
            },
            powerup: {
                '2x_xp': { price: 150, name: '2x XP Boost (24h)' },
                'streak_freeze': { price: 200, name: 'Streak Freeze' },
                'extra_time': { price: 100, name: 'Extra Time' },
                'auto_reminder': { price: 50, name: 'Auto Reminder' }
            }
        };
        
        if (!shopItems[itemType] || !shopItems[itemType][itemId]) {
            return res.status(400).json({
                success: false,
                message: 'Invalid item'
            });
        }
        
        const item = shopItems[itemType][itemId];
        
        // Check if user has enough gems
        if (user.gems < item.price) {
            return res.status(400).json({
                success: false,
                message: 'Not enough gems',
                required: item.price,
                current: user.gems
            });
        }
        
        // Deduct gems
        user.spendGems(item.price);
        
        // Add item to user's inventory
        if (itemType === 'powerup') {
            const existingPowerUp = user.powerUps.find(p => p.type === itemId);
            if (existingPowerUp) {
                existingPowerUp.quantity++;
            } else {
                user.powerUps.push({
                    type: itemId,
                    quantity: 1
                });
            }
        }
        
        await user.save();
        
        // Create notification
        await Notification.create({
            user: user._id,
            type: 'achievement_unlocked',
            title: '🛍️ Mua hàng thành công',
            message: `Bạn đã mua ${item.name}!`,
            icon: '🛍️',
            priority: 'low'
        });
        
        res.json({
            success: true,
            message: `Successfully purchased ${item.name}`,
            data: {
                item: { type: itemType, id: itemId, ...item },
                newGems: user.gems,
                powerUps: user.powerUps
            }
        });
    } catch (error) {
        console.error('Buy shop item error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Error buying item',
            error: error.message
        });
    }
};

// @desc    Add gems to user (route: POST /api/gamification/gems)
// @access  Private
exports.addGems = async (req, res) => {
    try {
        const { amount, reason } = req.body;
        
        if (!amount || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid gems amount'
            });
        }
        
        const user = await User.findById(req.user._id);
        user.addGems(parseInt(amount));
        await user.save();
        
        // Create a notification
        await Notification.create({
            user: user._id,
            type: 'achievement_unlocked',
            title: '💎 Gems received',
            message: `Bạn nhận được ${amount} gems${reason ? `: ${reason}` : ''}`,
            priority: 'low'
        });
        
        res.json({
            success: true,
            message: `Added ${amount} gems`,
            data: { gems: user.gems }
        });
    } catch (error) {
        console.error('Add gems error:', error);
        res.status(500).json({
            success: false,
            message: 'Error adding gems',
            error: error.message
        });
    }
};

// @desc    Use power-up
// @route   POST /api/gamification/powerup/use
// @access  Private
exports.usePowerUp = async (req, res) => {
    try {
        const { type } = req.body;
        
        const user = await User.findById(req.user._id);
        
        const result = user.usePowerUp(type);
        await user.save();
        
        res.json({
            success: true,
            message: 'Power-up activated',
            data: {
                type,
                expiresAt: result.expiresAt,
                activeEffects: user.activeEffects,
                powerUps: user.powerUps
            }
        });
    } catch (error) {
        console.error('Use power-up error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Error using power-up',
            error: error.message
        });
    }
};

// Helper function to check and unlock achievements
async function checkAndUnlockAchievements(user) {
    const achievements = await Achievement.find({ isActive: true });
    
    for (const achievement of achievements) {
        // Check if user already has this achievement
        let userAchievement = user.achievements.find(
            ua => ua.achievement.toString() === achievement._id.toString()
        );
        
        if (!userAchievement) {
            // Add new achievement tracking
            userAchievement = {
                achievement: achievement._id,
                progress: {
                    current: 0,
                    target: achievement.criteria.value
                },
                isCompleted: false
            };
            user.achievements.push(userAchievement);
        }
        
        // Skip if already completed
        if (userAchievement.isCompleted) continue;
        
        // Update progress based on criteria type
        let currentValue = 0;
        switch (achievement.criteria.type) {
            case 'streak_days':
                currentValue = user.streak.current;
                break;
            case 'tasks_completed':
                currentValue = user.stats.tasksCompleted;
                break;
            case 'level_reached':
                currentValue = user.level;
                break;
            case 'friends_count':
                currentValue = user.friendsCount;
                break;
            case 'challenges_won':
                currentValue = user.stats.challengesWon;
                break;
            case 'help_count':
                currentValue = user.stats.helpCount;
                break;
            case 'study_hours':
                currentValue = user.stats.studyHours;
                break;
        }
        
        userAchievement.progress.current = currentValue;
        
        // Check if achievement is unlocked
        if (currentValue >= achievement.criteria.value) {
            userAchievement.isCompleted = true;
            userAchievement.unlockedAt = new Date();
            
            // Award rewards
            if (achievement.rewards.xp > 0) {
                user.addXP(achievement.rewards.xp);
            }
            if (achievement.rewards.gems > 0) {
                user.addGems(achievement.rewards.gems);
            }
            
            // Create notification
            await Notification.create({
                user: user._id,
                type: 'achievement_unlocked',
                title: `🏆 Achievement Unlocked!`,
                message: `${achievement.name}: ${achievement.description}`,
                icon: achievement.icon,
                priority: 'high',
                data: {
                    achievementId: achievement._id,
                    rewards: achievement.rewards
                }
            });
        }
    }
    
    // ✅ FIX: save một lần duy nhất ở cuối hàm
    await user.save();
}

module.exports = exports;