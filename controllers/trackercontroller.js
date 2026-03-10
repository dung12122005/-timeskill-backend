const StudyTracker = require('../models/StudyTracker');
const Activity = require('../models/Activity');

// @desc    Get study tracker
// @route   GET /api/tracker
// @access  Private
exports.getStudyTracker = async (req, res) => {
    try {
        let tracker = await StudyTracker.findOne({ user: req.user._id });

        if (!tracker) {
            // Create new tracker if doesn't exist
            tracker = await StudyTracker.create({
                user: req.user._id,
                semester: {
                    name: 'Học kỳ hiện tại',
                    startDate: new Date(),
                    endDate: new Date(new Date().setMonth(new Date().getMonth() + 4))
                },
                subjects: [],
                assignments: [],
                targetGPA: 3.5
            });
        }

        res.json({
            success: true,
            data: tracker
        });
    } catch (error) {
        console.error('Get study tracker error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching study tracker',
            error: error.message
        });
    }
};

// ============================================
// SUBJECT CRUD - ✅ FIXED
// ============================================

// @desc    Add subject
// @route   POST /api/tracker/subject
// @access  Private
exports.addSubject = async (req, res) => {
    try {
        let tracker = await StudyTracker.findOne({ user: req.user._id });

        if (!tracker) {
            tracker = await StudyTracker.create({
                user: req.user._id,
                semester: {
                    name: 'Học kỳ hiện tại',
                    startDate: new Date(),
                    endDate: new Date(new Date().setMonth(new Date().getMonth() + 4))
                },
                subjects: [],
                assignments: [],
                targetGPA: 3.5
            });
        }

        // ✅ FIX: Validate input
        const { name, code, credits, instructor, color, semester } = req.body;

        if (!name || name.trim().length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Subject name is required'
            });
        }

        // ✅ FIX: Create subject with proper structure
        const newSubject = {
            name: name.trim(),
            code: code || '',
            credits: credits || 3,
            instructor: instructor || '',
            color: color || '#667eea',
            semester: semester || tracker.semester.name,
            grades: [],
            finalGrade: null,
            status: 'active'
        };

        // ✅ FIX: Add to subjects array
        tracker.subjects.push(newSubject);
        
        // ✅ FIX: Mark modified and save
        tracker.markModified('subjects');
        await tracker.save();

        // Log activity
        await Activity.create({
            user: req.user._id,
            type: 'tracker',
            action: 'created',
            title: 'Thêm môn học mới',
            description: name
        });

        res.status(201).json({
            success: true,
            message: 'Subject added successfully',
            data: tracker
        });
    } catch (error) {
        console.error('Add subject error:', error);
        res.status(500).json({
            success: false,
            message: 'Error adding subject',
            error: error.message
        });
    }
};

// @desc    Update subject
// @route   PUT /api/tracker/subject/:subjectId
// @access  Private
exports.updateSubject = async (req, res) => {
    try {
        const tracker = await StudyTracker.findOne({ user: req.user._id });

        if (!tracker) {
            return res.status(404).json({
                success: false,
                message: 'Study tracker not found'
            });
        }

        // ✅ FIX: Find subject by id
        const subject = tracker.subjects.id(req.params.subjectId);
        
        if (!subject) {
            return res.status(404).json({
                success: false,
                message: 'Subject not found'
            });
        }

        // ✅ FIX: Update allowed fields
        const allowedUpdates = ['name', 'code', 'credits', 'instructor', 'color', 'semester', 'finalGrade', 'status'];
        allowedUpdates.forEach(field => {
            if (req.body[field] !== undefined) {
                subject[field] = req.body[field];
            }
        });

        // ✅ FIX: Mark modified and save
        tracker.markModified('subjects');
        await tracker.save();

        res.json({
            success: true,
            message: 'Subject updated successfully',
            data: tracker
        });
    } catch (error) {
        console.error('Update subject error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating subject',
            error: error.message
        });
    }
};

// @desc    Delete subject
// @route   DELETE /api/tracker/subject/:subjectId
// @access  Private
exports.deleteSubject = async (req, res) => {
    try {
        const tracker = await StudyTracker.findOne({ user: req.user._id });

        if (!tracker) {
            return res.status(404).json({
                success: false,
                message: 'Study tracker not found'
            });
        }

        // ✅ FIX: Find subject first
        const subject = tracker.subjects.id(req.params.subjectId);
        
        if (!subject) {
            return res.status(404).json({
                success: false,
                message: 'Subject not found'
            });
        }

        const subjectName = subject.name;

        // ✅ FIX: Remove using pull
        tracker.subjects.pull(req.params.subjectId);
        
        // ✅ FIX: Also remove related assignments
        tracker.assignments = tracker.assignments.filter(
            a => a.subject !== subjectName
        );
        
        tracker.markModified('subjects');
        tracker.markModified('assignments');
        await tracker.save();

        // Log activity
        await Activity.create({
            user: req.user._id,
            type: 'tracker',
            action: 'deleted',
            title: 'Xóa môn học',
            description: subjectName
        });

        res.json({
            success: true,
            message: 'Subject deleted successfully',
            data: tracker
        });
    } catch (error) {
        console.error('Delete subject error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting subject',
            error: error.message
        });
    }
};

// ============================================
// ASSIGNMENT CRUD - ✅ FIXED + WEIGHT ADDED
// ============================================

// @desc    Add assignment
// @route   POST /api/tracker/assignment
// @access  Private
exports.addAssignment = async (req, res) => {
    try {
        const tracker = await StudyTracker.findOne({ user: req.user._id });

        if (!tracker) {
            return res.status(404).json({
                success: false,
                message: 'Study tracker not found'
            });
        }

        // ✅ FIX: Validate input
        const { subject, title, description, dueDate, priority, weight } = req.body;

        if (!subject || !title || !dueDate) {
            return res.status(400).json({
                success: false,
                message: 'Subject, title, and due date are required'
            });
        }

        // ✅ FIX: Validate weight (percentage)
        const assignmentWeight = weight !== undefined ? parseFloat(weight) : 10;
        if (assignmentWeight < 0 || assignmentWeight > 100) {
            return res.status(400).json({
                success: false,
                message: 'Weight must be between 0 and 100'
            });
        }

        // ✅ FIX: Create assignment with proper structure + WEIGHT
        const newAssignment = {
            subject: subject,
            title: title.trim(),
            description: description || '',
            dueDate: new Date(dueDate),
            priority: priority || 'medium',
            weight: assignmentWeight,  // ← ✅ WEIGHT FIELD
            status: 'todo',
            grade: null,
            notes: ''
        };

        // ✅ FIX: Add to assignments array
        tracker.assignments.push(newAssignment);
        
        tracker.markModified('assignments');
        await tracker.save();

        // Log activity
        await Activity.create({
            user: req.user._id,
            type: 'tracker',
            action: 'created',
            title: 'Thêm bài tập mới',
            description: `${subject} - ${title}`
        });

        res.status(201).json({
            success: true,
            message: 'Assignment added successfully',
            data: tracker
        });
    } catch (error) {
        console.error('Add assignment error:', error);
        res.status(500).json({
            success: false,
            message: 'Error adding assignment',
            error: error.message
        });
    }
};

// @desc    Update assignment
// @route   PUT /api/tracker/assignment/:assignmentId
// @access  Private
exports.updateAssignment = async (req, res) => {
    try {
        const tracker = await StudyTracker.findOne({ user: req.user._id });

        if (!tracker) {
            return res.status(404).json({
                success: false,
                message: 'Study tracker not found'
            });
        }

        // ✅ FIX: Find assignment by id
        const assignment = tracker.assignments.id(req.params.assignmentId);
        
        if (!assignment) {
            return res.status(404).json({
                success: false,
                message: 'Assignment not found'
            });
        }

        // ✅ FIX: Update allowed fields including WEIGHT
        const allowedUpdates = ['subject', 'title', 'description', 'dueDate', 'priority', 'status', 'grade', 'weight', 'notes'];
        allowedUpdates.forEach(field => {
            if (req.body[field] !== undefined) {
                // ✅ FIX: Validate weight if being updated
                if (field === 'weight') {
                    const w = parseFloat(req.body[field]);
                    if (w < 0 || w > 100) {
                        return; // Skip invalid weight
                    }
                    assignment[field] = w;
                } else {
                    assignment[field] = req.body[field];
                }
            }
        });

        // ✅ FIX: Update completedAt if status changed to completed
        if (req.body.status === 'completed' && !assignment.completedAt) {
            assignment.completedAt = new Date();
        } else if (req.body.status && req.body.status !== 'completed') {
            assignment.completedAt = null;
        }

        tracker.markModified('assignments');
        await tracker.save();

        res.json({
            success: true,
            message: 'Assignment updated successfully',
            data: tracker
        });
    } catch (error) {
        console.error('Update assignment error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating assignment',
            error: error.message
        });
    }
};

// @desc    Delete assignment
// @route   DELETE /api/tracker/assignment/:assignmentId
// @access  Private
exports.deleteAssignment = async (req, res) => {
    try {
        const tracker = await StudyTracker.findOne({ user: req.user._id });

        if (!tracker) {
            return res.status(404).json({
                success: false,
                message: 'Study tracker not found'
            });
        }

        // ✅ FIX: Find assignment first
        const assignment = tracker.assignments.id(req.params.assignmentId);
        
        if (!assignment) {
            return res.status(404).json({
                success: false,
                message: 'Assignment not found'
            });
        }

        const assignmentTitle = assignment.title;

        // ✅ FIX: Remove using pull
        tracker.assignments.pull(req.params.assignmentId);
        
        tracker.markModified('assignments');
        await tracker.save();

        // Log activity
        await Activity.create({
            user: req.user._id,
            type: 'tracker',
            action: 'deleted',
            title: 'Xóa bài tập',
            description: assignmentTitle
        });

        res.json({
            success: true,
            message: 'Assignment deleted successfully',
            data: tracker
        });
    } catch (error) {
        console.error('Delete assignment error:', error);
        res.status(500).json({
            success: false,
            message: 'Error deleting assignment',
            error: error.message
        });
    }
};

// ============================================
// GRADE MANAGEMENT
// ============================================

// @desc    Add grade to subject
// @route   POST /api/tracker/subject/:subjectId/grade
// @access  Private
exports.addGrade = async (req, res) => {
    try {
        const tracker = await StudyTracker.findOne({ user: req.user._id });

        if (!tracker) {
            return res.status(404).json({
                success: false,
                message: 'Study tracker not found'
            });
        }

        const subject = tracker.subjects.id(req.params.subjectId);
        
        if (!subject) {
            return res.status(404).json({
                success: false,
                message: 'Subject not found'
            });
        }

        const { type, score, weight, description } = req.body;

        if (!type || score === undefined || !weight) {
            return res.status(400).json({
                success: false,
                message: 'Type, score, and weight are required'
            });
        }

        subject.grades.push({
            type,
            score: parseFloat(score),
            weight: parseFloat(weight),
            description: description || '',
            date: new Date()
        });

        tracker.markModified('subjects');
        await tracker.save();

        res.status(201).json({
            success: true,
            message: 'Grade added successfully',
            data: tracker
        });
    } catch (error) {
        console.error('Add grade error:', error);
        res.status(500).json({
            success: false,
            message: 'Error adding grade',
            error: error.message
        });
    }
};

// @desc    Calculate GPA
// @route   GET /api/tracker/gpa
// @access  Private
exports.calculateGPA = async (req, res) => {
    try {
        const tracker = await StudyTracker.findOne({ user: req.user._id });

        if (!tracker) {
            return res.status(404).json({
                success: false,
                message: 'Study tracker not found'
            });
        }

        let totalPoints = 0;
        let totalCredits = 0;

        tracker.subjects.forEach(subject => {
            if (subject.finalGrade && subject.status === 'completed') {
                totalPoints += subject.finalGrade * subject.credits;
                totalCredits += subject.credits;
            }
        });

        const currentGPA = totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : 0;
        const targetGPA = tracker.targetGPA || 3.5;
        const difference = (parseFloat(currentGPA) - targetGPA).toFixed(2);

        res.json({
            success: true,
            data: {
                currentGPA: parseFloat(currentGPA),
                targetGPA: targetGPA,
                difference: parseFloat(difference),
                totalCredits: totalCredits,
                status: parseFloat(currentGPA) >= targetGPA ? 'on-track' : 'below-target'
            }
        });
    } catch (error) {
        console.error('Calculate GPA error:', error);
        res.status(500).json({
            success: false,
            message: 'Error calculating GPA',
            error: error.message
        });
    }
};

// @desc    Update target GPA
// @route   PUT /api/tracker/target-gpa
// @access  Private
exports.updateTargetGPA = async (req, res) => {
    try {
        const tracker = await StudyTracker.findOne({ user: req.user._id });

        if (!tracker) {
            return res.status(404).json({
                success: false,
                message: 'Study tracker not found'
            });
        }

        const { targetGPA } = req.body;

        if (!targetGPA || targetGPA < 0 || targetGPA > 4.0) {
            return res.status(400).json({
                success: false,
                message: 'Target GPA must be between 0 and 4.0'
            });
        }

        tracker.targetGPA = parseFloat(targetGPA);
        await tracker.save();

        res.json({
            success: true,
            message: 'Target GPA updated successfully',
            data: tracker
        });
    } catch (error) {
        console.error('Update target GPA error:', error);
        res.status(500).json({
            success: false,
            message: 'Error updating target GPA',
            error: error.message
        });
    }
};

// @desc    Get tracker statistics
// @route   GET /api/tracker/stats
// @access  Private
exports.getTrackerStats = async (req, res) => {
    try {
        const tracker = await StudyTracker.findOne({ user: req.user._id });

        if (!tracker) {
            return res.status(404).json({
                success: false,
                message: 'Study tracker not found'
            });
        }

        const stats = {
            totalSubjects: tracker.subjects.length,
            activeSubjects: tracker.subjects.filter(s => s.status === 'active').length,
            completedSubjects: tracker.subjects.filter(s => s.status === 'completed').length,
            totalAssignments: tracker.assignments.length,
            completedAssignments: tracker.assignments.filter(a => a.status === 'completed').length,
            pendingAssignments: tracker.assignments.filter(a => a.status !== 'completed').length,
            overdueAssignments: tracker.assignments.filter(a => 
                a.status !== 'completed' && new Date(a.dueDate) < new Date()
            ).length
        };

        // Calculate current GPA
        let totalPoints = 0;
        let totalCredits = 0;

        tracker.subjects.forEach(subject => {
            if (subject.finalGrade && subject.status === 'completed') {
                totalPoints += subject.finalGrade * subject.credits;
                totalCredits += subject.credits;
            }
        });

        stats.currentGPA = totalCredits > 0 ? parseFloat((totalPoints / totalCredits).toFixed(2)) : 0;
        stats.targetGPA = tracker.targetGPA || 3.5;
        stats.gpaDifference = parseFloat((stats.currentGPA - stats.targetGPA).toFixed(2));

        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('Get tracker stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching tracker statistics',
            error: error.message
        });
    }
};

module.exports = exports;