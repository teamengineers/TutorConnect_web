const mongoose = require('mongoose');

// text a tutor types ends up on public pages, so < and > are not allowed in it
const plain = { validator: v => !/[<>]/.test(v || ''), message: '{PATH} cannot contain < or >' };

const slotSchema = new mongoose.Schema({
  day:  { type: String, enum: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'], required: true },
  from: { type: String, default: '19:00' },   // 24h "HH:MM"
  to:   { type: String, default: '21:00' }
}, { _id: false });

const tutorSchema = new mongoose.Schema({
  user:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },

  categories:   [{ type: String, index: true }],   // curriculum categories (see TuitionRequest.CATEGORIES)
  subject:      { type: String, required: true, trim: true, validate: plain },                 // main subject
  moreSubjects: [{ subject: { type: String, validate: plain }, grades: { type: String, validate: plain } }],            // e.g. { subject:'Physics', grades:'Class 6-10' }
  grades:       { min: { type: Number, default: 5 }, max: { type: Number, default: 12 } },

  fee:      { type: Number, required: true, min: 0 },             // monthly fee (BDT)
  location: { type: String, required: true, trim: true, validate: plain },                     // area name, e.g. Mirpur
  coords:   { lat: Number, lng: Number },                         // for distance based matching
  modes:    [{ type: String, enum: ['Online', 'Offline'] }],

  experience: { type: Number, default: 0 },
  education:  { type: String, default: '', validate: plain },
  university: { type: String, default: '', validate: plain },
  bio:        { type: String, default: '', validate: plain },

  availability: [slotSchema],

  // Each uploaded document is moderated on its own by the admin (see adminController.reviewTutorDocument)
  certificates: [{
    title: String,
    file: String,
    type:   { type: String, enum: ['identity', 'qualification', 'certificate'], default: 'certificate' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    note: String,
    reviewedAt: Date,
    uploadedAt: { type: Date, default: Date.now }
  }],

  verification: {
    status:        { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    identity:      { type: Boolean, default: false },
    qualification: { type: Boolean, default: false },
    certificate:   { type: Boolean, default: false },
    note:          String,
    reviewedAt:    Date,
    reviewedBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },

  rating:       { type: Number, default: 0 },      // average overall rating
  reviewsCount: { type: Number, default: 0 },
  completed:    { type: Number, default: 0 },      // completed tuitions
  responseRate: { type: Number, default: 90 },

  // Promise Tracker: how many reviewed promises were kept (rate is a whole percent, null until reviewed)
  promiseStats: {
    kept:  { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    rate:  { type: Number, default: null }
  },

  featured:     { type: Boolean, default: false }, // premium / boosted profile
  totalEarning: { type: Number, default: 0 }
}, { timestamps: true });

tutorSchema.virtual('isVerified').get(function () {
  return this.verification.status === 'approved';
});
tutorSchema.set('toJSON', { virtuals: true });
tutorSchema.set('toObject', { virtuals: true });

tutorSchema.index({ subject: 1, location: 1, fee: 1 });

module.exports = mongoose.model('Tutor', tutorSchema);
