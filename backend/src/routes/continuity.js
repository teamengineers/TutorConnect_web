const router = require('express').Router();
const c = require('../controllers/continuityController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/my', authorize('student', 'tutor'), c.mine);

// tutor keeps the chapter list up to date
router.post('/:id/chapters', authorize('tutor'), c.addChapters);
router.put('/:id/chapters/:chId', authorize('tutor'), c.updateChapter);
router.delete('/:id/chapters/:chId', authorize('tutor'), c.removeChapter);

// the tutor stops (or the student reports it), then the student picks a backup tutor
router.post('/:id/leave', authorize('student', 'tutor'), c.leave);
router.get('/:id/backup-tutors', authorize('student'), c.backupTutors);
router.post('/:id/continue', authorize('student'), c.continueWith);

module.exports = router;
