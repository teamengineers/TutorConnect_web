const Request = require('../models/Request');
const Tutor = require('../models/Tutor');
const TutorPromise = require('../models/TutorPromise');
const ah = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const notify = require('../utils/notify');
const { recomputeTutorStats, BADGE_MIN } = require('../utils/promiseStats');

const MAX_PER_REQUEST = 3;
const PERIOD_DAYS = () => Number(process.env.PROMISE_PERIOD_DAYS || 30);

const POPULATE = [
  { path: 'request', select: 'subject grade status' },
  { path: 'tutor', select: 'promiseStats user', populate: { path: 'user', select: 'name gender' } },
  { path: 'student', select: 'name gender' }
];

/** POST /api/promises   body: { request, text, dueDate? }   (tutor makes a promise to a student) */
exports.create = ah(async (req, res) => {
  const tutor = await Tutor.findOne({ user: req.user._id });
  if (!tutor) throw new AppError('Tutor profile not found', 404);

  const request = await Request.findById(req.body.request);
  if (!request || String(request.tutor) !== String(tutor._id)) throw new AppError('This is not one of your tuitions', 403);
  if (!['accepted', 'active'].includes(request.status)) throw new AppError('You can make promises only for an accepted or running tuition', 400);

  const text = String(req.body.text || '').trim();
  if (text.length < 5 || text.length > 200) throw new AppError('A promise must be 5 to 200 characters long', 400);

  const count = await TutorPromise.countDocuments({ request: request._id });
  if (count >= MAX_PER_REQUEST) throw new AppError(`You can make at most ${MAX_PER_REQUEST} promises per tuition`, 409);

  // the student reviews it when it is due - default: one period (30 days) from now
  let dueDate = new Date(Date.now() + PERIOD_DAYS() * 864e5);
  if (req.body.dueDate) {
    const d = new Date(req.body.dueDate);
    if (isNaN(d) || d <= new Date() || d > new Date(Date.now() + 365 * 864e5)) throw new AppError('Choose a due date within the next year', 400);
    dueDate = d;
  }

  const promise = await TutorPromise.create({ request: request._id, tutor: tutor._id, student: request.student, text, dueDate });

  await notify(request.student, {
    type: 'promise', title: 'Your tutor made a promise',
    text: `${req.user.name}: "${text}". You can mark it kept or not kept when it is due.`, link: '/view.html?v=promises'
  });
  res.status(201).json({ success: true, promise });
});

/** GET /api/promises/my  -> student: promises made to me / tutor: promises I made */
exports.mine = ah(async (req, res) => {
  let filter;
  if (req.user.role === 'tutor') {
    const tutor = await Tutor.findOne({ user: req.user._id });
    if (!tutor) throw new AppError('Tutor profile not found', 404);
    filter = { tutor: tutor._id };
  } else {
    filter = { student: req.user._id };
  }
  const promises = await TutorPromise.find(filter).populate(POPULATE).sort('-createdAt').limit(200);
  res.json({ success: true, count: promises.length, promises });
});

/** PUT /api/promises/:id/review   body: { verdict: 'kept'|'broken', note }   (student) */
exports.review = ah(async (req, res) => {
  const promise = await TutorPromise.findById(req.params.id).populate({ path: 'tutor', select: 'user' });
  if (!promise) throw new AppError('Promise not found', 404);
  if (String(promise.student) !== String(req.user._id)) throw new AppError('Only the student this promise was made to can review it', 403);
  if (promise.status !== 'pending') throw new AppError('This promise has already been reviewed', 409);

  const { verdict, note } = req.body;
  if (!['kept', 'broken'].includes(verdict)) throw new AppError("verdict must be 'kept' or 'broken'", 400);

  // optional strict mode: the review opens only once the promise is due
  if (process.env.PROMISE_REVIEW_AFTER_DUE === 'true' && new Date() < promise.dueDate)
    throw new AppError(`You can review this promise from ${promise.dueDate.toDateString()}`, 400);

  promise.status = verdict;
  promise.studentNote = String(note || '').slice(0, 300);
  promise.reviewedAt = new Date();
  await promise.save();

  const stats = await recomputeTutorStats(promise.tutor._id);
  await notify(promise.tutor.user, {
    type: 'promise', title: verdict === 'kept' ? 'Promise marked as kept' : 'Promise marked as not kept',
    text: `"${promise.text}" - your Promise Kept score is now ${stats.rate}%.`, link: '/view.html?v=promises'
  });
  res.json({ success: true, promise, stats });
});

/** DELETE /api/promises/:id   (tutor, only before the student has reviewed it) */
exports.remove = ah(async (req, res) => {
  const tutor = await Tutor.findOne({ user: req.user._id });
  const promise = tutor && await TutorPromise.findOne({ _id: req.params.id, tutor: tutor._id });
  if (!promise) throw new AppError('Promise not found', 404);
  if (promise.status !== 'pending') throw new AppError('A reviewed promise cannot be deleted', 400);
  await promise.deleteOne();
  res.json({ success: true, message: 'Promise deleted' });
});

/** GET /api/promises/tutor/:tutorId   (public) -> the numbers behind the "Promise Kept" badge */
exports.tutorSummary = ah(async (req, res) => {
  const tutor = await Tutor.findById(req.params.tutorId).select('promiseStats');
  if (!tutor) throw new AppError('Tutor not found', 404);
  const s = tutor.promiseStats || {};
  res.json({
    success: true,
    kept: s.kept || 0, total: s.total || 0, rate: s.rate == null ? null : s.rate,
    badgeVisible: (s.total || 0) >= BADGE_MIN()
  });
});
