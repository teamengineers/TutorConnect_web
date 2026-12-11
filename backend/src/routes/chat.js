const router = require('express').Router();
const c = require('../controllers/chatController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/conversations', c.conversations);
router.post('/conversations', c.startConversation);
router.get('/:conversationId/messages', c.messages);
router.post('/:conversationId/messages', c.send);

module.exports = router;
