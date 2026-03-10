const nodemailer = require('nodemailer');

// ============================================
// EMAIL TRANSPORTER
// ============================================
const createTransporter = () => {
    return nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.GMAIL_USER,
            pass: process.env.GMAIL_APP_PASSWORD
        }
    });
};

// ============================================
// BASE LAYOUT
// ============================================
const baseLayout = (headerColor, headerIcon, headerTitle, headerSub, body) => `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>TimeSkill – ${headerTitle}</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{font-family:'Segoe UI',Arial,sans-serif;background:#f0f2f5;color:#1f2937}
    .wrap{max-width:600px;margin:30px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.10)}
    .hdr{background:${headerColor};padding:32px 40px 26px;text-align:center}
    .hdr-icon{font-size:2.6rem;margin-bottom:8px}
    .hdr-title{font-size:1.7rem;font-weight:800;color:#fff;letter-spacing:-.5px}
    .hdr-sub{color:rgba(255,255,255,.8);font-size:.9rem;margin-top:5px}
    .bdy{padding:36px 40px}
    .greeting{font-size:1rem;color:#374151;margin-bottom:22px}
    /* Alert box */
    .alert{border-radius:12px;padding:18px 22px;margin-bottom:22px;display:flex;align-items:flex-start;gap:14px}
    .alert-red   {background:#fff1f2;border-left:5px solid #ef4444}
    .alert-orange{background:#fff7ed;border-left:5px solid #f97316}
    .alert-yellow{background:#fffbeb;border-left:5px solid #f59e0b}
    .alert-blue  {background:#eff6ff;border-left:5px solid #3b82f6}
    .alert-icon{font-size:1.9rem;flex-shrink:0;line-height:1}
    .alert-body h3{font-size:.95rem;font-weight:700;margin-bottom:4px}
    .alert-red    .alert-body h3{color:#b91c1c}
    .alert-orange .alert-body h3{color:#c2410c}
    .alert-yellow .alert-body h3{color:#92400e}
    .alert-blue   .alert-body h3{color:#1e40af}
    .alert-body p{font-size:.85rem;line-height:1.55;margin:0}
    .alert-red    .alert-body p{color:#991b1b}
    .alert-orange .alert-body p{color:#9a3412}
    .alert-yellow .alert-body p{color:#78350f}
    .alert-blue   .alert-body p{color:#1e3a8a}
    /* Card */
    .card{background:#f9fafb;border:1px solid #e5e7eb;border-radius:12px;padding:20px 24px;margin-bottom:20px}
    .card-label{font-size:.7rem;text-transform:uppercase;letter-spacing:1.2px;color:#9ca3af;font-weight:600;margin-bottom:14px}
    /* Task rows */
    .task{display:flex;justify-content:space-between;align-items:flex-start;padding:11px 0;border-bottom:1px solid #f3f4f6;gap:12px}
    .task:last-child{border-bottom:none;padding-bottom:0}
    .task-info{flex:1;min-width:0}
    .task-name{font-weight:600;font-size:.9rem;color:#111827;margin-bottom:3px}
    .task-meta{font-size:.76rem;color:#6b7280;line-height:1.5}
    .badge{font-size:.7rem;font-weight:700;padding:4px 10px;border-radius:20px;white-space:nowrap;flex-shrink:0;margin-top:2px}
    .b-red   {background:#fee2e2;color:#dc2626}
    .b-orange{background:#ffedd5;color:#c2410c}
    .b-yellow{background:#fef9c3;color:#a16207}
    .b-blue  {background:#dbeafe;color:#1d4ed8}
    .b-green {background:#dcfce7;color:#15803d}
    .b-purple{background:#f3e8ff;color:#7e22ce}
    .b-gray  {background:#f3f4f6;color:#4b5563}
    /* Milestone bar */
    .milestone{display:flex;align-items:center;gap:10px;background:#f8faff;border:1px solid #dde4ff;border-radius:10px;padding:12px 16px;margin-bottom:20px}
    .milestone-dot{width:12px;height:12px;border-radius:50%;flex-shrink:0}
    .ms-red   {background:#ef4444}
    .ms-orange{background:#f97316}
    .ms-yellow{background:#f59e0b}
    .milestone p{font-size:.82rem;color:#374151;margin:0}
    .milestone strong{font-weight:700}
    /* CTA */
    .cta{display:block;width:fit-content;margin:26px auto 0;padding:13px 38px;background:${headerColor};color:#fff!important;text-decoration:none;border-radius:30px;font-weight:700;font-size:.92rem}
    /* Tip */
    .tip{background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:14px 18px;margin-top:18px}
    .tip p{font-size:.83rem;color:#166534;line-height:1.6;margin:0}
    /* Divider */
    .div{height:1px;background:#f3f4f6;margin:20px 0}
    /* Footer */
    .ftr{background:#f9fafb;padding:22px 40px;text-align:center;border-top:1px solid #e5e7eb}
    .ftr p{font-size:.75rem;color:#9ca3af;line-height:1.9}
    .ftr a{color:#667eea;text-decoration:none}
    @media(max-width:600px){.bdy,.hdr{padding:24px 18px}.ftr{padding:18px}}
  </style>
</head>
<body>
<div class="wrap">
  <div class="hdr">
    <div class="hdr-icon">${headerIcon}</div>
    <div class="hdr-title">${headerTitle}</div>
    <div class="hdr-sub">${headerSub}</div>
  </div>
  ${body}
  <div class="ftr">
    <p>Email tự động từ <strong>TimeSkill</strong> – Hệ thống quản lý thời gian cho sinh viên.</p>
    <p><a href="#">Hủy thông báo</a> &nbsp;·&nbsp; <a href="#">Cài đặt thông báo</a></p>
  </div>
</div>
</body>
</html>`;

// ── Helpers ────────────────────────────────────────────────────────────────────

const renderTasks = (tasks) => tasks.map(t => `
<div class="task">
  <div class="task-info">
    <div class="task-name">${t.name}</div>
    <div class="task-meta">${t.meta}</div>
  </div>
  <span class="badge ${t.bc}">${t.bt}</span>
</div>`).join('');

// Trả về { alertClass, alertIcon, milestoneClass, milestoneText, urgencyText } theo mốc
const milestoneConfig = (milestone) => ({
    '3d': {
        alertClass: 'alert-blue',
        alertIcon: '📌',
        msClass: 'ms-yellow',
        subjectPrefix: '📌 Nhắc sớm (3 ngày)',
        timeLabel: 'còn 3 ngày',
        urgency: 'Bạn còn khá nhiều thời gian – hãy lên kế hoạch và bắt đầu sớm để tránh căng thẳng.'
    },
    '1d': {
        alertClass: 'alert-orange',
        alertIcon: '⏰',
        msClass: 'ms-orange',
        subjectPrefix: '⏰ Nhắc nhở (ngày mai)',
        timeLabel: 'còn 1 ngày',
        urgency: 'Deadline là ngày mai! Hãy ưu tiên hoàn thành hôm nay để có thời gian kiểm tra lại.'
    },
    '3h': {
        alertClass: 'alert-red',
        alertIcon: '🚨',
        msClass: 'ms-red',
        subjectPrefix: '🚨 Gấp (còn 3 giờ)',
        timeLabel: 'còn 3 giờ',
        urgency: 'Chỉ còn 3 giờ! Tập trung hoàn thành ngay bây giờ – đừng để trễ deadline.'
    }
})[milestone];

const priorityBadge = (p) => ({
    high:   { bc: 'b-red',    bt: '🔴 Cao' },
    medium: { bc: 'b-yellow', bt: '🟡 TB' },
    low:    { bc: 'b-blue',   bt: '🔵 Thấp' },
    urgent: { bc: 'b-red',    bt: '🔴 Khẩn' },
    normal: { bc: 'b-yellow', bt: '🟡 Bình thường' }
})[p] || { bc: 'b-yellow', bt: '🟡 TB' };

// ============================================================================
// TEMPLATE 1 – TODO LIST
// Màu: tím-xanh (primary brand)
// ============================================================================
const todoDeadlineEmail = ({ username, tasks, milestone }) => {
    const cfg = milestoneConfig(milestone);

    const rows = renderTasks(tasks.map(t => ({
        name: t.title,
        meta: `📅 Hạn: <strong>${t.dueDateFormatted}</strong>${t.dueTime ? ' lúc ' + t.dueTime : ''}${t.category ? ' &nbsp;·&nbsp; 📂 ' + t.category : ''}${t.estimatedTime ? ' &nbsp;·&nbsp; ⏱ ~' + t.estimatedTime + ' phút' : ''}`,
        ...priorityBadge(t.priority)
    })));

    const body = `
<div class="bdy">
  <p class="greeting">Xin chào <strong>${username}</strong> 👋,</p>
  <div class="alert ${cfg.alertClass}">
    <div class="alert-icon">${cfg.alertIcon}</div>
    <div class="alert-body">
      <h3>📋 Todo List: ${tasks.length} task đến hạn – ${cfg.timeLabel}!</h3>
      <p>${cfg.urgency}</p>
    </div>
  </div>
  <div class="card">
    <div class="card-label">📋 Danh sách task cần hoàn thành</div>
    ${rows}
  </div>
  <div class="tip">
    <p>💡 <strong>Gợi ý:</strong> Làm task <strong>ưu tiên Cao</strong> trước, rồi mới đến Trung bình và Thấp. Đánh dấu ✅ hoàn thành trong TimeSkill để hệ thống không nhắc lại.</p>
  </div>
  <a href="#" class="cta">📱 Mở TimeSkill – Todo List</a>
</div>`;

    return {
        subject: `${cfg.subjectPrefix}: ${tasks.length} task trong Todo List – TimeSkill`,
        html: baseLayout(
            'linear-gradient(135deg,#667eea 0%,#764ba2 100%)',
            '✅', 'Todo List', `Nhắc deadline – ${cfg.timeLabel}`,
            body
        )
    };
};

// ============================================================================
// TEMPLATE 2 – WEEKLY PLANNER
// Màu: xanh lá (lịch / kế hoạch)
// ============================================================================
const plannerDeadlineEmail = ({ username, tasks, weekInfo, milestone }) => {
    const cfg = milestoneConfig(milestone);

    const rows = renderTasks(tasks.map(t => ({
        name: t.name,
        meta: `📅 Hạn: <strong>${t.dueDateFormatted}</strong>${t.scheduledTime ? ' lúc ' + t.scheduledTime : ''}${t.category ? ' &nbsp;·&nbsp; 📂 ' + t.category : ''}${t.estimatedTime ? ' &nbsp;·&nbsp; ⏱ ~' + t.estimatedTime + 'h' : ''}`,
        ...priorityBadge(t.priority === 'urgent' ? 'urgent' : t.priority === 'low' ? 'low' : 'normal')
    })));

    const body = `
<div class="bdy">
  <p class="greeting">Xin chào <strong>${username}</strong> 👋,</p>
  <div class="alert ${cfg.alertClass}">
    <div class="alert-icon">${cfg.alertIcon}</div>
    <div class="alert-body">
      <h3>📅 Weekly Planner – Tuần ${weekInfo}: ${tasks.length} nhiệm vụ đến hạn – ${cfg.timeLabel}!</h3>
      <p>${cfg.urgency}</p>
    </div>
  </div>
  <div class="card">
    <div class="card-label">📅 Nhiệm vụ trong kế hoạch tuần ${weekInfo}</div>
    ${rows}
  </div>
  <div class="tip">
    <p>💡 <strong>Gợi ý:</strong> Xem lại tiến độ từng nhiệm vụ trong tuần. Nếu chưa kịp hoàn thành, hãy điều chỉnh kế hoạch và tự đánh giá cuối tuần để rút kinh nghiệm.</p>
  </div>
  <a href="#" class="cta">📅 Xem Weekly Planner</a>
</div>`;

    return {
        subject: `${cfg.subjectPrefix}: ${tasks.length} nhiệm vụ tuần ${weekInfo} – TimeSkill`,
        html: baseLayout(
            'linear-gradient(135deg,#10b981 0%,#059669 100%)',
            '📅', 'Weekly Planner', `Tuần ${weekInfo} – Nhắc deadline – ${cfg.timeLabel}`,
            body
        )
    };
};

// ============================================================================
// TEMPLATE 3 – STUDY TRACKER
// Màu: cam-đỏ (học thuật / điểm số)
// ============================================================================
const trackerDeadlineEmail = ({ username, assignments, milestone }) => {
    const cfg = milestoneConfig(milestone);

    const rows = renderTasks(assignments.map(a => {
        const typeLabel = {
            assignment: '📝 Bài tập', midterm: '📖 Giữa kỳ',
            final: '🎓 Cuối kỳ', quiz: '❓ Quiz',
            project: '💡 Project', participation: '🙋 Chuyên cần'
        }[a.type] || '📄 Bài';

        return {
            name: a.title,
            meta: `📚 <strong>${a.subject}</strong> &nbsp;·&nbsp; ${typeLabel} &nbsp;·&nbsp; 📅 ${a.dueDateFormatted}${a.weight ? ' &nbsp;·&nbsp; ⚖️ ' + a.weight + '%' : ''}`,
            ...priorityBadge(a.priority)
        };
    }));

    // Highlight bài có weight cao
    const highWeightCount = assignments.filter(a => (a.weight || 0) >= 30).length;
    const weightNote = highWeightCount > 0
        ? `<p style="margin-top:10px;font-size:.82rem;color:#dc2626;font-weight:600">⚠️ Có ${highWeightCount} bài có trọng số ≥ 30% – ảnh hưởng lớn đến GPA!</p>`
        : '';

    const body = `
<div class="bdy">
  <p class="greeting">Xin chào <strong>${username}</strong> 👋,</p>
  <div class="alert ${cfg.alertClass}">
    <div class="alert-icon">${cfg.alertIcon}</div>
    <div class="alert-body">
      <h3>🎓 Study Tracker: ${assignments.length} deadline học tập – ${cfg.timeLabel}!</h3>
      <p>${cfg.urgency}</p>
    </div>
  </div>
  <div class="card">
    <div class="card-label">🎓 Bài tập &amp; Kiểm tra cần nộp</div>
    ${rows}
    ${weightNote}
  </div>
  <div class="tip">
    <p>💡 <strong>Chiến lược:</strong> Ưu tiên bài có <strong>trọng số cao</strong> trước. Nộp bài sớm ít nhất 30 phút để tránh sự cố kỹ thuật. Cập nhật điểm vào Study Tracker sau khi có kết quả.</p>
  </div>
  <a href="#" class="cta">🎓 Xem Study Tracker</a>
</div>`;

    return {
        subject: `${cfg.subjectPrefix}: ${assignments.length} deadline học tập – TimeSkill`,
        html: baseLayout(
            'linear-gradient(135deg,#f59e0b 0%,#d97706 100%)',
            '🎓', 'Study Tracker', `Nhắc deadline học tập – ${cfg.timeLabel}`,
            body
        )
    };
};

// ============================================================================
// TEMPLATE 4 – DAILY ROUTINE  (chỉ gửi 1 lần lúc 20:00, không theo milestone)
// Màu: xanh dương (sinh hoạt hàng ngày)
// ============================================================================
const routineReminderEmail = ({ username, routines, date, completedCount, totalCount }) => {
    const catLabel = {
        study: '📖 Học', exercise: '💪 Tập', meal: '🍽 Ăn',
        sleep: '😴 Ngủ', work: '💼 Làm việc', leisure: '🎯 Giải trí',
        social: '👥 Giao tiếp', other: '📌 Khác'
    };

    const rows = renderTasks(routines.map(r => ({
        name: r.activity,
        meta: `🕐 <strong>${r.time}</strong>${r.duration ? ' &nbsp;·&nbsp; ⏱ ' + r.duration + ' phút' : ''}`,
        bc: 'b-blue',
        bt: catLabel[r.category] || '📌 Khác'
    })));

    const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
    const barColor = pct >= 70 ? '#10b981' : pct >= 40 ? '#f59e0b' : '#ef4444';

    const progressBar = `
<div style="margin-bottom:20px">
  <div style="display:flex;justify-content:space-between;margin-bottom:6px">
    <span style="font-size:.8rem;color:#6b7280;font-weight:600">Tiến độ hôm nay</span>
    <span style="font-size:.8rem;font-weight:700;color:${barColor}">${completedCount}/${totalCount} hoạt động (${pct}%)</span>
  </div>
  <div style="background:#e5e7eb;border-radius:99px;height:10px;overflow:hidden">
    <div style="background:${barColor};width:${pct}%;height:100%;border-radius:99px;transition:width .3s"></div>
  </div>
</div>`;

    const body = `
<div class="bdy">
  <p class="greeting">Xin chào <strong>${username}</strong> 👋,</p>
  <div class="alert alert-blue">
    <div class="alert-icon">🌙</div>
    <div class="alert-body">
      <h3>🗓 Daily Routine (${date}): Còn ${routines.length} hoạt động chưa hoàn thành!</h3>
      <p>Hôm nay sắp kết thúc rồi – hãy hoàn thành nốt để giữ vững streak và nhận XP thưởng nhé.</p>
    </div>
  </div>
  ${progressBar}
  <div class="card">
    <div class="card-label">🗓 Hoạt động chưa đánh dấu hoàn thành</div>
    ${rows}
  </div>
  <div class="tip">
    <p>💡 <strong>Duy trì streak:</strong> Mỗi ngày hoàn thành đủ lịch sinh hoạt giúp bạn tăng streak liên tiếp và nhận thêm XP. Đừng để đứt chuỗi!</p>
  </div>
  <a href="#" class="cta">🗓 Xem Daily Routine</a>
</div>`;

    return {
        subject: `🗓 Nhắc nhở Daily Routine (${date}): còn ${routines.length} hoạt động chưa xong – TimeSkill`,
        html: baseLayout(
            'linear-gradient(135deg,#3b82f6 0%,#1d4ed8 100%)',
            '🗓', 'Daily Routine', `Tổng kết ngày ${date}`,
            body
        )
    };
};

// ============================================
// SEND EMAIL
// ============================================
const sendEmail = async ({ to, subject, html }) => {
    if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
        console.warn('⚠️  Email chưa cấu hình. Thêm GMAIL_USER và GMAIL_APP_PASSWORD vào .env');
        return { success: false, message: 'Email not configured' };
    }
    try {
        const transporter = createTransporter();
        const info = await transporter.sendMail({
            from: `"TimeSkill 📚" <${process.env.GMAIL_USER}>`,
            to, subject, html
        });
        console.log(`✅ Email → ${to} | ${info.messageId}`);
        return { success: true, messageId: info.messageId };
    } catch (err) {
        console.error(`❌ Lỗi email → ${to}:`, err.message);
        return { success: false, error: err.message };
    }
};

// ── High-level senders ────────────────────────────────────────────────────────

const sendTodoDeadlineEmail = async (user, todos, milestone) => {
    const { subject, html } = todoDeadlineEmail({
        username: user.fullName || user.username,
        tasks: todos, milestone
    });
    return sendEmail({ to: user.email, subject, html });
};

const sendPlannerDeadlineEmail = async (user, tasks, weekInfo, milestone) => {
    const { subject, html } = plannerDeadlineEmail({
        username: user.fullName || user.username,
        tasks, weekInfo, milestone
    });
    return sendEmail({ to: user.email, subject, html });
};

const sendTrackerDeadlineEmail = async (user, assignments, milestone) => {
    const { subject, html } = trackerDeadlineEmail({
        username: user.fullName || user.username,
        assignments, milestone
    });
    return sendEmail({ to: user.email, subject, html });
};

const sendRoutineReminderEmail = async (user, routines, date, completedCount, totalCount) => {
    const { subject, html } = routineReminderEmail({
        username: user.fullName || user.username,
        routines, date, completedCount, totalCount
    });
    return sendEmail({ to: user.email, subject, html });
};

module.exports = {
    sendEmail,
    sendTodoDeadlineEmail,
    sendPlannerDeadlineEmail,
    sendTrackerDeadlineEmail,
    sendRoutineReminderEmail
};