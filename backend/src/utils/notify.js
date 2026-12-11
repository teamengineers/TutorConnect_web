const Notification = require('../models/Notification');

/** create a notification (never throws - notifications must not break the main flow) */
async function notify(userId, { type = 'system', title, text = '', link = '' }) {
  try {
    return await Notification.create({ user: userId, type, title, text, link });
  } catch (err) {
    console.error('notify failed:', err.message);
    return null;
  }
}

module.exports = notify;
