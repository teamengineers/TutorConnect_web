const mongoose = require('mongoose');

/**
 * Feature 2 - Promise Tracker.
 * (Named TutorPromise so it never clashes with the JavaScript built-in `Promise`.)
 * At the start of a tuition the tutor makes 2-3 promises; the student later marks each
 * one as kept or not kept. The share of kept promises becomes the "Promise Kept: 87%" badge.
 */
const promiseSchema = new mongoose.Schema({
  request: { type: mongoose.Schema.Types.ObjectId, ref: 'Request', required: true },
  tutor:   { type: mongoose.Schema.Types.ObjectId, ref: 'Tutor',   required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },

  text:    { type: String, required: true, trim: true, minlength: 5, maxlength: 200 },
  dueDate: { type: Date, required: true },           // when the student is expected to review it

  status:      { type: String, enum: ['pending', 'kept', 'broken'], default: 'pending' },
  studentNote: { type: String, default: '', maxlength: 300 },
  reviewedAt:  Date
}, { timestamps: true });

promiseSchema.index({ request: 1 });
promiseSchema.index({ tutor: 1, status: 1 });
promiseSchema.index({ student: 1, status: 1 });

module.exports = mongoose.model('TutorPromise', promiseSchema);
