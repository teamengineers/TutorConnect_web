const router = require('express').Router();
const c = require('../controllers/certificateController');
const { protect, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');

// course participants (students) upload completion certificates; the admin approves them under /api/admin/certificates
router.use(protect, authorize('student'));

router.post('/', upload.single('file'), c.upload);
router.get('/my', c.mine);
router.delete('/:id', c.remove);

module.exports = router;
