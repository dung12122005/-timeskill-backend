const { validationResult } = require('express-validator');

// Middleware to handle validation errors
exports.validate = (req, res, next) => {
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors.array().map(err => ({
                field: err.param,
                message: err.msg,
                value: err.value
            }))
        });
    }
    
    next();
};

// Sanitize input data
exports.sanitizeBody = (fields) => {
    return (req, res, next) => {
        fields.forEach(field => {
            if (req.body[field]) {
                // Remove HTML tags
                req.body[field] = req.body[field].toString().replace(/<[^>]*>/g, '');
                // Trim whitespace
                req.body[field] = req.body[field].trim();
            }
        });
        next();
    };
};

// Validate MongoDB ObjectId
exports.validateObjectId = (paramName = 'id') => {
    return (req, res, next) => {
        const id = req.params[paramName];
        
        if (!id || !id.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                success: false,
                message: `Invalid ${paramName} format`
            });
        }
        
        next();
    };
};

// Validate pagination parameters
exports.validatePagination = (req, res, next) => {
    const { limit, skip, page } = req.query;
    
    if (limit && (isNaN(limit) || parseInt(limit) < 1 || parseInt(limit) > 100)) {
        return res.status(400).json({
            success: false,
            message: 'Limit must be between 1 and 100'
        });
    }
    
    if (skip && (isNaN(skip) || parseInt(skip) < 0)) {
        return res.status(400).json({
            success: false,
            message: 'Skip must be a positive number'
        });
    }
    
    if (page && (isNaN(page) || parseInt(page) < 1)) {
        return res.status(400).json({
            success: false,
            message: 'Page must be a positive number'
        });
    }
    
    next();
};

// Validate date range
exports.validateDateRange = (req, res, next) => {
    const { startDate, endDate } = req.query;
    
    if (startDate && isNaN(Date.parse(startDate))) {
        return res.status(400).json({
            success: false,
            message: 'Invalid start date format'
        });
    }
    
    if (endDate && isNaN(Date.parse(endDate))) {
        return res.status(400).json({
            success: false,
            message: 'Invalid end date format'
        });
    }
    
    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
        return res.status(400).json({
            success: false,
            message: 'Start date must be before end date'
        });
    }
    
    next();
};

module.exports = exports;