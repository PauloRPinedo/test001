const router = require('express').Router({ mergeParams: true });
const { requireAuth } = require('../middleware/auth');
const { uploadCode } = require('../middleware/upload');
const {
  submitStep,
  getProjectSubmissions,
} = require('../controllers/submissionsController');

// Mounted at /api/projects/:id/submissions
router.get('/',                       requireAuth, getProjectSubmissions);
router.post('/steps/:stepId/submit',  requireAuth, uploadCode.single('file'), submitStep);

module.exports = router;
