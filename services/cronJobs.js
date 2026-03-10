/**
 * cronJobs.js – Lịch chạy tự động
 *
 * Giờ  | Job
 * ─────┼────────────────────────────────────────────────────
 * :00  | Kiểm tra deadline Todo/Planner/Tracker → email+push
 * 7:00 | Tóm tắt deadline hôm nay               → push only
 * 20:00| Daily Routine chưa xong                → email+push
 */

const cron = require('node-cron');
const {
    runDeadlineCheck,
    checkRoutineReminders,
    sendMorningSummary
} = require('./deadlineNotificationService');

let isRunning = false;

const safeRun = async (fn, name) => {
    if (isRunning) { console.log(`⏭ Skip [${name}]`); return; }
    isRunning = true;
    try { await fn(); }
    catch (e) { console.error(`❌ Cron [${name}]:`, e.message); }
    finally { isRunning = false; }
};

const startAllCronJobs = () => {
    console.log('\n📅 Khởi động Cron Jobs...');

    // Mỗi giờ: check deadline 3 mốc (email + push)
    cron.schedule('0 * * * *', () => safeRun(runDeadlineCheck, 'hourly'),
        { timezone: 'Asia/Ho_Chi_Minh' });
    console.log('✅ Cron: deadline check MỖI GIỜ');

    // 7:00 sáng: push tóm tắt deadline hôm nay
    cron.schedule('0 7 * * *', () => safeRun(sendMorningSummary, 'morning'),
        { timezone: 'Asia/Ho_Chi_Minh' });
    console.log('✅ Cron: morning summary lúc 07:00');

    // 20:00 tối: nhắc Daily Routine
    cron.schedule('0 20 * * *', () => safeRun(checkRoutineReminders, 'routine'),
        { timezone: 'Asia/Ho_Chi_Minh' });
    console.log('✅ Cron: Daily Routine lúc 20:00');

    console.log('🚀 Tất cả Cron Jobs đã sẵn sàng!\n');
};

const triggerManualCheck = async () => runDeadlineCheck();

module.exports = { startAllCronJobs, triggerManualCheck };