const mongoose = require('mongoose');

/**
 * Course-completion certificate uploaded by a student (course participant).
 * It stays "pending" until an admin approves or rejects it in the admin panel.
 */
const certificateSchema = new mongoose.Schema({
  user:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title:     { type: String, required: [true, 'Certificate title is required'], trim: true, maxlength: 120 },
  course:    { type: String, trim: true, maxlength: 120, default: '' },
  institute: { type: String, trim: true, maxlength: 120, default: '' },
  issuedOn:  Date,
  file:      { type: String, required: true },            // /uploads/<name>

  status:     { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  note:       { type: String, default: '' },              // admin's reason (shown to the student)
  reviewedAt: Date,
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

certificateSchema.index({ user: 1, createdAt: -1 });
certificateSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Certificate', certificateSchema);
