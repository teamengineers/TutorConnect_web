const mongoose = require('mongoose');

/**
 * Feature 1 - Learning Continuity.
 * One track per tuition (Request). It records which chapters are finished / still left,
 * so that if the tutor stops, a backup tutor can resume from the same point.
 */
const chapterSchema = new mongoose.Schema({
  title:  { type: String, required: true, trim: true, maxlength: 120 },
  status: { type: String, enum: ['pending', 'in_progress', 'done'], default: 'pending' },
  doneAt: Date,
  note:   { type: String, default: '', maxlength: 300 }
});

const trackSchema = new mongoose.Schema({
  request: { type: mongoose.Schema.Types.ObjectId, ref: 'Request', required: true, unique: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
  tutor:   { type: mongoose.Schema.Types.ObjectId, ref: 'Tutor',   required: true },
  subject: { type: String, required: true },
  grade:   { type: Number },

  chapters: [chapterSchema],

  // active     -> tuition is running
  // tutor_left -> the tutor stopped; the student can pick a backup tutor
  // closed     -> tuition finished or cancelled normally
  status:     { type: String, enum: ['active', 'tutor_left', 'closed'], default: 'active' },
  leftBy:     { type: String, enum: ['tutor', 'student'] },
  leftAt:     Date,
  leftReason: { type: String, default: '', maxlength: 300 },

  // filled on the NEW track when a student continues with a backup tutor
  handoff: {
    from:          { type: mongoose.Schema.Types.ObjectId, ref: 'LearningTrack' },
    fromTutorName: String,
    shared:        { type: Boolean, default: false },   // did the student allow the new tutor to see the old record?
    sharedAt:      Date,
    resumeFrom:    String                               // first chapter that is not finished yet
  },
  // filled on the OLD track once the student has picked a backup tutor
  continuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningTrack' }
}, { timestamps: true });

trackSchema.index({ student: 1, status: 1 });
trackSchema.index({ tutor: 1, status: 1 });

trackSchema.virtual('progress').get(function () {
  const total = this.chapters.length;
  const done = this.chapters.filter(c => c.status === 'done').length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
});
trackSchema.set('toJSON', { virtuals: true });
trackSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('LearningTrack', trackSchema);
