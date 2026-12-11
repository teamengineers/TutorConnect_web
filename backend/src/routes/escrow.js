const router = require('express').Router();
const c = require('../controllers/escrowController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/quote', authorize('student'), c.quote);
router.post('/', authorize('student'), c.book);
router.get('/my', authorize('student', 'tutor'), c.mine);
router.post('/:id/confirm', authorize('student', 'tutor'), c.confirm);
router.post('/:id/dispute', authorize('student', 'tutor'), c.dispute);
router.post('/:id/cancel', authorize('student', 'tutor'), c.cancel);

module.exports = router;
