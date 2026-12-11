const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema({
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
  lastMessage:  { text: String, sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, at: Date },
  unread: { type: Map, of: Number, default: {} }     // userId -> unread count
}, { timestamps: true });

conversationSchema.index({ participants: 1 });

module.exports = mongoose.model('Conversation', conversationSchema);
