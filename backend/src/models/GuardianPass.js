const mongoose = require('mongoose');

/**
 * Feature 3 - Guardian Pass (part 2).
 * A read-only link the student shares with a parent. The parent needs no account.
 * Only a SHA-256 hash of the secret token is stored, so a database leak cannot reveal live links.
 */
const guardianPassSchema = new mongoose.Schema({
  student:  { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
  request:  { type: mongoose.Schema.Types.ObjectId, ref: 'Request', required: true },
  guardianName: { type: String, default: 'Guardian', trim: true, maxlength: 60 },

  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
  revoked:   { type: Boolean, default: false },

  views:        { type: Number, default: 0 },
  lastViewedAt: Date
}, { timestamps: true });

guardianPassSchema.index({ student: 1, request: 1 });

module.exports = mongoose.model('GuardianPass', guardianPassSchema);
