const router = require('express').Router();
const c = require('../controllers/dashboardController');
const { protect, authorize } = require('../middleware/auth');

router.get('/student', protect, authorize('student'), c.student);
router.get('/tutor', protect, authorize('tutor'), c.tutor);

module.exports = router;
