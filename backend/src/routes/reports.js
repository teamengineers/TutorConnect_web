const router = require('express').Router();
const c = require('../controllers/reportController');
const { protect } = require('../middleware/auth');

router.post('/', protect, c.create);
router.get('/my', protect, c.mine);

module.exports = router;
