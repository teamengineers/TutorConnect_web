const router = require('express').Router();
const c = require('../controllers/promiseController');
const { protect, authorize } = require('../middleware/auth');

router.get('/tutor/:tutorId', c.tutorSummary);                       // public: badge numbers

router.post('/', protect, authorize('tutor'), c.create);
router.get('/my', protect, authorize('student', 'tutor'), c.mine);
router.put('/:id/review', protect, authorize('student'), c.review);
router.delete('/:id', protect, authorize('tutor'), c.remove);

module.exports = router;
