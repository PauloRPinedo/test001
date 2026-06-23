const router = require('express').Router();
const { requireAuth, requireRole } = require('../middleware/auth');
const { getStats } = require('../controllers/adminStatsController');

// Both admin and teacher land on a dashboard backed by these aggregates.
router.use(requireAuth, requireRole('admin', 'teacher'));
router.get('/', getStats);

module.exports = router;
