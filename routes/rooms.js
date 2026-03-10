const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const studyRoomController = require('../controllers/studyRoomController');

// Study room CRUD
router.get('/', protect, studyRoomController.getStudyRooms);
router.get('/:id', protect, studyRoomController.getStudyRoom);
router.post('/', protect, studyRoomController.createStudyRoom);
router.delete('/:id', protect, studyRoomController.deleteStudyRoom);

// Room actions
router.post('/:id/join', protect, studyRoomController.joinStudyRoom);
router.post('/:id/leave', protect, studyRoomController.leaveStudyRoom);
router.put('/:id/status', protect, studyRoomController.updateParticipantStatus);

// Room communication
router.post('/:id/chat', protect, studyRoomController.sendChatMessage);

// Timer controls
router.post('/:id/timer/start', protect, studyRoomController.startTimer);
router.post('/:id/timer/pause', protect, studyRoomController.pauseTimer);
router.post('/:id/timer/reset', protect, studyRoomController.resetTimer);
router.put('/:id/timer', protect, studyRoomController.updateTimer);

// Room management
router.post('/:id/end', protect, studyRoomController.endStudyRoom);

module.exports = router;