const Friend = require('../models/Friend');
const User = require('../models/User');
const Notification = require('../models/Notification');
const Activity = require('../models/Activity');

// @desc    Get user's friends
// @route   GET /api/social/friends
// @access  Private
exports.getFriends = async (req, res) => {
    try {
        const friends = await Friend.find({
            $or: [
                { user: req.user._id, status: 'accepted' },
                { friend: req.user._id, status: 'accepted' }
            ]
        })
        .populate('user', 'username fullName avatar level streak isOnline lastOnline')
        .populate('friend', 'username fullName avatar level streak isOnline lastOnline');
        
        const formattedFriends = friends.map(f => {
            const friendData = f.user._id.toString() === req.user._id.toString() 
                ? f.friend 
                : f.user;
            
            return {
                _id: f._id,
                friend: friendData,
                since: f.acceptedAt,
                status: friendData.isOnline ? 'online' : 'offline',
                lastOnline: friendData.lastOnline
            };
        });
        
        res.json({
            success: true,
            count: formattedFriends.length,
            data: formattedFriends
        });
    } catch (error) {
        console.error('Get friends error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching friends',
            error: error.message
        });
    }
};

// @desc    Search users
// @route   GET /api/social/search
// @access  Private
exports.searchUsers = async (req, res) => {
    try {
        const { query, limit = 10 } = req.query;
        
        if (!query || query.length < 2) {
            return res.status(400).json({
                success: false,
                message: 'Search query must be at least 2 characters'
            });
        }
        
        const users = await User.find({
            _id: { $ne: req.user._id },
            $or: [
                { username: { $regex: query, $options: 'i' } },
                { fullName: { $regex: query, $options: 'i' } },
                { email: { $regex: query, $options: 'i' } }
            ]
        })
        .select('username fullName avatar level streak stats')
        .limit(parseInt(limit));
        
        res.json({
            success: true,
            count: users.length,
            data: users
        });
    } catch (error) {
        console.error('Search users error:', error);
        res.status(500).json({
            success: false,
            message: 'Error searching users',
            error: error.message
        });
    }
};

// @desc    Send friend request
// @route   POST /api/social/friends/request
// @access  Private
exports.sendFriendRequest = async (req, res) => {
    try {
        const { friendId } = req.body;
        
        const friend = await User.findById(friendId);
        if (!friend) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        
        if (friendId === req.user._id.toString()) {
            return res.status(400).json({
                success: false,
                message: 'Cannot send friend request to yourself'
            });
        }
        
        const existingFriendship = await Friend.findOne({
            $or: [
                { user: req.user._id, friend: friendId },
                { user: friendId, friend: req.user._id }
            ]
        });
        
        if (existingFriendship) {
            return res.status(400).json({
                success: false,
                message: existingFriendship.status === 'accepted' 
                    ? 'Already friends' 
                    : 'Friend request already sent'
            });
        }
        
        const friendRequest = await Friend.create({
            user: req.user._id,
            friend: friendId,
            status: 'pending',
            requestedBy: req.user._id
        });
        
        await Notification.create({
            user: friendId,
            type: 'friend_request',
            title: 'Lời mời kết bạn mới',
            message: `${req.user.fullName || req.user.username} muốn kết bạn với bạn`,
            sender: req.user._id,
            data: {
                friendRequestId: friendRequest._id
            },
            icon: '👥',
            actionUrl: '/social/friends'
        });
        
        res.status(201).json({
            success: true,
            message: 'Friend request sent successfully',
            data: friendRequest
        });
    } catch (error) {
        console.error('Send friend request error:', error);
        res.status(500).json({
            success: false,
            message: 'Error sending friend request',
            error: error.message
        });
    }
};

// @desc    Accept friend request
// @route   PUT /api/social/friends/accept/:requestId
// @access  Private
exports.acceptFriendRequest = async (req, res) => {
    try {
        const friendRequest = await Friend.findById(req.params.requestId)
            .populate('user', 'username fullName');
        
        if (!friendRequest) {
            return res.status(404).json({
                success: false,
                message: 'Friend request not found'
            });
        }
        
        if (friendRequest.friend.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to accept this request'
            });
        }
        
        friendRequest.status = 'accepted';
        friendRequest.acceptedAt = new Date();
        await friendRequest.save();

        // ✅ FIX: cập nhật friendsCount cho cả 2 người
        await User.findByIdAndUpdate(friendRequest.user._id, { $inc: { friendsCount: 1 } });
        await User.findByIdAndUpdate(req.user._id, { $inc: { friendsCount: 1 } });
        
        await Notification.create({
            user: friendRequest.user._id,
            type: 'friend_accepted',
            title: 'Lời mời kết bạn được chấp nhận',
            message: `${req.user.fullName || req.user.username} đã chấp nhận lời mời kết bạn`,
            sender: req.user._id,
            icon: '✅',
            actionUrl: '/social/friends'
        });
        
        await Activity.create({
            user: req.user._id,
            type: 'system',
            action: 'created',
            title: 'Kết bạn mới',
            description: `Đã kết bạn với ${friendRequest.user?.username || 'người dùng'}`
        });
        
        res.json({
            success: true,
            message: 'Friend request accepted',
            data: friendRequest
        });
    } catch (error) {
        console.error('Accept friend request error:', error);
        res.status(500).json({
            success: false,
            message: 'Error accepting friend request',
            error: error.message
        });
    }
};

// @desc    Reject friend request
// @route   DELETE /api/social/friends/reject/:requestId
// @access  Private
exports.rejectFriendRequest = async (req, res) => {
    try {
        const friendRequest = await Friend.findById(req.params.requestId);
        
        if (!friendRequest) {
            return res.status(404).json({
                success: false,
                message: 'Friend request not found'
            });
        }
        
        if (friendRequest.friend.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Not authorized to reject this request'
            });
        }
        
        await friendRequest.deleteOne();
        
        res.json({
            success: true,
            message: 'Friend request rejected'
        });
    } catch (error) {
        console.error('Reject friend request error:', error);
        res.status(500).json({
            success: false,
            message: 'Error rejecting friend request',
            error: error.message
        });
    }
};

// @desc    Remove friend
// @route   DELETE /api/social/friends/:friendId
// @access  Private
exports.removeFriend = async (req, res) => {
    try {
        const friendship = await Friend.findOneAndDelete({
            $or: [
                { user: req.user._id, friend: req.params.friendId },
                { user: req.params.friendId, friend: req.user._id }
            ],
            status: 'accepted'
        });
        
        if (!friendship) {
            return res.status(404).json({
                success: false,
                message: 'Friendship not found'
            });
        }

        // ✅ FIX: giảm friendsCount cho cả 2 người, không để xuống dưới 0
        const otherUserId = friendship.user.toString() === req.user._id.toString()
            ? friendship.friend
            : friendship.user;

        await User.findByIdAndUpdate(req.user._id, {
            $inc: { friendsCount: -1 },
            // $max không được hỗ trợ trực tiếp, dùng aggregate pipeline thay thế
        });
        await User.findByIdAndUpdate(otherUserId, {
            $inc: { friendsCount: -1 },
        });

        // Đảm bảo không âm
        await User.updateOne({ _id: req.user._id, friendsCount: { $lt: 0 } }, { $set: { friendsCount: 0 } });
        await User.updateOne({ _id: otherUserId, friendsCount: { $lt: 0 } }, { $set: { friendsCount: 0 } });
        
        res.json({
            success: true,
            message: 'Friend removed successfully'
        });
    } catch (error) {
        console.error('Remove friend error:', error);
        res.status(500).json({
            success: false,
            message: 'Error removing friend',
            error: error.message
        });
    }
};

// @desc    Get pending friend requests
// @route   GET /api/social/friends/pending
// @access  Private
exports.getPendingRequests = async (req, res) => {
    try {
        const requests = await Friend.find({
            friend: req.user._id,
            status: 'pending'
        })
        .populate('user', 'username fullName avatar level streak')
        .sort({ createdAt: -1 });
        
        res.json({
            success: true,
            count: requests.length,
            data: requests
        });
    } catch (error) {
        console.error('Get pending requests error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching pending requests',
            error: error.message
        });
    }
};

// @desc    Get user profile
// @route   GET /api/social/profile/:userId
// @access  Private
exports.getUserProfile = async (req, res) => {
    try {
        const user = await User.findById(req.params.userId)
            .select('-password')
            .lean();
        
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        
        const friendship = await Friend.findOne({
            $or: [
                { user: req.user._id, friend: req.params.userId },
                { user: req.params.userId, friend: req.user._id }
            ],
            status: 'accepted'
        });
        
        res.json({
            success: true,
            data: {
                ...user,
                isFriend: !!friendship,
                isCurrentUser: req.params.userId === req.user._id.toString()
            }
        });
    } catch (error) {
        console.error('Get user profile error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching user profile',
            error: error.message
        });
    }
};

module.exports = exports;