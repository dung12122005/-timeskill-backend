const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validation');

// ============================================
// VALIDATION RULES
// ============================================

const registerValidation = [
    body('username')
        .trim()
        .isLength({ min: 3, max: 30 })
        .withMessage('Username must be between 3 and 30 characters')
        .matches(/^[a-zA-Z0-9_-]+$/)
        .withMessage('Username can only contain letters, numbers, underscores, and hyphens')
        .custom((value) => {
            // Prevent SQL-like keywords
            const forbiddenWords = ['admin', 'root', 'system', 'null', 'undefined'];
            if (forbiddenWords.includes(value.toLowerCase())) {
                throw new Error('This username is not allowed');
            }
            return true;
        }),
    
    body('email')
        .trim()
        .isEmail()
        .withMessage('Please provide a valid email')
        .normalizeEmail()
        .isLength({ max: 100 })
        .withMessage('Email is too long'),
    
    body('password')
        .isLength({ min: 8, max: 100 })
        .withMessage('Password must be between 8 and 100 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
        .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number')
        .not()
        .matches(/\s/)
        .withMessage('Password cannot contain spaces'),
    
    body('fullName')
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Full name is too long')
        .matches(/^[a-zA-Z\s\u00C0-\u024F\u1E00-\u1EFF]+$/)
        .withMessage('Full name can only contain letters and spaces'),
    
    validate
];

const loginValidation = [
    body('email')
        .trim()
        .isEmail()
        .withMessage('Please provide a valid email')
        .normalizeEmail(),
    
    body('password')
        .notEmpty()
        .withMessage('Password is required'),
    
    validate
];

const changePasswordValidation = [
    body('currentPassword')
        .notEmpty()
        .withMessage('Current password is required'),
    
    body('newPassword')
        .isLength({ min: 8, max: 100 })
        .withMessage('New password must be between 8 and 100 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
        .withMessage('New password must contain at least one uppercase letter, one lowercase letter, and one number')
        .not()
        .matches(/\s/)
        .withMessage('Password cannot contain spaces')
        .custom((value, { req }) => {
            if (value === req.body.currentPassword) {
                throw new Error('New password must be different from current password');
            }
            return true;
        }),
    
    validate
];

const updateProfileValidation = [
    body('fullName')
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Full name is too long')
        .matches(/^[a-zA-Z\s\u00C0-\u024F\u1E00-\u1EFF]+$/)
        .withMessage('Full name can only contain letters and spaces'),
    
    body('studentId')
        .optional()
        .trim()
        .isLength({ max: 20 })
        .withMessage('Student ID is too long')
        .matches(/^[a-zA-Z0-9-]+$/)
        .withMessage('Student ID can only contain letters, numbers, and hyphens'),
    
    body('major')
        .optional()
        .trim()
        .isLength({ max: 100 })
        .withMessage('Major is too long'),
    
    body('avatar')
        .optional()
        .trim()
        .isURL()
        .withMessage('Avatar must be a valid URL'),
    
    body('preferences')
        .optional()
        .isObject()
        .withMessage('Preferences must be an object'),
    
    validate
];

// ============================================
// ROUTES
// ============================================

/**
 * @route   POST /api/auth/register
 * @desc    Register new user
 * @access  Public
 */
router.post('/register', registerValidation, authController.register);

/**
 * @route   POST /api/auth/login
 * @desc    Login user
 * @access  Public
 */
router.post('/login', loginValidation, authController.login);

/**
 * @route   GET /api/auth/me
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/me', protect, authController.getMe);

/**
 * @route   PUT /api/auth/update-profile
 * @desc    Update user profile
 * @access  Private
 */
router.put('/update-profile', protect, updateProfileValidation, authController.updateProfile);

/**
 * @route   PUT /api/auth/change-password
 * @desc    Change user password
 * @access  Private
 */
router.put('/change-password', protect, changePasswordValidation, authController.changePassword);

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user (client-side handles token removal)
 * @access  Private
 */
router.post('/logout', protect, (req, res) => {
    res.json({
        success: true,
        message: 'Logged out successfully'
    });
});

/**
 * @route   POST /api/auth/refresh-token
 * @desc    Refresh JWT token
 * @access  Public
 */
router.post('/refresh-token', (req, res) => {
    // TODO: Implement refresh token logic
    res.status(501).json({
        success: false,
        message: 'Refresh token not implemented yet'
    });
});

/**
 * @route   POST /api/auth/forgot-password
 * @desc    Send password reset email
 * @access  Public
 */
router.post('/forgot-password', [
    body('email')
        .trim()
        .isEmail()
        .withMessage('Please provide a valid email')
        .normalizeEmail(),
    validate
], (req, res) => {
    // TODO: Implement forgot password logic
    res.status(501).json({
        success: false,
        message: 'Forgot password not implemented yet'
    });
});

/**
 * @route   POST /api/auth/reset-password/:token
 * @desc    Reset password with token
 * @access  Public
 */
router.post('/reset-password/:token', [
    body('password')
        .isLength({ min: 8, max: 100 })
        .withMessage('Password must be between 8 and 100 characters')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
        .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
    validate
], (req, res) => {
    // TODO: Implement reset password logic
    res.status(501).json({
        success: false,
        message: 'Reset password not implemented yet'
    });
});

/**
 * @route   POST /api/auth/verify-email/:token
 * @desc    Verify email address
 * @access  Public
 */
router.get('/verify-email/:token', (req, res) => {
    // TODO: Implement email verification logic
    res.status(501).json({
        success: false,
        message: 'Email verification not implemented yet'
    });
});

module.exports = router;