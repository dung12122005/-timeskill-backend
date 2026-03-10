const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const socialController = require('../controllers/socialController');

// Friends management
router.get('/friends', protect, socialController.getFriends);
router.get('/friends/pending', protect, socialController.getPendingRequests);
router.post('/friends/request', protect, socialController.sendFriendRequest);
router.put('/friends/accept/:requestId', protect, socialController.acceptFriendRequest);
router.delete('/friends/reject/:requestId', protect, socialController.rejectFriendRequest);
router.delete('/friends/:friendId', protect, socialController.removeFriend);

// User search and profile
router.get('/search', protect, socialController.searchUsers);
router.get('/profile/:userId', protect, socialController.getUserProfile);

module.exports = router;