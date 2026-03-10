const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const trackerController = require('../controllers/trackercontroller');

// Study Tracker chính
router.get('/', protect, trackerController.getStudyTracker);
router.get('/stats', protect, trackerController.getTrackerStats);
router.get('/gpa', protect, trackerController.calculateGPA);

// Subjects - dùng singular "subject" để khớp với api.js
router.post('/subject', protect, trackerController.addSubject);
router.put('/subject/:subjectId', protect, trackerController.updateSubject);
router.delete('/subject/:subjectId', protect, trackerController.deleteSubject);

// Grades
router.post('/subject/:subjectId/grade', protect, trackerController.addGrade);

// Assignments - dùng singular "assignment" để khớp với api.js
router.post('/assignment', protect, trackerController.addAssignment);
router.put('/assignment/:assignmentId', protect, trackerController.updateAssignment);
router.delete('/assignment/:assignmentId', protect, trackerController.deleteAssignment);

module.exports = router;