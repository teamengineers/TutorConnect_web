const router = require('express').Router();
const c = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { registerRules, loginRules, changePasswordRules } = require('../validators/authValidators');

router.post('/register', validate(registerRules), c.register);
router.post('/login', validate(loginRules), c.login);
router.get('/me', protect, c.me);
router.put('/me', protect, c.updateMe);
router.post('/avatar', protect, require('../middleware/upload').single('file'), c.uploadAvatar);
router.put('/password', protect, validate(changePasswordRules), c.changePassword);

module.exports = router;
