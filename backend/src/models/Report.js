const mongoose = require('mongoose');
const nextCode = require('../utils/nextCode');

const reportSchema = new mongoose.Schema({
  code:     { type: String, unique: true, sparse: true },   // human-readable, e.g. RP-311
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  against:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason:   { type: String, enum: ['fraud', 'fake profile', 'misbehaviour', 'no show', 'other'], default: 'other' },
  details:  { type: String, default: '' },
  status:   { type: String, enum: ['open', 'reviewing', 'resolved', 'dismissed'], default: 'open' },
  adminNote:{ type: String, default: '' }
}, { timestamps: true });

reportSchema.pre('validate', async function () {
  if (this.isNew && !this.code) this.code = await nextCode('report', 'RP', 300);
});

module.exports = mongoose.model('Report', reportSchema);