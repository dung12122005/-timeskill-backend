/**
 * deadlineNotificationService.js
 * Kiểm tra deadline và gửi ĐỒNG THỜI email + push notification
 *
 * 3 mốc nhắc deadline:
 *   • 3 ngày (72h)  – nhắc sớm
 *   • 1 ngày (24h)  – nhắc gấp
 *   • 3 giờ         – cảnh báo khẩn
 *
 * + Tóm tắt buổi sáng 7:00  (push only)
 * + Daily Routine 20:00      (email + push)
 *
 * Chống spam: mỗi (user × item × milestone) chỉ gửi 1 lần
 */

const Todo         = require('../models/Todo');
const WeeklyPlan   = require('../models/WeeklyPlan');
const StudyTracker = require('../models/StudyTracker');
const DailyRoutine = require('../models/DailyRoutine');
const User         = require('../models/User');
const Notification = require('../models/Notification');

const {
    sendTodoDeadlineEmail,
    sendPlannerDeadlineEmail,
    sendTrackerDeadlineEmail,
    sendRoutineReminderEmail
} = require('./emailService');

const {
    pushTodoDeadline,
    pushPlannerDeadline,
    pushTrackerDeadline,
    pushRoutineReminder,
    pushMorningSummary
} = require('./pushNotificationService');

// ── Helpers ───────────────────────────────────────────────────────────────────

const formatViDate = (date) => {
    const d = new Date(date);
    return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
};

const hoursUntil = (date) => (new Date(date) - new Date()) / 3600000;

// Kiểm tra deadline có nằm trong cửa sổ ±30 phút của mốc không
const inWindow = (deadline, targetHours, bufMin = 30) => {
    const h = hoursUntil(deadline);
    const b = bufMin / 60;
    return h >= (targetHours - b) && h <= (targetHours + b);
};

const emailEnabled = (user) => user?.preferences?.notifications?.email !== false;
const pushEnabled  = (user) => user?.preferences?.notifications?.push  !== false;

// ── 3 mốc nhắc ───────────────────────────────────────────────────────────────
const MILESTONES = [
    { key: '3d', hours: 72 },
    { key: '1d', hours: 24 },
    { key: '3h', hours:  3 }
];

// ── Anti-spam helpers ─────────────────────────────────────────────────────────
const hasNotifSent = async (userId, key) => {
    try {
        return !!(await Notification.findOne({
            user: userId,
            type: 'task_reminder',
            'data.notifKey': key
        }));
    } catch { return false; }
};

const markNotifSent = async (userId, key, meta = {}) => {
    try {
        await Notification.create({
            user: userId, type: 'task_reminder',
            title: '[internal] notification sent',
            message: key,
            data: { notifKey: key, ...meta },
            isRead: true, priority: 'low'
        });
    } catch (e) { console.warn('markNotifSent:', e.message); }
};

// ── Gửi đồng thời email + push, bắt lỗi riêng từng kênh ─────────────────────
const sendBoth = async ({ emailFn, pushFn, label }) => {
    const results = await Promise.allSettled([
        emailFn ? emailFn() : Promise.resolve({ success: true }),
        pushFn  ? pushFn()  : Promise.resolve({ sent: 0 })
    ]);
    const [emailR, pushR] = results;
    const emailOK = emailR.status === 'fulfilled' && emailR.value?.success;
    const pushOK  = pushR.status  === 'fulfilled' && (pushR.value?.sent || 0) > 0;
    console.log(`    [${label}] email=${emailOK ? '✅' : '❌'}  push=${pushOK ? '✅' : '❌'}`);
    return emailOK || pushOK;
};

// ============================================================
// 1. TODO LIST
// ============================================================
const checkTodoDeadlines = async () => {
    console.log('📋 Todo deadlines...');
    let sent = 0;

    const cutoff = new Date(Date.now() + 73 * 3600000);
    const todos = await Todo.find({
        completed: false,
        status: { $ne: 'completed' },
        dueDate: { $gte: new Date(), $lte: cutoff }
    }).populate('user', 'email fullName username preferences fcmTokens');

    const byUser = {};
    for (const t of todos) {
        if (!t.user) continue;
        const uid = t.user._id.toString();
        if (!byUser[uid]) byUser[uid] = { user: t.user, todos: [] };
        byUser[uid].todos.push(t);
    }

    for (const { user, todos: uTodos } of Object.values(byUser)) {
        for (const ms of MILESTONES) {
            const due = uTodos.filter(t => inWindow(t.dueDate, ms.hours));
            if (!due.length) continue;

            const key = `todo:${user._id}:${ms.key}:${due.map(t=>t._id).sort().join(',')}`;
            if (await hasNotifSent(user._id, key)) continue;

            const fmt = due.map(t => ({ ...t.toObject(), dueDateFormatted: formatViDate(t.dueDate) }));

            const ok = await sendBoth({
                emailFn: emailEnabled(user) ? () => sendTodoDeadlineEmail(user, fmt, ms.key) : null,
                pushFn:  pushEnabled(user)  ? () => pushTodoDeadline(user, fmt, ms.key)      : null,
                label: `Todo ${ms.key} → ${user.email}`
            });

            if (ok) { await markNotifSent(user._id, key, { type: 'todo', milestone: ms.key }); sent++; }
        }
    }
    console.log(`📋 Todo: ${sent} nhóm thông báo`);
    return sent;
};

// ============================================================
// 2. WEEKLY PLANNER
// ✅ FIX: status 'active' → $in ['in-progress', 'active', 'reviewed']
//         vì plannerController tạo plan với status 'in-progress'
// ============================================================
const checkPlannerDeadlines = async () => {
    console.log('📅 Planner deadlines...');
    let sent = 0;

    const cutoff = new Date(Date.now() + 73 * 3600000);
    const plans = await WeeklyPlan.find({
        // ✅ FIX: chấp nhận tất cả status chưa kết thúc
        status: { $in: ['in-progress', 'active'] },
        weekEndDate: { $gte: new Date() }
    }).populate('user', 'email fullName username preferences fcmTokens');

    for (const plan of plans) {
        if (!plan.user) continue;
        const { user } = plan;
        const weekInfo = `${plan.weekNumber}/${plan.year}`;

        const pending = (plan.tasks || []).filter(t =>
            !t.completed && t.dueDate &&
            new Date(t.dueDate) >= new Date() &&
            new Date(t.dueDate) <= cutoff
        );
        if (!pending.length) continue;

        for (const ms of MILESTONES) {
            const due = pending.filter(t => inWindow(t.dueDate, ms.hours));
            if (!due.length) continue;

            const key = `planner:${user._id}:${plan._id}:${ms.key}:${due.map(t=>t._id).sort().join(',')}`;
            if (await hasNotifSent(user._id, key)) continue;

            const fmt = due.map(t => ({ ...(t.toObject ? t.toObject() : t), dueDateFormatted: formatViDate(t.dueDate) }));

            const ok = await sendBoth({
                emailFn: emailEnabled(user) ? () => sendPlannerDeadlineEmail(user, fmt, weekInfo, ms.key) : null,
                pushFn:  pushEnabled(user)  ? () => pushPlannerDeadline(user, fmt, weekInfo, ms.key)      : null,
                label: `Planner ${ms.key} → ${user.email}`
            });

            if (ok) { await markNotifSent(user._id, key, { type: 'planner', milestone: ms.key }); sent++; }
        }
    }
    console.log(`📅 Planner: ${sent} nhóm thông báo`);
    return sent;
};

// ============================================================
// 3. STUDY TRACKER
// ✅ FIX: thêm .populate('user', ...) để lấy được email/fcmTokens
// ============================================================
const checkTrackerDeadlines = async () => {
    console.log('🎓 Tracker deadlines...');
    let sent = 0;

    const cutoff = new Date(Date.now() + 73 * 3600000);

    // ✅ FIX: thêm populate user
    const trackers = await StudyTracker.find({})
        .populate('user', 'email fullName username preferences fcmTokens');

    for (const tracker of trackers) {
        if (!tracker.user) continue;
        const { user } = tracker;

        const pending = (tracker.assignments || []).filter(a =>
            a.status !== 'completed' && a.dueDate &&
            new Date(a.dueDate) >= new Date() &&
            new Date(a.dueDate) <= cutoff
        );
        if (!pending.length) continue;

        for (const ms of MILESTONES) {
            const due = pending.filter(a => inWindow(a.dueDate, ms.hours));
            if (!due.length) continue;

            const key = `tracker:${user._id}:${ms.key}:${due.map(a=>a._id).sort().join(',')}`;
            if (await hasNotifSent(user._id, key)) continue;

            const fmt = due.map(a => ({ ...(a.toObject ? a.toObject() : a), dueDateFormatted: formatViDate(a.dueDate) }));

            const ok = await sendBoth({
                emailFn: emailEnabled(user) ? () => sendTrackerDeadlineEmail(user, fmt, ms.key)  : null,
                pushFn:  pushEnabled(user)  ? () => pushTrackerDeadline(user, fmt, ms.key)        : null,
                label: `Tracker ${ms.key} → ${user.email}`
            });

            if (ok) { await markNotifSent(user._id, key, { type: 'tracker', milestone: ms.key }); sent++; }
        }
    }
    console.log(`🎓 Tracker: ${sent} nhóm thông báo`);
    return sent;
};

// ============================================================
// 4. DAILY ROUTINE (20:00 – email + push)
// ============================================================
const checkRoutineReminders = async () => {
    console.log('🗓 Routine reminders...');
    let sent = 0;

    const now = new Date();
    if (now.getHours() !== 20) { console.log('🗓 Chưa 20:00, bỏ qua'); return 0; }

    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd   = new Date(todayStart.getTime() + 86400000);

    const routines = await DailyRoutine.find({
        date: { $gte: todayStart, $lt: todayEnd }
    }).populate('user', 'email fullName username preferences fcmTokens');

    for (const routine of routines) {
        if (!routine.user) continue;
        const { user } = routine;

        const incomplete = (routine.routines || []).filter(r => !r.completed);
        if (!incomplete.length) continue;

        const dateKey  = todayStart.toISOString().split('T')[0];
        const key      = `routine:${user._id}:${dateKey}:20h`;
        if (await hasNotifSent(user._id, key)) continue;

        const total     = (routine.routines || []).length;
        const completed = total - incomplete.length;
        const dateFmt   = `${String(now.getDate()).padStart(2,'0')}/${String(now.getMonth()+1).padStart(2,'0')}/${now.getFullYear()}`;

        const ok = await sendBoth({
            emailFn: emailEnabled(user) ? () => sendRoutineReminderEmail(user, incomplete, dateFmt, completed, total) : null,
            pushFn:  pushEnabled(user)  ? () => pushRoutineReminder(user, incomplete, completed, total)               : null,
            label: `Routine → ${user.email}`
        });

        if (ok) { await markNotifSent(user._id, key, { type: 'routine', date: dateKey }); sent++; }
    }
    console.log(`🗓 Routine: ${sent} thông báo`);
    return sent;
};

// ============================================================
// 5. MORNING SUMMARY (7:00 – push only)
// ✅ FIX: planner query dùng $in để khớp status thực tế
// ============================================================
const sendMorningSummary = async () => {
    console.log('☀️ Morning summary push...');
    let sent = 0;

    const now        = new Date();
    if (now.getHours() !== 7) { console.log('☀️ Chưa 7:00, bỏ qua'); return 0; }

    const todayEnd   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const users = await User.find({ 'fcmTokens.0': { $exists: true } })
        .select('email fullName username preferences fcmTokens');

    for (const user of users) {
        if (!pushEnabled(user)) continue;

        const dateKey = todayStart.toISOString().split('T')[0];
        const key     = `morning:${user._id}:${dateKey}`;
        if (await hasNotifSent(user._id, key)) continue;

        // Đếm deadline hôm nay
        const [todoCount, trackerObj] = await Promise.all([
            Todo.countDocuments({
                user: user._id, completed: false,
                dueDate: { $gte: todayStart, $lte: todayEnd }
            }),
            StudyTracker.findOne({ user: user._id })
        ]);

        let plannerCount = 0, trackerCount = 0;

        // ✅ FIX: Planner tasks hôm nay - dùng $in cho status
        const todayPlan = await WeeklyPlan.findOne({
            user: user._id,
            status: { $in: ['in-progress', 'active'] },
            weekStartDate: { $lte: now },
            weekEndDate:   { $gte: now }
        });
        if (todayPlan) {
            plannerCount = (todayPlan.tasks || []).filter(t =>
                !t.completed && t.dueDate &&
                new Date(t.dueDate) >= todayStart &&
                new Date(t.dueDate) <= todayEnd
            ).length;
        }

        // Tracker assignments hôm nay
        if (trackerObj) {
            trackerCount = (trackerObj.assignments || []).filter(a =>
                a.status !== 'completed' && a.dueDate &&
                new Date(a.dueDate) >= todayStart &&
                new Date(a.dueDate) <= todayEnd
            ).length;
        }

        if (!todoCount && !plannerCount && !trackerCount) continue;

        const result = await pushMorningSummary(user, { todoCount, plannerCount, trackerCount });
        if (result.sent > 0) {
            await markNotifSent(user._id, key, { type: 'morning', date: dateKey });
            sent++;
            console.log(`  ✅ Morning push → ${user.email}`);
        }
    }
    console.log(`☀️ Morning: ${sent} push`);
    return sent;
};

// ============================================================
// MAIN RUNNER
// ============================================================
const runDeadlineCheck = async () => {
    console.log('\n🔔 ========== DEADLINE CHECK ==========');
    console.log(`   ${new Date().toLocaleString('vi-VN')}`);
    console.log('=======================================');

    let total = 0;
    const run = async (fn, name) => {
        try { total += await fn(); }
        catch (e) { console.error(`❌ ${name}:`, e.message); }
    };

    await run(checkTodoDeadlines,    'Todo');
    await run(checkPlannerDeadlines, 'Planner');
    await run(checkTrackerDeadlines, 'Tracker');
    await run(checkRoutineReminders, 'Routine');
    await run(sendMorningSummary,    'Morning');

    console.log(`\n✅ Xong! Tổng: ${total} nhóm thông báo`);
    console.log('=======================================\n');
    return total;
};

module.exports = {
    runDeadlineCheck,
    checkTodoDeadlines,
    checkPlannerDeadlines,
    checkTrackerDeadlines,
    checkRoutineReminders,
    sendMorningSummary
};