const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const ah = require('../utils/asyncHandler');
const notify = require('../utils/notify');

/** GET /api/chat/conversations */
exports.conversations = ah(async (req, res) => {
  const list = await Conversation.find({ participants: req.user._id })
    .populate('participants', 'name gender role avatar')
    .sort('-updatedAt').lean();

  res.json({
    success: true,
    conversations: list.map(c => {
      const other = c.participants.find(p => String(p._id) !== String(req.user._id)) || {};
      return {
        id: c._id,
        with: { id: other._id, name: other.name, g: other.gender, role: other.role },
        lastMessage: c.lastMessage || null,
        unread: (c.unread && c.unread[String(req.user._id)]) || 0,
        updatedAt: c.updatedAt
      };
    })
  });
});

/** POST /api/chat/conversations   body: { userId }  -> find or create */
exports.startConversation = ah(async (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ success: false, message: 'userId is required' });
  if (String(userId) === String(req.user._id))
    return res.status(400).json({ success: false, message: 'You cannot chat with yourself' });

  const other = await User.findById(userId).select('isBlocked');
  if (!other || other.isBlocked) return res.status(404).json({ success: false, message: 'User not found' });

  let convo = await Conversation.findOne({ participants: { $all: [req.user._id, userId], $size: 2 } });
  if (!convo) {
    convo = await Conversation.create({ participants: [req.user._id, userId] });
    // tell the other person that somebody just opened a new chat with them
    await notify(userId, {
      type: 'message',
      title: `${req.user.name} started a chat with you`,
      text: 'Open Messages to reply.',
      link: '/chat.html'
    });
  }

  res.status(201).json({ success: true, conversation: convo });
});

/** GET /api/chat/:conversationId/messages?page=1 */
exports.messages = ah(async (req, res) => {
  const convo = await Conversation.findById(req.params.conversationId);
  if (!convo) return res.status(404).json({ success: false, message: 'Conversation not found' });
  if (!convo.participants.some(p => String(p) === String(req.user._id)))
    return res.status(403).json({ success: false, message: 'Not your conversation' });

  const page = Math.max(1, Number(req.query.page) || 1), limit = 50;
  const messages = await Message.find({ conversation: convo._id })
    .sort('-createdAt').skip((page - 1) * limit).limit(limit).lean();

  // mark as read
  await Message.updateMany({ conversation: convo._id, sender: { $ne: req.user._id }, isRead: false }, { isRead: true });
  convo.unread.set(String(req.user._id), 0);
  await convo.save();

  res.json({
    success: true,
    messages: messages.reverse().map(m => ({
      id: m._id,
      who: String(m.sender) === String(req.user._id) ? 'me' : 'them',
      text: m.text, at: m.createdAt
    }))
  });
});

/** POST /api/chat/:conversationId/messages   body: { text } */
exports.send = ah(async (req, res) => {
  const { text } = req.body;
  if (!text || !text.trim()) return res.status(400).json({ success: false, message: 'Message cannot be empty' });

  const convo = await Conversation.findById(req.params.conversationId);
  if (!convo) return res.status(404).json({ success: false, message: 'Conversation not found' });
  if (!convo.participants.some(p => String(p) === String(req.user._id)))
    return res.status(403).json({ success: false, message: 'Not your conversation' });

  const message = await Message.create({ conversation: convo._id, sender: req.user._id, text: text.trim() });

  const other = convo.participants.find(p => String(p) !== String(req.user._id));
  convo.lastMessage = { text: message.text, sender: req.user._id, at: message.createdAt };
  convo.unread.set(String(other), ((convo.unread.get(String(other)) || 0) + 1));
  await convo.save();

  await notify(other, { type: 'message', title: `New message from ${req.user.name}`, text: message.text.slice(0, 60), link: '/chat.html' });

  // live push through socket.io (if the server has it)
  const io = req.app.get('io');
  if (io) io.to(String(other)).emit('message:new', {
    conversation: convo._id, from: req.user._id, text: message.text, at: message.createdAt
  });

  res.status(201).json({ success: true, message });
});