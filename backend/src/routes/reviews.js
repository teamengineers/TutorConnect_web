const router = require('express').Router();
const c = require('../controllers/reviewController');
const { protect, authorize } = require('../middleware/auth');

router.post('/', protect, authorize('student'), c.create);
router.get('/tutor/:tutorId', c.forTutor);
router.put('/:id', protect, c.update);
router.delete('/:id', protect, c.remove);

module.exports = router;
