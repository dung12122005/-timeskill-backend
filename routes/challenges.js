const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const challengeController = require('../controllers/challengeController');

// Challenge CRUD
router.get('/', protect, challengeController.getChallenges);
router.get('/:id', protect, challengeController.getChallenge);
router.post('/', protect, challengeController.createChallenge);
router.put('/:id', protect, challengeController.updateChallenge);
router.delete('/:id', protect, challengeController.deleteChallenge);

// Challenge actions
router.post('/:id/join', protect, challengeController.joinChallenge);
router.post('/:id/leave', protect, challengeController.leaveChallenge);
router.put('/:id/progress', protect, challengeController.updateProgress);

// Challenge communication
router.post('/:id/chat', protect, challengeController.sendChatMessage);
router.get('/:id/leaderboard', protect, challengeController.getLeaderboard);

module.exports = router;