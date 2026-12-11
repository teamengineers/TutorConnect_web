const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  tutor:   { type: mongoose.Schema.Types.ObjectId, ref: 'Tutor', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User',  required: true },
  request: { type: mongoose.Schema.Types.ObjectId, ref: 'Request' },

  teaching:      { type: Number, min: 1, max: 5, required: true },
  communication: { type: Number, min: 1, max: 5, required: true },
  punctuality:   { type: Number, min: 1, max: 5, required: true },
  overall:       { type: Number, min: 1, max: 5 },

  text:     { type: String, default: '', maxlength: 600 },
  isHidden: { type: Boolean, default: false }     // admin can hide inappropriate reviews
}, { timestamps: true });

reviewSchema.index({ tutor: 1, student: 1 }, { unique: true });  // one review per student per tutor

reviewSchema.pre('validate', function (next) {
  if (!this.overall) {
    this.overall = +(((this.teaching + this.communication + this.punctuality) / 3).toFixed(1));
  }
  next();
});

// recalculate the tutor's average rating after a review is saved or deleted
reviewSchema.statics.recalc = async function (tutorId) {
  const agg = await this.aggregate([
    { $match: { tutor: new mongoose.Types.ObjectId(tutorId), isHidden: false } },
    { $group: { _id: '$tutor', avg: { $avg: '$overall' }, n: { $sum: 1 } } }
  ]);
  const { avg = 0, n = 0 } = agg[0] || {};
  await mongoose.model('Tutor').findByIdAndUpdate(tutorId, {
    rating: +avg.toFixed(1), reviewsCount: n
  });
};

reviewSchema.post('save', function () { this.constructor.recalc(this.tutor); });
reviewSchema.post('findOneAndDelete', function (doc) { if (doc) doc.constructor.recalc(doc.tutor); });

module.exports = mongoose.model('Review', reviewSchema);
