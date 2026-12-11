const mongoose = require('mongoose');

/**
 * Feature 3 - Guardian Pass (part 1).
 * A short 3-line note the tutor writes after every class:
 * what was taught, the homework, and where the student is weak.
 */
const classNoteSchema = new mongoose.Schema({
  request: { type: mongoose.Schema.Types.ObjectId, ref: 'Request', required: true },
  tutor:   { type: mongoose.Schema.Types.ObjectId, ref: 'Tutor',   required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },

  date:     { type: Date, default: Date.now },
  covered:  { type: String, required: true, trim: true, maxlength: 300 },   // line 1: what was taught
  homework: { type: String, default: '', trim: true, maxlength: 300 },      // line 2: homework
  weakness: { type: String, default: '', trim: true, maxlength: 300 }       // line 3: weak areas
}, { timestamps: true });

classNoteSchema.index({ request: 1, date: -1 });

module.exports = mongoose.model('ClassNote', classNoteSchema);
