const mongoose = require('mongoose');
const nextCode = require('../utils/nextCode');

// Whole Taka only (same rule as the Payment model) - no floating point surprises.
const taka = {
  type: Number, required: true, min: 0,
  set: v => Math.round(v),
  validate: { validator: Number.isInteger, message: '{PATH} must be a whole number of Taka' }
};

/**
 * Feature 4 - Session Escrow.
 * The student pays for ONE class. The money is held by the platform and moves to the tutor
 * only after both sides confirm the class happened (or automatically after the 48 hour window).
 *
 *   held      -> money is with the platform
 *   released  -> money went to the tutor's earnings
 *   refunded  -> money went back to the student
 *   disputed  -> someone raised a problem; an admin decides
 */
const escrowSchema = new mongoose.Schema({
  code:    { type: String, unique: true, sparse: true },     // ESC-80001 ...
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
  tutor:   { type: mongoose.Schema.Types.ObjectId, ref: 'Tutor',   required: true },
  request: { type: mongoose.Schema.Types.ObjectId, ref: 'Request', required: true },

  topic:       { type: String, default: '', trim: true, maxlength: 120 },
  scheduledAt: { type: Date, required: true },                // when the class is planned

  fee:            taka,                                       // price of this one class
  commissionRate: { type: Number, default: 5 },
  commission:     taka,
  tutorEarning:   taka,                                       // fee - commission
  total:          taka,                                       // what the student paid

  method:        { type: String, enum: ['bKash', 'Nagad', 'Rocket', 'Card'], default: 'bKash' },
  accountMasked: { type: String, default: '' },

  status: { type: String, enum: ['held', 'released', 'refunded', 'disputed'], default: 'held' },

  studentConfirmedAt: Date,
  tutorConfirmedAt:   Date,
  releaseAt:          Date,                                   // auto-release deadline (only while held)

  releasedAt: Date,
  releasedBy: { type: String, enum: ['both', 'auto', 'admin'] },
  refundedAt: Date,
  refundReason: { type: String, default: '', maxlength: 300 },

  dispute: {
    by:         { type: String, enum: ['student', 'tutor'] },
    reason:     { type: String, maxlength: 300 },
    at:         Date,
    resolution: { type: String, enum: ['release', 'refund'] },
    adminNote:  { type: String, maxlength: 300 },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: Date
  }
}, { timestamps: true });

escrowSchema.index({ status: 1, releaseAt: 1 });
escrowSchema.index({ student: 1, createdAt: -1 });
escrowSchema.index({ tutor: 1, createdAt: -1 });

escrowSchema.pre('validate', async function () {
  if (this.isNew && !this.code) this.code = await nextCode('escrow', 'ESC', 80000);
});

module.exports = mongoose.model('EscrowSession', escrowSchema);
