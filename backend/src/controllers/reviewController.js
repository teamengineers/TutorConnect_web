const Review = require('../models/Review');
const Request = require('../models/Request');
const Tutor = require('../models/Tutor');
const ah = require('../utils/asyncHandler');
const notify = require('../utils/notify');

/** POST /api/reviews   body: { tutor, teaching, communication, punctuality, text } */
exports.create = ah(async (req, res) => {
  const { tutor, teaching, communication, punctuality, text } = req.body;

  const t = await Tutor.findById(tutor);
  if (!t) return res.status(404).json({ success: false, message: 'Tutor not found' });

  // only a student who actually had a tuition with this tutor can review
  const had = await Request.findOne({
    student: req.user._id, tutor, status: { $in: ['active', 'completed'] }
  });
  if (!had) return res.status(403).json({ success: false, message: 'You can review a tutor only after a tuition with them' });

  const exists = await Review.findOne({ tutor, student: req.user._id });
  if (exists) return res.status(409).json({ success: false, message: 'You have already reviewed this tutor' });

  const review = await Review.create({
    tutor, student: req.user._id, request: had._id,
    teaching, communication, punctuality, text
  });

  await notify(t.user, {
    type: 'review', title: 'New review',
    text: `${req.user.name} rated you ${review.overall}/5.`, link: '/tutor-dashboard.html'
  });

  res.status(201).json({ success: true, review });
});

/** GET /api/reviews/tutor/:tutorId */
exports.forTutor = ah(async (req, res) => {
  const reviews = await Review.find({ tutor: req.params.tutorId, isHidden: false })
    .populate('student', 'name gender').sort('-createdAt');
  res.json({ success: true, count: reviews.length, reviews });
});

/** PUT /api/reviews/:id   (student edits own review) */
exports.update = ah(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) return res.status(404).json({ success: false, message: 'Review not found' });
  if (String(review.student) !== String(req.user._id))
    return res.status(403).json({ success: false, message: 'Not your review' });

  ['teaching', 'communication', 'punctuality', 'text'].forEach(k => {
    if (req.body[k] !== undefined) review[k] = req.body[k];
  });
  review.overall = +(((review.teaching + review.communication + review.punctuality) / 3).toFixed(1));
  await review.save();
  res.json({ success: true, review });
});

/** DELETE /api/reviews/:id  (own review, or admin) */
exports.remove = ah(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) return res.status(404).json({ success: false, message: 'Review not found' });
  if (String(review.student) !== String(req.user._id) && req.user.role !== 'admin')
    return res.status(403).json({ success: false, message: 'Not allowed' });

  await Review.findOneAndDelete({ _id: review._id });
  res.json({ success: true, message: 'Review deleted' });
});
