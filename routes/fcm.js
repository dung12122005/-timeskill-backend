const express = require('express');
const router  = express.Router();
const { protect } = require('../middleware/auth');
const fcmController = require('../controllers/fcmController');

// Đăng ký FCM token (gọi khi app khởi động / login)
router.post('/register', protect, fcmController.registerToken);

// Xóa token của thiết bị hiện tại (khi logout)
router.delete('/token', protect, fcmController.removeToken);

// Xóa tất cả token (logout tất cả thiết bị)
router.delete('/all-tokens', protect, fcmController.removeAllTokens);

// Xem danh sách thiết bị đã đăng ký
router.get('/devices', protect, fcmController.getDevices);

module.exports = router;