const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');
const mongoSanitize = require('express-mongo-sanitize');
const helmet = require('helmet');
const xss = require('xss-clean');
const hpp = require('hpp');

// Load environment variables
dotenv.config();

// Validate required environment variables
const requiredEnvVars = ['MONGODB_URI', 'JWT_SECRET'];
requiredEnvVars.forEach(varName => {
    if (!process.env[varName]) {
        console.error(`❌ Missing required environment variable: ${varName}`);
        console.error(`Please create a .env file with all required variables`);
        process.exit(1);
    }
});

// Import routes
const authRoutes = require('./routes/auth');
const plannerRoutes = require('./routes/planner');
const trackerRoutes = require('./routes/tracker');
const routineRoutes = require('./routes/routine');
const todoRoutes = require('./routes/todo');
const activityRoutes = require('./routes/activity');

// NEW: Social & Gamification routes
const friendsRoutes = require('./routes/friends');
const challengesRoutes = require('./routes/challenges');
const roomsRoutes = require('./routes/rooms');
const gamificationRoutes = require('./routes/gamification');
const notificationsRoutes = require('./routes/notifications');
const achievementsRoutes = require('./routes/achievements');
const fcmRoutes          = require('./routes/fcm');
const aiRoutes           = require('./routes/ai');

// Import security middleware
const { apiLimiter, authLimiter } = require('./middleware/security');

// Initialize Express app
const app = express();

// ============================================
// SECURITY MIDDLEWARE
// ============================================

// Set security headers
app.use(helmet());

// Enable CORS with restrictions
const allowedOrigins = process.env.CORS_ORIGIN 
    ? process.env.CORS_ORIGIN.split(',')
    : [
        'http://localhost:3000',
        'http://127.0.0.1:5500',
        'http://localhost:5500',
        'http://192.168.1.3:5000',
        // Capacitor/mobile app origins
        'capacitor://localhost',
        'ionic://localhost',
        'http://localhost',
        'https://localhost',
      ];

app.use(cors({
    origin: function(origin, callback) {
        // Cho phép requests không có origin:
        // - Capacitor mobile app
        // - Postman / curl
        // - Development
        if (!origin) {
            return callback(null, true);
        }

        if (allowedOrigins.indexOf(origin) !== -1) {
            return callback(null, true);
        }

        // Cho phép tất cả IP local (192.168.x.x, 10.x.x.x)
        if (/^http:\/\/(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(origin)) {
            return callback(null, true);
        }

        const msg = 'CORS policy: origin not allowed - ' + origin;
        return callback(new Error(msg), false);
    },
    credentials: true
}));

// Body parser middleware
app.use(express.json({ limit: '10kb' })); // Limit body size to prevent DoS
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Sanitize data against NoSQL injection
app.use(mongoSanitize());

// Sanitize data against XSS attacks
app.use(xss());

// Prevent HTTP Parameter Pollution
app.use(hpp({
    whitelist: [
        'status', 'type', 'priority', 'category', 'limit', 
        'skip', 'page', 'sort', 'fields'
    ]
}));

// Logging middleware
if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
} else {
    app.use(morgan('combined'));
}

// ============================================
// DATABASE CONNECTION
// ============================================

mongoose.connect(process.env.MONGODB_URI, {
    // Mongoose 6+ doesn't need these options anymore
    // They're included by default
})
    .then(async () => {
        console.log('✅ MongoDB connected successfully');
        console.log(`📦 Database: ${mongoose.connection.name}`);
        
        // Initialize default levels
        const Level = require('./models/Level');
        await Level.initializeDefaultLevels();

        // Khởi động Email + Push notification cron jobs
        if (process.env.NODE_ENV !== 'test') {
            try {
                const { startAllCronJobs } = require('./services/cronJobs');
                startAllCronJobs();
            } catch(e) {
                console.warn('⚠️  Cron jobs không khởi động được (thiếu config?):', e.message);
            }
        }
    })
    .catch((err) => {
        console.error('❌ MongoDB connection error:', err);
        process.exit(1);
    });

// Mongoose connection events
mongoose.connection.on('disconnected', () => {
    console.log('⚠️  MongoDB disconnected');
});

mongoose.connection.on('error', (err) => {
    console.error('❌ MongoDB error:', err);
});

// ============================================
// ROUTES
// ============================================

// Health check route (no rate limit)
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        message: 'TimeSkill API is running',
        timestamp: new Date().toISOString(),
        database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        environment: process.env.NODE_ENV || 'development',
        version: '2.1.0 - Social + Gamification + Push Notifications'
    });
});

// Apply rate limiting to all API routes
if (process.env.RATE_LIMIT_ENABLED !== 'false') {
    app.use('/api/', apiLimiter);
}

// Auth routes with stricter rate limiting
app.use('/api/auth', authLimiter, authRoutes);

// API Routes - CORE
app.use('/api/planner', plannerRoutes);
app.use('/api/tracker', trackerRoutes);
app.use('/api/routine', routineRoutes);
app.use('/api/todo', todoRoutes);
app.use('/api/activity', activityRoutes);

// API Routes - SOCIAL & GAMIFICATION
app.use('/api/social', friendsRoutes);
app.use('/api/challenges', challengesRoutes);
app.use('/api/rooms', roomsRoutes);
app.use('/api/gamification', gamificationRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/achievements',  achievementsRoutes);
app.use('/api/fcm',           fcmRoutes);
app.use('/api/ai',            aiRoutes);

// Root route
app.get('/', (req, res) => {
    res.json({
        message: 'Welcome to TimeSkill API v2.0',
        version: '2.0.0',
        features: ['Time Management', 'Social Features', 'Gamification'],
        documentation: '/api/docs',
        endpoints: {
            // Core
            health: '/api/health',
            auth: '/api/auth',
            planner: '/api/planner',
            tracker: '/api/tracker',
            routine: '/api/routine',
            todo: '/api/todo',
            activity: '/api/activity',
            // Social & Gamification
            social: '/api/social',
            challenges: '/api/challenges',
            rooms: '/api/rooms',
            gamification: '/api/gamification',
            notifications: '/api/notifications',
            achievements: '/api/achievements'
        }
    });
});

// ============================================
// ERROR HANDLING
// ============================================

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    
    // Mongoose validation error
    if (err.name === 'ValidationError') {
        const errors = Object.values(err.errors).map(e => e.message);
        return res.status(400).json({
            success: false,
            message: 'Validation Error',
            errors
        });
    }
    
    // Mongoose duplicate key error
    if (err.code === 11000) {
        const field = Object.keys(err.keyPattern)[0];
        return res.status(400).json({
            success: false,
            message: `${field} already exists`
        });
    }
    
    // Mongoose cast error (invalid ObjectId)
    if (err.name === 'CastError') {
        return res.status(400).json({
            success: false,
            message: 'Invalid ID format'
        });
    }
    
    // JWT errors
    if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({
            success: false,
            message: 'Invalid token'
        });
    }
    
    if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
            success: false,
            message: 'Token expired'
        });
    }
    
    // CORS error
    if (err.message && err.message.includes('CORS')) {
        return res.status(403).json({
            success: false,
            message: 'CORS policy violation'
        });
    }
    
    // Default error
    const statusCode = err.statusCode || err.status || 500;
    const message = err.message || 'Internal Server Error';
    
    res.status(statusCode).json({
        success: false,
        message,
        // Only show stack trace in development
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found',
        path: req.originalUrl
    });
});

// ============================================
// START SERVER - khai báo trước process.on
// ============================================

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
    console.log('');
    console.log('🚀 ====================================');
    console.log(`   TimeSkill Server v2.0 Started`);
    console.log('🚀 ====================================');
    console.log(`📡 Server: http://localhost:${PORT}`);
    console.log(`🔧 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🌐 CORS Origins: ${allowedOrigins.join(', ')}`);
    console.log(`🔒 Security: Rate Limiting ${process.env.RATE_LIMIT_ENABLED !== 'false' ? 'ON' : 'OFF'}`);
    console.log(`✨ Features: Core + Social + Gamification`);
    console.log('=====================================');
    console.log('');
});

// ============================================
// GRACEFUL SHUTDOWN
// ============================================

// ✅ FIX: gracefulShutdown khai báo SAU server để tránh undefined
const gracefulShutdown = (signal) => {
    console.log(`\n👋 ${signal} received. Shutting down gracefully...`);
    
    server.close(() => {
        console.log('✅ HTTP server closed');
        
        mongoose.connection.close(false, () => {
            console.log('✅ MongoDB connection closed');
            process.exit(0);
        });
    });
    
    // Force close after 10 seconds
    setTimeout(() => {
        console.error('❌ Forced shutdown after timeout');
        process.exit(1);
    }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
    console.error('❌ UNCAUGHT EXCEPTION! Shutting down...');
    console.error(err.name, err.message);
    process.exit(1);
});

// ✅ FIX: unhandledRejection dùng server sau khi đã khai báo
process.on('unhandledRejection', (err) => {
    console.error('❌ UNHANDLED REJECTION! Shutting down...');
    console.error(err.name, err.message);
    if (server && server.listening) {
        server.close(() => { process.exit(1); });
    } else {
        process.exit(1);
    }
});

module.exports = app;