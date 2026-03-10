const mongoose = require('mongoose');

const friendSchema = new mongoose.Schema({
    user:        { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    friend:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status:      { type: String, enum: ['pending', 'accepted', 'blocked'], default: 'pending' },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt:   { type: Date, default: Date.now },
    acceptedAt:  { type: Date }
}, { timestamps: true });

friendSchema.index({ user: 1, friend: 1 }, { unique: true });
friendSchema.index({ user: 1, status: 1 });
friendSchema.index({ friend: 1, status: 1 });

// ✅ FIX: Thêm guard `if (!this.isNew) return next()`
//         Trước đây hook chạy cả khi UPDATE (pending→accepted) → crash do tìm thấy chính nó
friendSchema.pre('save', async function (next) {
    if (!this.isNew) return next(); // Chỉ kiểm tra khi TẠO MỚI

    const existing = await mongoose.model('Friend').findOne({
        user: this.friend,
        friend: this.user
    });

    if (existing) return next(new Error('Friendship already exists'));
    next();
});

module.exports = mongoose.model('Friend', friendSchema);