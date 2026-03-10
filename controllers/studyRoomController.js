const StudyRoom = require('../models/StudyRoom');
const User = require('../models/User');
const Notification = require('../models/Notification');
const Activity = require('../models/Activity');

// @desc    Get all study rooms
// @route   GET /api/rooms
// @access  Private
exports.getStudyRooms = async (req, res) => {
    try {
        const { isPublic, status } = req.query;
        
        const query = {};
        if (isPublic !== undefined) query.isPublic = isPublic === 'true';
        if (status) {
            query.status = status;
        } else {
            // Default: only show active rooms
            query.status = 'active';
        }
        
        const rooms = await StudyRoom.find(query)
            .populate('host', 'username fullName avatar level userID')
            .populate('participants.user', 'username fullName avatar level userID')
            .sort({ createdAt: -1 })
            .limit(50); // Limit to prevent overload
        
        res.json({
            success: true,
            count: rooms.length,
            data: rooms
        });
    } catch (error) {
        console.error('Get study rooms error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching study rooms',
            error: error.message
        });
    }
};

// @desc    Get single study room
// @route   GET /api/rooms/:id
// @access  Private
exports.getStudyRoom = async (req, res) => {
    try {
        const room = await StudyRoom.findById(req.params.id)
            .populate('host', 'username fullName avatar level userID')
            .populate('participants.user', 'username fullName avatar level userID')
            .populate('chat.user', 'username fullName avatar');
        
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Study room not found'
            });
        }
        
        res.json({
            success: true,
            data: room
        });
    } catch (error) {
        console.error('Get study room error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching study room',
            error: error.message
        });
    }
};

// @desc    Create study room
// @route   POST /api/rooms
// @access  Private
exports.createStudyRoom = async (req, res) => {
    try {
        const {
            name,
            description,
            maxParticipants,
            isPublic,
            tags,
            settings
        } = req.body;

        // Validation
        if (!name || name.trim().length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Room name is required'
            });
        }

        if (name.length > 100) {
            return res.status(400).json({
                success: false,
                message: 'Room name cannot exceed 100 characters'
            });
        }

        // Check if user already has an active room as host
        const existingRoom = await StudyRoom.findOne({
            host: req.user._id,
            status: 'active'
        });

        if (existingRoom) {
            return res.status(400).json({
                success: false,
                message: 'You already have an active room. Please end it before creating a new one.',
                existingRoomId: existingRoom._id
            });
        }

        // Create room data
        const roomData = {
            name: name.trim(),
            description: description ? description.trim() : '',
            host: req.user._id,
            maxParticipants: maxParticipants || 10,
            isPublic: isPublic !== undefined ? isPublic : true,
            tags: tags || [],
            settings: {
                mode: settings?.mode || 'pomodoro',
                pomodoroLength: settings?.pomodoroLength || 25,
                breakLength: settings?.breakLength || 5,
                allowChat: settings?.allowChat !== undefined ? settings.allowChat : true,
                musicEnabled: settings?.musicEnabled || false,
                musicType: settings?.musicType || 'none'
            },
            participants: [{
                user: req.user._id,
                status: 'active',
                joinedAt: new Date(),
                currentTask: req.body.currentTask || 'Đang học tập'
            }],
            status: 'active',
            timer: {
                currentPhase: 'paused',
                timeRemaining: (settings?.pomodoroLength || 25) * 60,
                sessionNumber: 0
            }
        };
        
        const room = await StudyRoom.create(roomData);

        // Populate before sending response
        await room.populate('host', 'username fullName avatar level userID');
        await room.populate('participants.user', 'username fullName avatar level userID');

        // Log activity
        await Activity.create({
            user: req.user._id,
            type: 'system',
            action: 'created',
            title: 'Tạo phòng học',
            description: `Phòng "${room.name}"`
        });
        
        res.status(201).json({
            success: true,
            message: 'Study room created successfully',
            data: room
        });
    } catch (error) {
        console.error('Create study room error:', error);
        res.status(500).json({
            success: false,
            message: 'Error creating study room',
            error: error.message
        });
    }
};

// @desc    Join study room
// @route   POST /api/rooms/:id/join
// @access  Private
exports.joinStudyRoom = async (req, res) => {
    try {
        const { currentTask } = req.body;
        
        const room = await StudyRoom.findById(req.params.id)
            .populate('host', 'username fullName avatar level userID')
            .populate('participants.user', 'username fullName avatar level userID');
        
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Study room not found'
            });
        }

        // Check if room is active
        if (room.status !== 'active') {
            return res.status(400).json({
                success: false,
                message: 'This room is no longer active'
            });
        }

        // Check if already in room
        const alreadyInRoom = room.participants.some(
            p => p.user._id.toString() === req.user._id.toString()
        );

        if (alreadyInRoom) {
            return res.status(400).json({
                success: false,
                message: 'You are already in this room',
                data: room
            });
        }

        // Check if room is full
        if (room.isFull()) {
            return res.status(400).json({
                success: false,
                message: 'This room is full'
            });
        }

        // Check if user is in another active room
        const otherRoom = await StudyRoom.findOne({
            'participants.user': req.user._id,
            status: 'active',
            _id: { $ne: room._id }
        });

        if (otherRoom) {
            return res.status(400).json({
                success: false,
                message: 'You are already in another active room. Please leave it first.',
                otherRoomId: otherRoom._id
            });
        }

        // Add participant
        room.participants.push({
            user: req.user._id,
            status: 'active',
            currentTask: currentTask || 'Đang học tập',
            joinedAt: new Date(),
            focusTime: 0,
            lastActivity: new Date()
        });

        // Send system message
        room.chat.push({
            message: `${req.user.fullName || req.user.username} đã tham gia phòng`,
            type: 'system',
            timestamp: new Date()
        });

        // Keep chat history limited
        if (room.chat.length > 100) {
            room.chat = room.chat.slice(-100);
        }

        await room.save();

        // Populate the newly added participant
        await room.populate('participants.user', 'username fullName avatar level userID');

        // Create notification for host
        if (room.host._id.toString() !== req.user._id.toString()) {
            await Notification.create({
                user: room.host._id,
                type: 'room_invite',
                title: 'Thành viên mới tham gia',
                message: `${req.user.fullName || req.user.username} đã tham gia phòng "${room.name}"`,
                sender: req.user._id,
                icon: '🚪',
                data: {
                    roomId: room._id,
                    roomName: room.name
                }
            });
        }

        // Log activity
        await Activity.create({
            user: req.user._id,
            type: 'system',
            action: 'created',
            title: 'Tham gia phòng học',
            description: `Phòng "${room.name}"`
        });
            
        res.json({
            success: true,
            message: 'Joined study room successfully',
            data: room
        });
    } catch (error) {
        console.error('Join study room error:', error);
        res.status(500).json({
            success: false,
            message: 'Error joining study room',
            error: error.message
        });
    }
};

// @desc    Leave study room
// @route   POST /api/rooms/:id/leave
// @access  Private
exports.leaveStudyRoom = async (req, res) => {
    try {
        const room = await StudyRoom.findById(req.params.id)
            .populate('host', 'username fullName avatar level userID');
        
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Study room not found'
            });
        }

        // Check if user is in room
        const participantIndex = room.participants.findIndex(
            p => p.user.toString() === req.user._id.toString()
        );

        if (participantIndex === -1) {
            return res.status(400).json({
                success: false,
                message: 'You are not in this room'
            });
        }

        // Check if user is host
        if (room.host._id.toString() === req.user._id.toString()) {
            // If host leaves, end the room
            room.status = 'ended';
            room.endedAt = new Date();
            
            // Send system message
            room.chat.push({
                message: `Phòng đã đóng vì host rời phòng`,
                type: 'system',
                timestamp: new Date()
            });

            await room.save();

            // Notify all participants
            const otherParticipants = room.participants.filter(
                p => p.user.toString() !== req.user._id.toString()
            );

            for (const participant of otherParticipants) {
                await Notification.create({
                    user: participant.user,
                    type: 'room_invite',
                    title: 'Phòng học đã đóng',
                    message: `Phòng "${room.name}" đã đóng vì host rời phòng`,
                    icon: '🚪',
                    data: {
                        roomId: room._id,
                        roomName: room.name
                    }
                });
            }

            return res.json({
                success: true,
                message: 'Room ended as host left',
                roomEnded: true
            });
        }

        // Remove participant
        room.participants.splice(participantIndex, 1);

        // Send system message
        room.chat.push({
            message: `${req.user.fullName || req.user.username} đã rời phòng`,
            type: 'system',
            timestamp: new Date()
        });

        // If no participants left, end room
        if (room.participants.length === 0) {
            room.status = 'ended';
            room.endedAt = new Date();
        }

        await room.save();
        
        res.json({
            success: true,
            message: 'Left study room successfully'
        });
    } catch (error) {
        console.error('Leave study room error:', error);
        res.status(500).json({
            success: false,
            message: 'Error leaving study room',
            error: error.message
        });
    }
};

// @desc    Update participant status
// @route   PUT /api/rooms/:id/status
// @access  Private
exports.updateParticipantStatus = async (req, res) => {
    try {
        const { status, currentTask } = req.body;
        
        if (!status || !['active', 'break', 'afk'].includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid status. Must be: active, break, or afk'
            });
        }
        
        const room = await StudyRoom.findById(req.params.id);
        
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Study room not found'
            });
        }

        // Find participant
        const participant = room.participants.find(
            p => p.user.toString() === req.user._id.toString()
        );

        if (!participant) {
            return res.status(400).json({
                success: false,
                message: 'You are not in this room'
            });
        }

        // Update status
        participant.status = status;
        if (currentTask !== undefined) {
            participant.currentTask = currentTask;
        }
        participant.lastActivity = new Date();

        await room.save();
        await room.populate('participants.user', 'username fullName avatar level userID');
        
        res.json({
            success: true,
            message: 'Status updated successfully',
            data: room
        });
    } catch (error) {
        console.error('Update participant status error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating status',
            error: error.message
        });
    }
};

// @desc    Send chat message
// @route   POST /api/rooms/:id/chat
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

        if (message.length > 500) {
            return res.status(400).json({
                success: false,
                message: 'Message cannot exceed 500 characters'
            });
        }
        
        const room = await StudyRoom.findById(req.params.id);
        
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Study room not found'
            });
        }

        // Check if user is in room
        const isInRoom = room.participants.some(
            p => p.user.toString() === req.user._id.toString()
        );

        if (!isInRoom) {
            return res.status(403).json({
                success: false,
                message: 'You must be in the room to send messages'
            });
        }
        
        if (!room.settings.allowChat) {
            return res.status(403).json({
                success: false,
                message: 'Chat is disabled in this room'
            });
        }
        
        // Add message
        const chatMessage = {
            user: req.user._id,
            username: req.user.fullName || req.user.username,
            message: message.trim(),
            type: 'message',
            timestamp: new Date()
        };

        room.chat.push(chatMessage);
        
        // Keep only last 100 messages
        if (room.chat.length > 100) {
            room.chat = room.chat.slice(-100);
        }
        
        await room.save();
        
        res.json({
            success: true,
            message: 'Message sent',
            data: chatMessage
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

// @desc    Start timer
// @route   POST /api/rooms/:id/timer/start
// @access  Private
exports.startTimer = async (req, res) => {
    try {
        const room = await StudyRoom.findById(req.params.id);
        
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Study room not found'
            });
        }
        
        if (room.host.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only host can start timer'
            });
        }

        if (room.status !== 'active') {
            return res.status(400).json({
                success: false,
                message: 'Room is not active'
            });
        }

        // Start or resume timer
        if (room.timer.currentPhase === 'paused') {
            room.timer.currentPhase = 'focus';
            room.timer.startedAt = new Date();
            
            if (room.timer.sessionNumber === 0) {
                room.timer.sessionNumber = 1;
                room.timer.timeRemaining = room.settings.pomodoroLength * 60;
            }
        }

        // Send system message
        room.chat.push({
            message: '⏰ Phiên học bắt đầu!',
            type: 'system',
            timestamp: new Date()
        });

        if (room.chat.length > 100) {
            room.chat = room.chat.slice(-100);
        }
        
        await room.save();
        
        res.json({
            success: true,
            message: 'Timer started',
            data: {
                currentPhase: room.timer.currentPhase,
                timeRemaining: room.timer.timeRemaining,
                sessionNumber: room.timer.sessionNumber,
                startedAt: room.timer.startedAt
            }
        });
    } catch (error) {
        console.error('Start timer error:', error);
        res.status(500).json({
            success: false,
            message: 'Error starting timer',
            error: error.message
        });
    }
};

// @desc    Pause timer
// @route   POST /api/rooms/:id/timer/pause
// @access  Private
exports.pauseTimer = async (req, res) => {
    try {
        const room = await StudyRoom.findById(req.params.id);
        
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Study room not found'
            });
        }
        
        if (room.host.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only host can pause timer'
            });
        }

        room.timer.currentPhase = 'paused';

        // Send system message
        room.chat.push({
            message: '⏸️ Phiên học tạm dừng',
            type: 'system',
            timestamp: new Date()
        });

        if (room.chat.length > 100) {
            room.chat = room.chat.slice(-100);
        }
        
        await room.save();
        
        res.json({
            success: true,
            message: 'Timer paused',
            data: room.timer
        });
    } catch (error) {
        console.error('Pause timer error:', error);
        res.status(500).json({
            success: false,
            message: 'Error pausing timer',
            error: error.message
        });
    }
};

// @desc    Reset timer
// @route   POST /api/rooms/:id/timer/reset
// @access  Private
exports.resetTimer = async (req, res) => {
    try {
        const room = await StudyRoom.findById(req.params.id);
        
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Study room not found'
            });
        }
        
        if (room.host.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only host can reset timer'
            });
        }

        room.timer.currentPhase = 'paused';
        room.timer.timeRemaining = room.settings.pomodoroLength * 60;
        room.timer.startedAt = null;
        room.timer.sessionNumber = 0;

        // Send system message
        room.chat.push({
            message: '🔄 Đã đặt lại',
            type: 'system',
            timestamp: new Date()
        });

        if (room.chat.length > 100) {
            room.chat = room.chat.slice(-100);
        }
        
        await room.save();
        
        res.json({
            success: true,
            message: 'Timer reset',
            data: room.timer
        });
    } catch (error) {
        console.error('Reset timer error:', error);
        res.status(500).json({
            success: false,
            message: 'Error resetting timer',
            error: error.message
        });
    }
};

// @desc    Update timer (called by client every second)
// @route   PUT /api/rooms/:id/timer
// @access  Private
exports.updateTimer = async (req, res) => {
    try {
        const { timeRemaining } = req.body;
        
        const room = await StudyRoom.findById(req.params.id);
        
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Study room not found'
            });
        }

        if (timeRemaining !== undefined) {
            room.timer.timeRemaining = timeRemaining;
            
            // Auto switch to break when focus time ends
            if (timeRemaining <= 0 && room.timer.currentPhase === 'focus') {
                room.timer.currentPhase = 'break';
                room.timer.timeRemaining = room.settings.breakLength * 60;
                
                room.chat.push({
                    message: '☕ Giờ nghỉ!',
                    type: 'system',
                    timestamp: new Date()
                });
            }
            // Auto switch to next focus session when break ends
            else if (timeRemaining <= 0 && room.timer.currentPhase === 'break') {
                room.timer.currentPhase = 'focus';
                room.timer.timeRemaining = room.settings.pomodoroLength * 60;
                room.timer.sessionNumber++;
                
                room.chat.push({
                    message: `📚 Phiên học ${room.timer.sessionNumber} bắt đầu!`,
                    type: 'system',
                    timestamp: new Date()
                });
            }

            if (room.chat.length > 100) {
                room.chat = room.chat.slice(-100);
            }

            await room.save();
        }
        
        res.json({
            success: true,
            data: room.timer
        });
    } catch (error) {
        console.error('Update timer error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating timer',
            error: error.message
        });
    }
};

// @desc    End study room
// @route   POST /api/rooms/:id/end
// @access  Private
exports.endStudyRoom = async (req, res) => {
    try {
        const room = await StudyRoom.findById(req.params.id);
        
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Study room not found'
            });
        }
        
        if (room.host.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only host can end room'
            });
        }
        
        room.status = 'ended';
        room.endedAt = new Date();

        // Send system message
        room.chat.push({
            message: '🏁 Phòng đã kết thúc',
            type: 'system',
            timestamp: new Date()
        });
        
        await room.save();

        // Notify all participants
        for (const participant of room.participants) {
            if (participant.user.toString() !== req.user._id.toString()) {
                await Notification.create({
                    user: participant.user,
                    type: 'room_invite',
                    title: 'Phòng học đã kết thúc',
                    message: `Phòng "${room.name}" đã kết thúc`,
                    icon: '🏁',
                    data: {
                        roomId: room._id,
                        roomName: room.name
                    }
                });
            }
        }
        
        res.json({
            success: true,
            message: 'Study room ended',
            data: room
        });
    } catch (error) {
        console.error('End study room error:', error);
        res.status(500).json({
            success: false,
            message: 'Error ending study room',
            error: error.message
        });
    }
};

// @desc    Delete study room (for cleanup)
// @route   DELETE /api/rooms/:id
// @access  Private
exports.deleteStudyRoom = async (req, res) => {
    try {
        const room = await StudyRoom.findById(req.params.id);
        
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Study room not found'
            });
        }
        
        if (room.host.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only host can delete room'
            });
        }

        await room.deleteOne();
        
        res.json({
            success: true,
            message: 'Study room deleted successfully'
        });
    } catch (error) {
        console.error('Delete study room error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting study room',
            error: error.message
        });
    }
};

module.exports = exports;