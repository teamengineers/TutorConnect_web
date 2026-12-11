const router = require('express').Router();
const c = require('../controllers/guardianController');
const { protect, authorize } = require('../middleware/auth');

// PUBLIC - the parent opens this without an account (the secret token is the key)
router.get('/view/:token', c.view);

// tutor: class notes
router.post('/notes', protect, authorize('tutor'), c.addNote);
router.get('/notes', protect, authorize('student', 'tutor'), c.listNotes);
router.delete('/notes/:id', protect, authorize('tutor'), c.removeNote);

// student: create / list / revoke guardian links
router.post('/passes', protect, authorize('student'), c.createPass);
router.get('/passes', protect, authorize('student'), c.myPasses);
router.delete('/passes/:id', protect, authorize('student'), c.revokePass);

module.exports = router;
