/**
 * fcmController.js
 * Quản lý FCM token của user (đăng ký / xóa thiết bị)
 */

const User = require('../models/User');

// ── Đăng ký FCM token khi user login / mở app ────────────────────────────────
// POST /api/fcm/register
// Body: { token: "...", device: "android" | "ios" | "web" }
exports.registerToken = async (req, res) => {
    try {
        const { token, device = 'android' } = req.body;

        if (!token || token.trim().length < 10) {
            return res.status(400).json({ success: false, message: 'FCM token không hợp lệ' });
        }

        const user = await User.findById(req.user._id);

        // Nếu token đã tồn tại → cập nhật device, không thêm duplicate
        const existing = user.fcmTokens.find(t => t.token === token);
        if (existing) {
            existing.device    = device;
            existing.createdAt = new Date();
        } else {
            // Giới hạn tối đa 5 thiết bị / user
            if (user.fcmTokens.length >= 5) {
                // Xóa token cũ nhất
                user.fcmTokens.sort((a, b) => a.createdAt - b.createdAt);
                user.fcmTokens.shift();
            }
            user.fcmTokens.push({ token, device });
        }

        await user.save();

        res.json({
            success: true,
            message: 'FCM token đã được đăng ký',
            data: { deviceCount: user.fcmTokens.length }
        });
    } catch (err) {
        console.error('registerToken error:', err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// ── Xóa FCM token khi user logout khỏi thiết bị ─────────────────────────────
// DELETE /api/fcm/token
// Body: { token: "..." }
exports.removeToken = async (req, res) => {
    try {
        const { token } = req.body;
        if (!token) return res.status(400).json({ success: false, message: 'token bắt buộc' });

        await User.findByIdAndUpdate(req.user._id, {
            $pull: { fcmTokens: { token } }
        });

        res.json({ success: true, message: 'Token đã được xóa' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ── Xóa tất cả FCM token (logout tất cả thiết bị) ────────────────────────────
// DELETE /api/fcm/all-tokens
exports.removeAllTokens = async (req, res) => {
    try {
        await User.findByIdAndUpdate(req.user._id, { $set: { fcmTokens: [] } });
        res.json({ success: true, message: 'Đã xóa tất cả token' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ── Lấy danh sách thiết bị đã đăng ký ────────────────────────────────────────
// GET /api/fcm/devices
exports.getDevices = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).select('fcmTokens');
        const devices = (user.fcmTokens || []).map(t => ({
            device:    t.device,
            tokenHint: t.token.slice(0, 20) + '...',
            createdAt: t.createdAt
        }));
        res.json({ success: true, data: devices });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

module.exports = exports;