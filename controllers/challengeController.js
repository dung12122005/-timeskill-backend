const Challenge = require('../models/Challenge');
const User = require('../models/User');
const Notification = require('../models/Notification');
const Activity = require('../models/Activity');

// @desc    Get all challenges
// @route   GET /api/challenges
// @access  Private
exports.getChallenges = async (req, res) => {
    try {
        const { status, type, isPublic } = req.query;
        
        const query = {
            $or: [
                { creator: req.user._id },
                { 'participants.user': req.user._id },
                { isPublic: true }
            ]
        };
        
        if (status) query.status = status;
        if (type) query.type = type;
        if (isPublic !== undefined) query.isPublic = isPublic === 'true';
        
        const challenges = await Challenge.find(query)
            .populate('creator', 'username fullName avatar level')
            .populate('participants.user', 'username fullName avatar level streak')
            .sort({ createdAt: -1 });
        
        res.json({
            success: true,
            count: challenges.length,
            data: challenges
        });
    } catch (error) {
        console.error('Get challenges error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching challenges',
            error: error.message
        });
    }
};

// @desc    Get single challenge
// @route   GET /api/challenges/:id
// @access  Private
exports.getChallenge = async (req, res) => {
    try {
        const challenge = await Challenge.findById(req.params.id)
            .populate('creator', 'username fullName avatar level')
            .populate('participants.user', 'username fullName avatar level streak stats')
            .populate('leaderboard.user', 'username fullName avatar level')
            .populate('chat.user', 'username fullName avatar');
        
        if (!challenge) {
            return res.status(404).json({
                success: false,
                message: 'Challenge not found'
            });
        }
        
        // Check if user has access
        const hasAccess = challenge.isPublic || 
            challenge.creator.toString() === req.user._id.toString() ||
            challenge.participants.some(p => p.user._id.toString() === req.user._id.toString());
        
        if (!hasAccess) {
            return res.status(403).json({
                success: false,
                message: 'Access denied'
            });
        }
        
        res.json({
            success: true,
            data: challenge
        });
    } catch (error) {
        console.error('Get challenge error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching challenge',
            error: error.message
        });
    }
};

// @desc    Create new challenge
// @route   POST /api/challenges
// @access  Private
exports.createChallenge = async (req, res) => {
    try {
        const challengeData = {
            ...req.body,
            creator: req.user._id,
            participants: [{
                user: req.user._id,
                status: 'active',
                progress: 0,
                score: 0
            }]
        };
        
        const challenge = await Challenge.create(challengeData);
        
        // Send invitations if participants are specified
        if (req.body.inviteUserIds && req.body.inviteUserIds.length > 0) {
            for (const userId of req.body.inviteUserIds) {
                await Notification.create({
                    user: userId,
                    type: 'challenge_invite',
                    title: '🎯 Lời mời thách đấu',
                    message: `${req.user.fullName || req.user.username} mời bạn tham gia "${challenge.name}"`,
                    sender: req.user._id,
                    icon: '🎯',
                    actionUrl: `/challenges/${challenge._id}`,
                    data: {
                        challengeId: challenge._id
                    }
                });
            }
        }
        
        // Log activity
        await Activity.create({
            user: req.user._id,
            type: 'system',
            action: 'created',
            title: 'Tạo thách thức mới',
            description: challenge.name
        });
        
        res.status(201).json({
            success: true,
            message: 'Challenge created successfully',
            data: challenge
        });
    } catch (error) {
        console.error('Create challenge error:', error);
        res.status(500).json({
            success: false,
            message: 'Error creating challenge',
            error: error.message
        });
    }
};

// @desc    Update challenge
// @route   PUT /api/challenges/:id
// @access  Private
exports.updateChallenge = async (req, res) => {
    try {
        let challenge = await Challenge.findById(req.params.id);
        
        if (!challenge) {
            return res.status(404).json({
                success: false,
                message: 'Challenge not found'
            });
        }
        
        // Only creator can update
        if (challenge.creator.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only creator can update challenge'
            });
        }
        
        // Cannot update active or completed challenges
        if (['active', 'completed'].includes(challenge.status)) {
            return res.status(400).json({
                success: false,
                message: 'Cannot update active or completed challenge'
            });
        }
        
        challenge = await Challenge.findByIdAndUpdate(
            req.params.id,
            req.body,
            { new: true, runValidators: true }
        );
        
        res.json({
            success: true,
            message: 'Challenge updated successfully',
            data: challenge
        });
    } catch (error) {
        console.error('Update challenge error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating challenge',
            error: error.message
        });
    }
};

// @desc    Delete challenge
// @route   DELETE /api/challenges/:id
// @access  Private
exports.deleteChallenge = async (req, res) => {
    try {
        const challenge = await Challenge.findById(req.params.id);
        
        if (!challenge) {
            return res.status(404).json({
                success: false,
                message: 'Challenge not found'
            });
        }
        
        // Only creator can delete
        if (challenge.creator.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only creator can delete challenge'
            });
        }
        
        await challenge.deleteOne();
        
        res.json({
            success: true,
            message: 'Challenge deleted successfully'
        });
    } catch (error) {
        console.error('Delete challenge error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting challenge',
            error: error.message
        });
    }
};

// @desc    Join challenge
// @route   POST /api/challenges/:id/join
// @access  Private
exports.joinChallenge = async (req, res) => {
    try {
        const challenge = await Challenge.findById(req.params.id);
        
        if (!challenge) {
            return res.status(404).json({
                success: false,
                message: 'Challenge not found'
            });
        }
        
        // Check if challenge is full
        if (challenge.participants.length >= challenge.maxParticipants) {
            return res.status(400).json({
                success: false,
                message: 'Challenge is full'
            });
        }
        
        // Check if already joined
        const alreadyJoined = challenge.participants.some(
            p => p.user.toString() === req.user._id.toString()
        );
        
        if (alreadyJoined) {
            return res.status(400).json({
                success: false,
                message: 'Already joined this challenge'
            });
        }
        
        // Add participant
        challenge.participants.push({
            user: req.user._id,
            status: 'active',
            progress: 0,
            score: 0
        });
        
        await challenge.save();
        
        // Notify creator
        await Notification.create({
            user: challenge.creator,
            type: 'challenge_started',
            title: '👥 Người tham gia mới',
            message: `${req.user.fullName || req.user.username} đã tham gia "${challenge.name}"`,
            sender: req.user._id,
            icon: '👥',
            actionUrl: `/challenges/${challenge._id}`
        });
        
        res.json({
            success: true,
            message: 'Joined challenge successfully',
            data: challenge
        });
    } catch (error) {
        console.error('Join challenge error:', error);
        res.status(500).json({
            success: false,
            message: 'Error joining challenge',
            error: error.message
        });
    }
};

// @desc    Leave challenge
// @route   POST /api/challenges/:id/leave
// @access  Private
exports.leaveChallenge = async (req, res) => {
    try {
        const challenge = await Challenge.findById(req.params.id);
        
        if (!challenge) {
            return res.status(404).json({
                success: false,
                message: 'Challenge not found'
            });
        }
        
        // Cannot leave if creator
        if (challenge.creator.toString() === req.user._id.toString()) {
            return res.status(400).json({
                success: false,
                message: 'Creator cannot leave. Delete the challenge instead.'
            });
        }
        
        // Find and update participant status
        const participant = challenge.participants.find(
            p => p.user.toString() === req.user._id.toString()
        );
        
        if (!participant) {
            return res.status(400).json({
                success: false,
                message: 'Not a participant of this challenge'
            });
        }
        
        participant.status = 'abandoned';
        await challenge.save();
        
        res.json({
            success: true,
            message: 'Left challenge successfully'
        });
    } catch (error) {
        console.error('Leave challenge error:', error);
        res.status(500).json({
            success: false,
            message: 'Error leaving challenge',
            error: error.message
        });
    }
};

// @desc    Update challenge progress
// @route   PUT /api/challenges/:id/progress
// @access  Private
exports.updateProgress = async (req, res) => {
    try {
        const { progress, score } = req.body;
        
        const challenge = await Challenge.findById(req.params.id);
        
        if (!challenge) {
            return res.status(404).json({
                success: false,
                message: 'Challenge not found'
            });
        }
        
        // Find participant
        const participant = challenge.participants.find(
            p => p.user.toString() === req.user._id.toString()
        );
        
        if (!participant) {
            return res.status(400).json({
                success: false,
                message: 'Not a participant of this challenge'
            });
        }
        
        // Update progress
        if (progress !== undefined) participant.progress = progress;
        if (score !== undefined) participant.score = score;
        
        // Check if completed
        if (participant.progress >= challenge.goal.target) {
            participant.status = 'completed';
        }
        
        // Update leaderboard
        challenge.updateLeaderboard();
        
        await challenge.save();
        
        res.json({
            success: true,
            message: 'Progress updated successfully',
            data: {
                progress: participant.progress,
                score: participant.score,
                status: participant.status
            }
        });
    } catch (error) {
        console.error('Update progress error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating progress',
            error: error.message
        });
    }
};

// @desc    Send message in challenge chat
// @route   POST /api/challenges/:id/chat
// @access  Private
exports.sendChatMessage = async (req, res) => {
    try {
        const { message } = req.body;
        
        if (!message || message.trim().length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Message cannot be empty'
            });
        }
        
        const challenge = await Challenge.findById(req.params.id);
        
        if (!challenge) {
            return res.status(404).json({
                success: false,
                message: 'Challenge not found'
            });
        }
        
        // Check if user is participant
        const isParticipant = challenge.participants.some(
            p => p.user.toString() === req.user._id.toString()
        );
        
        if (!isParticipant) {
            return res.status(403).json({
                success: false,
                message: 'Only participants can send messages'
            });
        }
        
        // Add message
        challenge.chat.push({
            user: req.user._id,
            message: message.trim(),
            timestamp: new Date()
        });
        
        // Keep only last 100 messages
        if (challenge.chat.length > 100) {
            challenge.chat = challenge.chat.slice(-100);
        }
        
        await challenge.save();
        
        const newMessage = challenge.chat[challenge.chat.length - 1];
        
        res.json({
            success: true,
            message: 'Message sent',
            data: newMessage
        });
    } catch (error) {
        console.error('Send chat message error:', error);
        res.status(500).json({
            success: false,
            message: 'Error sending message',
            error: error.message
        });
    }
};

// @desc    Get challenge leaderboard
// @route   GET /api/challenges/:id/leaderboard
// @access  Private
exports.getLeaderboard = async (req, res) => {
    try {
        const challenge = await Challenge.findById(req.params.id)
            .populate('leaderboard.user', 'username fullName avatar level streak');
        
        if (!challenge) {
            return res.status(404).json({
                success: false,
                message: 'Challenge not found'
            });
        }
        
        challenge.updateLeaderboard();
        await challenge.save();
        
        res.json({
            success: true,
            data: challenge.leaderboard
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

// @desc    Complete challenge (admin/system)
// @route   POST /api/challenges/:id/complete
// @access  Private
exports.completeChallenge = async (req, res) => {
    try {
        const challenge = await Challenge.findById(req.params.id)
            .populate('participants.user');
        
        if (!challenge) {
            return res.status(404).json({
                success: false,
                message: 'Challenge not found'
            });
        }
        
        // Only creator can manually complete
        if (challenge.creator.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only creator can complete challenge'
            });
        }
        
        challenge.status = 'completed';
        challenge.updateLeaderboard();
        await challenge.save();
        
        // Award rewards to winner(s)
        if (challenge.leaderboard.length > 0) {
            const winner = challenge.leaderboard[0];
            const winnerUser = await User.findById(winner.user);
            
            if (winnerUser) {
                // Add gems
                if (challenge.rewards.gems > 0) {
                    winnerUser.addGems(challenge.rewards.gems);
                }
                
                // Add XP
                if (challenge.rewards.xp > 0) {
                    winnerUser.addXP(challenge.rewards.xp);
                }
                
                // Update stats
                winnerUser.stats.challengesWon++;
                
                await winnerUser.save();
                
                // Notify winner
                await Notification.create({
                    user: winnerUser._id,
                    type: 'challenge_completed',
                    title: '🏆 Bạn đã chiến thắng!',
                    message: `Chúc mừng! Bạn đã thắng "${challenge.name}"`,
                    icon: '🏆',
                    priority: 'high',
                    actionUrl: `/challenges/${challenge._id}`,
                    data: {
                        gems: challenge.rewards.gems,
                        xp: challenge.rewards.xp
                    }
                });
            }
        }
        
        // Notify all participants
        for (const participant of challenge.participants) {
            if (participant.user._id.toString() !== challenge.leaderboard[0]?.user.toString()) {
                await Notification.create({
                    user: participant.user._id,
                    type: 'challenge_completed',
                    title: '🎯 Thách thức kết thúc',
                    message: `"${challenge.name}" đã kết thúc. Xem kết quả!`,
                    icon: '🎯',
                    actionUrl: `/challenges/${challenge._id}`
                });
            }
        }
        
        res.json({
            success: true,
            message: 'Challenge completed',
            data: challenge
        });
    } catch (error) {
        console.error('Complete challenge error:', error);
        res.status(500).json({
            success: false,
            message: 'Error completing challenge',
            error: error.message
        });
    }
};

module.exports = exports;