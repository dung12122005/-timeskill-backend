/**
 * pushNotificationService.js
 * Gửi Firebase Cloud Messaging (FCM) push notification tới mobile
 *
 * Flow:
 *   1. User đăng nhập app → app gửi FCM token lên backend (lưu vào User.fcmTokens)
 *   2. Backend gọi pushNotificationService để gửi notification tới device
 *   3. App nhận và hiển thị như Zalo/Facebook
 *
 * Cài đặt: npm install firebase-admin
 */

const admin = require('firebase-admin');

// ── Khởi tạo Firebase Admin (chỉ 1 lần) ────────────────────────────────────
let firebaseInitialized = false;

const initFirebase = () => {
    if (firebaseInitialized) return;

    if (!process.env.FIREBASE_PROJECT_ID ||
        !process.env.FIREBASE_CLIENT_EMAIL ||
        !process.env.FIREBASE_PRIVATE_KEY) {
        console.warn('⚠️  Firebase chưa cấu hình. Push notification sẽ bị bỏ qua.');
        return;
    }

    try {
        admin.initializeApp({
            credential: admin.credential.cert({
                projectId:   process.env.FIREBASE_PROJECT_ID,
                clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
                // .env lưu \n thành \\n – cần replace lại
                privateKey:  process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
            })
        });
        firebaseInitialized = true;
        console.log('✅ Firebase Admin initialized');
    } catch (err) {
        console.error('❌ Firebase init error:', err.message);
    }
};

initFirebase();

// ── Màu header theo loại notification ───────────────────────────────────────
const NOTIF_COLORS = {
    todo:    '#667eea',
    planner: '#10b981',
    tracker: '#f59e0b',
    routine: '#3b82f6',
    system:  '#6b7280'
};

// ── Icon theo loại ───────────────────────────────────────────────────────────
const NOTIF_ICONS = {
    todo:    'todo',      // tên icon trong app (Capacitor dùng tên file)
    planner: 'planner',
    tracker: 'tracker',
    routine: 'routine',
    system:  'notification'
};

// ── Deep link path theo loại ─────────────────────────────────────────────────
const DEEPLINK_PATHS = {
    todo:    'todolist.html',
    planner: 'planner.html',
    tracker: 'tracker.html',
    routine: 'routine.html',
    system:  'dashboard.html'
};

// ============================================================
// LOW-LEVEL: Gửi 1 notification tới 1 token
// ============================================================
const sendToToken = async (fcmToken, { title, body, type = 'system', data = {} }) => {
    if (!firebaseInitialized) {
        console.warn(`[Push] Firebase chưa init – bỏ qua token: ${fcmToken?.slice(0, 20)}...`);
        return { success: false, reason: 'firebase_not_initialized' };
    }

    const message = {
        token: fcmToken,
        notification: { title, body },
        android: {
            notification: {
                title,
                body,
                color:    NOTIF_COLORS[type] || NOTIF_COLORS.system,
                icon:     'ic_notification',   // file trong android/app/src/main/res/drawable
                sound:    'default',
                priority: 'HIGH',
                channelId: 'timeskill_deadline' // khai báo trong AndroidManifest
            },
            priority: 'high'
        },
        apns: {
            payload: {
                aps: {
                    alert: { title, body },
                    sound: 'default',
                    badge: data.badge || 1
                }
            }
        },
        // Data payload để Capacitor bắt khi app đang chạy
        data: {
            type,
            path:      DEEPLINK_PATHS[type] || 'dashboard.html',
            timestamp: new Date().toISOString(),
            ...Object.fromEntries(
                Object.entries(data).map(([k, v]) => [k, String(v)])
            )
        }
    };

    try {
        const response = await admin.messaging().send(message);
        return { success: true, messageId: response };
    } catch (err) {
        const isInvalidToken = [
            'messaging/invalid-registration-token',
            'messaging/registration-token-not-registered'
        ].includes(err.code);

        return { success: false, error: err.message, invalidToken: isInvalidToken };
    }
};

// ============================================================
// MID-LEVEL: Gửi tới tất cả FCM tokens của 1 user
// (user có thể đăng nhập nhiều thiết bị)
// ============================================================
const sendToUser = async (user, payload) => {
    const tokens = (user.fcmTokens || []).filter(t => t && t.token);
    if (!tokens.length) {
        console.log(`[Push] ${user.email}: không có FCM token`);
        return { sent: 0, failed: 0 };
    }

    let sent = 0, failed = 0;
    const invalidTokenIds = [];

    for (const tokenObj of tokens) {
        const result = await sendToToken(tokenObj.token, payload);
        if (result.success) {
            sent++;
        } else {
            failed++;
            if (result.invalidToken) {
                invalidTokenIds.push(tokenObj._id || tokenObj.token);
            }
        }
    }

    // Xóa token không hợp lệ khỏi DB
    if (invalidTokenIds.length) {
        try {
            const User = require('../models/User');
            await User.findByIdAndUpdate(user._id, {
                $pull: {
                    fcmTokens: {
                        $or: [
                            { _id: { $in: invalidTokenIds } },
                            { token: { $in: invalidTokenIds } }
                        ]
                    }
                }
            });
            console.log(`[Push] Đã xóa ${invalidTokenIds.length} token hết hạn của ${user.email}`);
        } catch (e) {
            console.warn('[Push] Không xóa được token cũ:', e.message);
        }
    }

    console.log(`[Push] ${user.email}: gửi ${sent} OK, ${failed} lỗi`);
    return { sent, failed };
};

// ============================================================
// HIGH-LEVEL: Các hàm gửi theo ngữ cảnh
// ============================================================

const MILESTONE_LABEL = {
    '3d': 'còn 3 ngày',
    '1d': 'còn 1 ngày',
    '3h': 'còn 3 giờ 🚨'
};

/**
 * Push nhắc Todo deadline
 */
const pushTodoDeadline = async (user, todos, milestone) => {
    const label = MILESTONE_LABEL[milestone] || milestone;
    const names = todos.slice(0, 2).map(t => t.title).join(', ');
    const more  = todos.length > 2 ? ` +${todos.length - 2} task khác` : '';

    return sendToUser(user, {
        title: `📋 Todo List – ${label}!`,
        body:  `${todos.length} task sắp đến hạn: ${names}${more}`,
        type:  'todo',
        data:  { milestone, count: todos.length }
    });
};

/**
 * Push nhắc Weekly Planner deadline
 */
const pushPlannerDeadline = async (user, tasks, weekInfo, milestone) => {
    const label = MILESTONE_LABEL[milestone] || milestone;
    const names = tasks.slice(0, 2).map(t => t.name).join(', ');
    const more  = tasks.length > 2 ? ` +${tasks.length - 2} nhiệm vụ` : '';

    return sendToUser(user, {
        title: `📅 Weekly Planner – Tuần ${weekInfo} – ${label}!`,
        body:  `${tasks.length} nhiệm vụ sắp đến hạn: ${names}${more}`,
        type:  'planner',
        data:  { milestone, weekInfo, count: tasks.length }
    });
};

/**
 * Push nhắc Study Tracker deadline
 */
const pushTrackerDeadline = async (user, assignments, milestone) => {
    const label    = MILESTONE_LABEL[milestone] || milestone;
    const names    = assignments.slice(0, 2).map(a => `${a.title} (${a.subject})`).join(', ');
    const more     = assignments.length > 2 ? ` +${assignments.length - 2}` : '';
    const hasHeavy = assignments.some(a => (a.weight || 0) >= 30);

    return sendToUser(user, {
        title: `🎓 Study Tracker – ${label}!`,
        body:  `${assignments.length} deadline học tập: ${names}${more}${hasHeavy ? ' ⚠️ Có bài trọng số cao!' : ''}`,
        type:  'tracker',
        data:  { milestone, count: assignments.length }
    });
};

/**
 * Push nhắc Daily Routine (20:00)
 */
const pushRoutineReminder = async (user, routines, completedCount, totalCount) => {
    const pct = Math.round((completedCount / totalCount) * 100);

    return sendToUser(user, {
        title: '🗓 Daily Routine – Tổng kết ngày!',
        body:  `Còn ${routines.length} hoạt động chưa xong. Tiến độ hôm nay: ${pct}% (${completedCount}/${totalCount})`,
        type:  'routine',
        data:  { completedCount, totalCount, incomplete: routines.length }
    });
};

/**
 * Push tóm tắt buổi sáng (7:00)
 */
const pushMorningSummary = async (user, summary) => {
    const parts = [];
    if (summary.todoCount)    parts.push(`${summary.todoCount} task`);
    if (summary.plannerCount) parts.push(`${summary.plannerCount} nhiệm vụ`);
    if (summary.trackerCount) parts.push(`${summary.trackerCount} deadline học`);

    if (!parts.length) return { sent: 0, failed: 0 };

    return sendToUser(user, {
        title: '☀️ Chào buổi sáng! Deadline hôm nay:',
        body:  parts.join(' · ') + ' cần hoàn thành hôm nay.',
        type:  'system',
        data:  { ...summary }
    });
};

module.exports = {
    sendToToken,
    sendToUser,
    pushTodoDeadline,
    pushPlannerDeadline,
    pushTrackerDeadline,
    pushRoutineReminder,
    pushMorningSummary
};