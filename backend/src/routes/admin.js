const router = require('express').Router();
const c = require('../controllers/adminController');
const escrow = require('../controllers/escrowController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

router.get('/stats', c.stats);
router.get('/revenue', c.revenue);

router.get('/users', c.users);
router.put('/users/:id/block', c.blockUser);
router.delete('/users/:id', c.deleteUser);

router.get('/verification', c.verificationQueue);
router.put('/verification/:tutorId', c.verifyTutor);
router.put('/verification/:tutorId/documents/:docId', c.reviewTutorDocument);
router.put('/tutors/:id/feature', c.featureTutor);

router.get('/certificates', c.certificateQueue);
router.put('/certificates/:id', c.reviewCertificate);

router.get('/activity', c.activity);

router.get('/tuitions', c.tuitions);
router.get('/transactions', c.transactions);
router.put('/payments/:id/refund', c.handleRefund);

router.get('/reviews', c.reviews);
router.put('/reviews/:id/hide', c.hideReview);

router.get('/escrow', escrow.adminList);
router.put('/escrow/:id/resolve', escrow.adminResolve);

router.get('/reports', c.reports);
router.put('/reports/:id', c.updateReport);

module.exports = router;
