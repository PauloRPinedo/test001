const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const { getProgress } = require('../controllers/studentController');

router.use(requireAuth);
router.get('/progress', getProgress);

module.exports = router;
