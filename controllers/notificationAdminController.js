/**
 * notificationAdminController.js
 * API test + trigger email & push notification
 */

const { triggerManualCheck } = require('../services/cronJobs');
const {
    checkTodoDeadlines, checkPlannerDeadlines,
    checkTrackerDeadlines, checkRoutineReminders
} = require('../services/deadlineNotificationService');
const {
    sendTodoDeadlineEmail, sendPlannerDeadlineEmail,
    sendTrackerDeadlineEmail, sendRoutineReminderEmail
} = require('../services/emailService');
const {
    pushTodoDeadline, pushPlannerDeadline,
    pushTrackerDeadline, pushRoutineReminder, sendToUser
} = require('../services/pushNotificationService');
const User = require('../models/User');

// ── Trigger tất cả ────────────────────────────────────────────────────────────
exports.triggerDeadlineCheck = async (req, res) => {
    try {
        const total = await triggerManualCheck();
        res.json({ success: true, message: `Đã gửi ${total} nhóm thông báo.`, total });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ── Trigger theo loại ─────────────────────────────────────────────────────────
exports.triggerTypeCheck = async (req, res) => {
    const map = {
        todo: checkTodoDeadlines, planner: checkPlannerDeadlines,
        tracker: checkTrackerDeadlines, routine: checkRoutineReminders
    };
    const fn = map[req.params.type];
    if (!fn) return res.status(400).json({
        success: false,
        message: `type không hợp lệ. Dùng: ${Object.keys(map).join(', ')}`
    });
    try {
        const total = await fn();
        res.json({ success: true, total, type: req.params.type });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ── Dữ liệu mẫu theo loại ─────────────────────────────────────────────────────
const SAMPLE_DATA = {
    todo: [
        { title: 'Bài tập Toán giải tích', priority: 'high',   category: 'study',    dueDateFormatted: '28/05/2025 23:59', estimatedTime: 90 },
        { title: 'Đọc chương 5 – CSDL',    priority: 'medium', category: 'study',    dueDateFormatted: '28/05/2025 20:00', estimatedTime: 45 },
        { title: 'Mua tài liệu tham khảo', priority: 'low',    category: 'shopping', dueDateFormatted: '28/05/2025 18:00' }
    ],
    planner: {
        tasks: [
            { name: 'Nộp báo cáo dự án nhóm', priority: 'urgent', category: 'study', estimatedTime: 3, scheduledTime: '09:00', dueDateFormatted: '28/05/2025 09:00' },
            { name: 'Ôn tập kiểm tra giữa kỳ', priority: 'normal', category: 'study', estimatedTime: 4, scheduledTime: '14:00', dueDateFormatted: '28/05/2025 14:00' }
        ],
        weekInfo: '22/2025'
    },
    tracker: [
        { title: 'Bài tập lớn – CTDL&GT', subject: 'Cấu trúc DL', type: 'project',    priority: 'high',   weight: 40, dueDateFormatted: '28/05/2025 23:59' },
        { title: 'Quiz chương 3',           subject: 'Lập trình OOP', type: 'quiz',    priority: 'medium', weight: 15, dueDateFormatted: '28/05/2025 08:00' },
        { title: 'Báo cáo thực hành',       subject: 'Mạng máy tính', type: 'assignment', priority: 'high', weight: 20, dueDateFormatted: '28/05/2025 17:00' }
    ],
    routine: {
        incomplete: [
            { activity: 'Ôn bài buổi tối', time: '20:00', duration: 60, category: 'study' },
            { activity: 'Tập thể dục',      time: '18:30', duration: 45, category: 'exercise' },
            { activity: 'Đọc sách 20 phút', time: '21:30', duration: 20, category: 'leisure' }
        ],
        completed: 4,
        total: 7
    }
};

// ── Test email ─────────────────────────────────────────────────────────────────
// POST /api/notifications/email/test   body: { type, milestone }
exports.sendTestEmail = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        const { type = 'todo', milestone = '1d' } = req.body;

        let result;
        if (type === 'todo') {
            result = await sendTodoDeadlineEmail(user, SAMPLE_DATA.todo, milestone);
        } else if (type === 'planner') {
            result = await sendPlannerDeadlineEmail(user, SAMPLE_DATA.planner.tasks, SAMPLE_DATA.planner.weekInfo, milestone);
        } else if (type === 'tracker') {
            result = await sendTrackerDeadlineEmail(user, SAMPLE_DATA.tracker, milestone);
        } else if (type === 'routine') {
            const { incomplete, completed, total } = SAMPLE_DATA.routine;
            result = await sendRoutineReminderEmail(user, incomplete, '26/05/2025', completed, total);
        } else {
            return res.status(400).json({ success: false, message: 'type không hợp lệ' });
        }

        res.json({
            success: result.success,
            message: result.success
                ? `✅ Email test [${type}/${milestone}] gửi tới ${user.email}`
                : `❌ ${result.error}`
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ── Test push notification ─────────────────────────────────────────────────────
// POST /api/notifications/push/test   body: { type, milestone }
exports.sendTestPush = async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        const { type = 'todo', milestone = '1d' } = req.body;

        if (!user.fcmTokens?.length) {
            return res.status(400).json({
                success: false,
                message: 'Không có FCM token. Hãy mở app trên điện thoại trước để đăng ký token.'
            });
        }

        let result;
        if (type === 'todo') {
            result = await pushTodoDeadline(user, SAMPLE_DATA.todo, milestone);
        } else if (type === 'planner') {
            result = await pushPlannerDeadline(user, SAMPLE_DATA.planner.tasks, SAMPLE_DATA.planner.weekInfo, milestone);
        } else if (type === 'tracker') {
            result = await pushTrackerDeadline(user, SAMPLE_DATA.tracker, milestone);
        } else if (type === 'routine') {
            const { incomplete, completed, total } = SAMPLE_DATA.routine;
            result = await pushRoutineReminder(user, incomplete, completed, total);
        } else if (type === 'morning') {
            result = await sendToUser(user, {
                title: '☀️ Chào buổi sáng! Deadline hôm nay:',
                body: '3 task · 2 nhiệm vụ planner · 1 deadline học cần hoàn thành hôm nay.',
                type: 'system'
            });
        } else {
            return res.status(400).json({ success: false, message: 'type không hợp lệ' });
        }

        res.json({
            success: (result.sent || 0) > 0,
            message: (result.sent || 0) > 0
                ? `✅ Push test [${type}/${milestone}] gửi tới ${result.sent} thiết bị`
                : `❌ Gửi thất bại (${result.failed} lỗi)`,
            data: result
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ── Status ────────────────────────────────────────────────────────────────────
exports.getEmailStatus = async (req, res) => {
    const emailConfigured = !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
    const pushConfigured  = !!(process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PRIVATE_KEY);

    const user = await User.findById(req.user._id).select('fcmTokens');

    res.json({
        success: true,
        data: {
            email: {
                configured: emailConfigured,
                gmailUser:  emailConfigured ? process.env.GMAIL_USER : null
            },
            push: {
                configured:  pushConfigured,
                projectId:   pushConfigured ? process.env.FIREBASE_PROJECT_ID : null,
                deviceCount: user.fcmTokens?.length || 0
            },
            milestones:  ['3d – 3 ngày trước', '1d – 1 ngày trước', '3h – 3 giờ trước'],
            cronSchedule: [
                'Mỗi giờ (:00) – deadline check → email + push',
                '7:00 sáng      – tóm tắt hôm nay → push only',
                '20:00 tối      – Daily Routine    → email + push'
            ]
        }
    });
};

module.exports = exports;