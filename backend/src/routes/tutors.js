const router = require('express').Router();
const c = require('../controllers/tutorController');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.get('/', c.list);                       // public search + filter
router.post('/match', c.smartMatch);           // smart tutor matching
router.get('/compare', c.compare);
router.get('/category-stats', c.categoryStats);
router.get('/favorites/mine', protect, c.myFavorites);

router.put('/me', protect, authorize('tutor'), c.updateMyProfile);
router.post('/me/certificates', protect, authorize('tutor'), upload.single('file'), c.uploadCertificate);

router.get('/:id', c.getOne);
router.post('/:id/favorite', protect, authorize('student'), c.toggleFavorite);

module.exports = router;
