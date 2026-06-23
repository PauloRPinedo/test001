const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  getAllSubmissions,
  updateSubmissionStatus,
} = require('../controllers/submissionsController');

// Submissions review is a teacher responsibility (admin focuses on user/project management).
router.use(requireAuth, requireRole('teacher'));

router.get('/',            getAllSubmissions);
router.patch('/:id/status', updateSubmissionStatus);

module.exports = router;
