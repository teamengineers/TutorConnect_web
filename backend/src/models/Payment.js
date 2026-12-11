const mongoose = require('mongoose');
const nextCode = require('../utils/nextCode');

// Every money field is a WHOLE number of Taka (no decimals), so there are no
// floating-point rounding surprises when we add things up.
const taka = {
  type: Number, required: true, min: 0,
  set: v => Math.round(v),
  validate: { validator: Number.isInteger, message: '{PATH} must be a whole number of Taka' }
};

const paymentSchema = new mongoose.Schema({
  code:    { type: String, unique: true, sparse: true },   // human-readable, e.g. TXN-90121
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User',  required: true },
  tutor:   { type: mongoose.Schema.Types.ObjectId, ref: 'Tutor', required: true },
  request: { type: mongoose.Schema.Types.ObjectId, ref: 'Request' },

  fee:            taka,                                    // monthly tuition fee
  commissionRate: { type: Number, default: 5 },            // platform %
  commission:     taka,                                    // platform revenue
  tutorEarning:   taka,                                    // fee - commission
  total:          taka,                                    // what the student pays

  method: { type: String, enum: ['bKash', 'Nagad', 'Rocket', 'Card'], default: 'bKash' },
  accountMasked: { type: String, default: '' },            // 017*****678  /  **** **** **** 1234
  accountStatus: { type: String, enum: ['verified', 'unverified'], default: 'unverified' },
  status: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
  trxId:  { type: String, unique: true },
  refund: { requested: { type: Boolean, default: false }, reason: String, status: { type: String, enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' } }
}, { timestamps: true });

// Duplicate-payment guard at database level: a request can have only ONE paid
// payment at a time (a refunded one doesn't count). Stops double-clicks / races.
paymentSchema.index(
  { request: 1 },
  { unique: true, partialFilterExpression: { status: 'paid', request: { $exists: true } } }
);

// Give every new payment its TXN code (also works for seed data).
paymentSchema.pre('validate', async function () {
  if (this.isNew && !this.code) this.code = await nextCode('payment', 'TXN', 90000);
  if (this.isNew && !this.trxId) this.trxId = this.code;
});

module.exports = mongoose.model('Payment', paymentSchema);