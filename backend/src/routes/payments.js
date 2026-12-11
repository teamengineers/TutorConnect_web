const router = require('express').Router();
const c = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');

router.get('/quote', c.quote);
router.post('/', protect, authorize('student'), c.pay);
router.get('/my', protect, c.myPayments);
router.get('/earnings', protect, authorize('tutor'), c.earnings);
router.post('/:id/refund', protect, authorize('student'), c.requestRefund);

module.exports = router;
