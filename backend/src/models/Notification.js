const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  user:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type:  { type: String, enum: ['request', 'message', 'trial', 'payment', 'review', 'verification', 'certificate', 'progress', 'promise', 'guardian', 'escrow', 'system'], default: 'system' },
  title: { type: String, required: true },
  text:  { type: String, default: '' },
  link:  { type: String, default: '' },
  isRead:{ type: Boolean, default: false }
}, { timestamps: true });

notificationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
