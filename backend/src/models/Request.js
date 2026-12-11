const mongoose = require('mongoose');

const requestSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User',  required: true },
  tutor:   { type: mongoose.Schema.Types.ObjectId, ref: 'Tutor' },  // empty = open tuition post

  subject:  { type: String, required: true },
  grade:    { type: Number, required: true },
  location: { type: String, required: true },
  budget:   { type: Number, required: true },
  mode:     { type: String, enum: ['Online', 'Offline', 'Any'], default: 'Any' },
  days:     [{ type: String }],
  preferredTime: { from: String, to: String },   // "19:00" - "21:00"
  note:     { type: String, default: '' },

  trialClass: {
    requested: { type: Boolean, default: false },
    date: Date,
    status: { type: String, enum: ['none', 'pending', 'scheduled', 'done'], default: 'none' }
  },

  matchScore: { type: Number, default: 0 },

  // set when this request continues an earlier tuition with a backup tutor (Learning Continuity)
  continuityOf: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningTrack' },

  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected', 'active', 'completed', 'cancelled'],
    default: 'pending'
  },
  respondedAt: Date
}, { timestamps: true });

module.exports = mongoose.model('Request', requestSchema);
