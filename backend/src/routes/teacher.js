const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  getStats, getProjects, getStudents, getSubmissions,
  getAvailableProjects, claimProject, releaseProject,
} = require('../controllers/teacherController');
const {
  updateSubmissionStatus,
} = require('../controllers/submissionsController');

router.use(requireAuth, requireRole('teacher'));

router.get('/stats',              getStats);
router.get('/projects',           getProjects);
router.get('/available-projects', getAvailableProjects);
router.get('/students',           getStudents);
router.get('/submissions',        getSubmissions);

router.post('/projects/:id/claim',   claimProject);
router.post('/projects/:id/release', releaseProject);

// Convenience: reuse the submissions controller so teachers can grade from /teacher/.
router.patch('/submissions/:id/status', updateSubmissionStatus);

module.exports = router;
