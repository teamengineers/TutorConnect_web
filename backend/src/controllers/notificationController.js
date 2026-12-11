const Notification = require('../models/Notification');
const ah = require('../utils/asyncHandler');

/** GET /api/notifications */
exports.list = ah(async (req, res) => {
  const items = await Notification.find({ user: req.user._id }).sort('-createdAt').limit(50);
  const unread = await Notification.countDocuments({ user: req.user._id, isRead: false });
  res.json({ success: true, unread, notifications: items });
});

/** PUT /api/notifications/:id/read */
exports.markRead = ah(async (req, res) => {
  await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { isRead: true });
  res.json({ success: true });
});

/** PUT /api/notifications/read-all */
exports.markAllRead = ah(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
  res.json({ success: true });
});
