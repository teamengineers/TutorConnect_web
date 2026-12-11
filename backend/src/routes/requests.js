const router = require('express').Router();
const c = require('../controllers/requestController');
const { protect, authorize } = require('../middleware/auth');

router.post('/', protect, authorize('student'), c.create);
router.get('/my', protect, authorize('student'), c.myRequests);
router.get('/incoming', protect, authorize('tutor'), c.incoming);
router.get('/open', protect, authorize('tutor'), c.openPosts);
router.put('/:id/status', protect, c.updateStatus);
router.post('/:id/trial', protect, c.trialClass);

module.exports = router;
