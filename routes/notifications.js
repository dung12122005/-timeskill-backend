const express = require('express');
const router  = express.Router();
const { protect } = require('../middleware/auth');
const notificationController      = require('../controllers/notificationController');
const notificationAdminController = require('../controllers/notificationAdminController');

// ── Existing notification routes ──────────────────────────────────────────────
router.get('/',          protect, notificationController.getNotifications);
router.get('/count',     protect, notificationController.getNotificationCount);
router.get('/settings',  protect, notificationController.getNotificationSettings);
router.get('/:id',       protect, notificationController.getNotification);
router.post('/',         protect, notificationController.createNotification);
router.put('/read-all',  protect, notificationController.markAllAsRead);
router.put('/settings',  protect, notificationController.updateNotificationSettings);
router.put('/:id/read',  protect, notificationController.markAsRead);
router.delete('/',       protect, notificationController.deleteAllNotifications);
router.delete('/:id',    protect, notificationController.deleteNotification);

// ── Email + Push notification routes ─────────────────────────────────────────

// Trạng thái cấu hình
router.get('/email/status', protect, notificationAdminController.getEmailStatus);

// Test email template  body: { type, milestone }
router.post('/email/test',  protect, notificationAdminController.sendTestEmail);

// Test push notification   body: { type, milestone }
router.post('/push/test',   protect, notificationAdminController.sendTestPush);

// Trigger check (email + push) tất cả
router.post('/trigger',              protect, notificationAdminController.triggerDeadlineCheck);

// Trigger theo loại: todo | planner | tracker | routine
router.post('/trigger/:type',        protect, notificationAdminController.triggerTypeCheck);

module.exports = router;