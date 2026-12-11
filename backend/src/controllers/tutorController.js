const Tutor = require('../models/Tutor');
const User = require('../models/User');
const Review = require('../models/Review');
const ah = require('../utils/asyncHandler');
const { matchScore } = require('../utils/match');
const { tutorCard, tutorFull, badgesOf } = require('../utils/shape');

/**
 * GET /api/tutors
 * Search + filter + smart matching.
 * query: subject, location, grade, budget, mode(Online|Offline), gender(Male|Female),
 *        exp, rating, q, sort(match|rating|low|high|exp), page, limit,
 *        days=Sat,Mon  timeFrom=19:00  timeTo=21:00
 */
exports.list = ah(async (req, res) => {
  const {
    subject, location, grade, budget, mode, gender, exp, rating, q, category, badge,
    sort = 'match', page = 1, limit = 12, days, timeFrom, timeTo, verifiedOnly, verified
  } = req.query;

  const filter = {};
  if (subject)  filter.$or = [{ subject }, { 'moreSubjects.subject': subject }];
  if (location) filter.location = location;
  if (mode)     filter.modes = mode;
  if (Number(budget) > 0)   filter.fee = { $lte: Number(budget) };
  if (Number(exp) > 0)      filter.experience = { $gte: Number(exp) };
  if (Number(rating) > 0)   filter.rating = { $gte: Number(rating) };
  if (Number(grade) > 0)    { filter['grades.min'] = { $lte: Number(grade) }; filter['grades.max'] = { $gte: Number(grade) }; }
  if (verifiedOnly === 'true') filter['verification.status'] = 'approved';
  if (verified === 'true')  filter['verification.status'] = 'approved';
  if (verified === 'false') filter['verification.status'] = { $ne: 'approved' };   // new / pending teachers
  if (category) filter.categories = category;
  if (badge === 'verified') filter['verification.status'] = 'approved';
  if (badge === 'new') filter.createdAt = { $gte: new Date(Date.now() - 30 * 864e5) };
  if (badge === 'genius') Object.assign(filter, { rating: { $gte: Math.max(4.8, Number(rating) || 0) }, reviewsCount: { $gte: 10 }, completed: { $gte: 20 } });

  let tutors = await Tutor.find(filter).populate('user', 'name gender avatar isBlocked').lean();

  // drop tutors whose user account is blocked/missing
  tutors = tutors.filter(t => t.user && !t.user.isBlocked);

  if (gender) {
    const g = gender.toLowerCase().startsWith('f') ? 'f' : 'm';
    tutors = tutors.filter(t => t.user.gender === g);
  }
  if (q) {
    const needle = q.toLowerCase();
    tutors = tutors.filter(t =>
      t.user.name.toLowerCase().includes(needle) ||
      t.subject.toLowerCase().includes(needle) ||
      (t.education || '').toLowerCase().includes(needle));
  }

  const need = {
    subject, location, grade: grade ? Number(grade) : undefined,
    budget: budget ? Number(budget) : undefined, mode,
    days: days ? String(days).split(',') : undefined,
    time: (timeFrom && timeTo) ? { from: timeFrom, to: timeTo } : undefined
  };

  let data = tutors.map(t => {
    const m = matchScore(t, need);
    return tutorCard(t, { match: m.score, distance: m.distance });
  });

  const sorters = {
    match:  (a, b) => b.match - a.match,
    rating: (a, b) => b.rating - a.rating,
    low:    (a, b) => a.fee - b.fee,
    high:   (a, b) => b.fee - a.fee,
    exp:    (a, b) => b.exp - a.exp,
    new:    (a, b) => new Date(b.joined || 0) - new Date(a.joined || 0)
  };
  data.sort(sorters[sort] || sorters.match);
  // featured / boosted profiles float to the top of the first page
  data.sort((a, b) => (b.featured === true) - (a.featured === true));

  const total = data.length;
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 12));   // NaN (e.g. ?page=abc) used to break paging
  data = data.slice((p - 1) * l, p * l);

  res.json({ success: true, count: total, page: p, pages: Math.ceil(total / l) || 1, tutors: data });
});

/** GET /api/tutors/:id */
exports.getOne = ah(async (req, res) => {
  const t = await Tutor.findById(req.params.id).populate('user', 'name gender avatar').lean();
  if (!t) return res.status(404).json({ success: false, message: 'Tutor not found' });

  const reviews = await Review.find({ tutor: t._id, isHidden: false })
    .populate('student', 'name gender').sort('-createdAt').limit(20).lean();

  const agg = reviews.length ? {
    teaching:      +(reviews.reduce((s, r) => s + r.teaching, 0) / reviews.length).toFixed(1),
    communication: +(reviews.reduce((s, r) => s + r.communication, 0) / reviews.length).toFixed(1),
    punctuality:   +(reviews.reduce((s, r) => s + r.punctuality, 0) / reviews.length).toFixed(1),
    overall:       t.rating
  } : null;

  res.json({
    success: true,
    tutor: tutorFull(t),
    ratings: agg,
    reviews: reviews.map(r => ({
      id: r._id, name: r.student?.name || 'Student', g: r.student?.gender || 'm',
      rating: r.overall, text: r.text, when: r.createdAt
    }))
  });
});

/**
 * POST /api/tutors/match   (smart matching)
 * body: { subject, grade, location, budget, days[], time:{from,to}, mode, limit }
 * -> top matching tutors with a score breakdown
 */
exports.smartMatch = ah(async (req, res) => {
  const need = req.body || {};
  const filter = { 'verification.status': 'approved' };
  if (need.subject) filter.$or = [{ subject: need.subject }, { 'moreSubjects.subject': need.subject }];

  const tutors = await Tutor.find(filter).populate('user', 'name gender avatar isBlocked').lean();

  const ranked = tutors
    .filter(t => t.user && !t.user.isBlocked)
    .map(t => {
      const m = matchScore(t, need);
      return { ...tutorCard(t, { match: m.score, distance: m.distance }), breakdown: m.breakdown };
    })
    .sort((a, b) => b.match - a.match)
    .slice(0, Number(need.limit) || 10);

  res.json({ success: true, count: ranked.length, tutors: ranked });
});

/** PUT /api/tutors/me  (tutor edits own profile) */
exports.updateMyProfile = ah(async (req, res) => {
  const tutor = await Tutor.findOne({ user: req.user._id });
  if (!tutor) return res.status(404).json({ success: false, message: 'Tutor profile not found' });

  const before = { education: tutor.education, university: tutor.university };
  const allowed = ['subject', 'moreSubjects', 'grades', 'fee', 'location', 'coords',
                   'modes', 'experience', 'education', 'university', 'bio', 'availability'];
  allowed.forEach(k => { if (req.body[k] !== undefined) tutor[k] = req.body[k]; });

  // changing education/university sends the tutor back to the verification queue
  // (but only if the value really changed, so saving an unchanged form doesn't drop the badge)
  if ((req.body.education !== undefined && req.body.education !== before.education) ||
      (req.body.university !== undefined && req.body.university !== before.university)) {
    tutor.verification.status = 'pending';
    tutor.verification.qualification = false;
  }
  await tutor.save();
  res.json({ success: true, tutor });
});

/** POST /api/tutors/me/certificates  (multipart: file, title, type = identity | qualification | certificate) */
exports.uploadCertificate = ah(async (req, res) => {
  const tutor = await Tutor.findOne({ user: req.user._id });
  if (!tutor) return res.status(404).json({ success: false, message: 'Tutor profile not found' });
  if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });

  const type = ['identity', 'qualification', 'certificate'].includes(req.body.type) ? req.body.type : 'certificate';
  tutor.certificates.push({ title: req.body.title || req.file.originalname, file: `/uploads/${req.file.filename}`, type, status: 'pending' });
  tutor.verification.status = 'pending';
  await tutor.save();
  res.status(201).json({ success: true, certificates: tutor.certificates });
});

/** POST /api/tutors/:id/favorite   (student toggles favorite) */
exports.toggleFavorite = ah(async (req, res) => {
  const id = req.params.id;
  if (!(await Tutor.exists({ _id: id }))) return res.status(404).json({ success: false, message: 'Tutor not found' });
  const idx = req.user.favorites.findIndex(f => String(f) === id);
  if (idx > -1) req.user.favorites.splice(idx, 1);
  else req.user.favorites.push(id);
  await req.user.save();
  res.json({ success: true, favorited: idx === -1, favorites: req.user.favorites });
});

/** GET /api/tutors/favorites/mine */
exports.myFavorites = ah(async (req, res) => {
  const user = await User.findById(req.user._id).populate({
    path: 'favorites', populate: { path: 'user', select: 'name gender avatar' }
  }).lean();
  res.json({ success: true, tutors: (user.favorites || []).map(t => tutorCard(t)) });
});

/** GET /api/tutors/compare?ids=a,b,c */
exports.compare = ah(async (req, res) => {
  const ids = String(req.query.ids || '').split(',').filter(Boolean).slice(0, 4);
  const tutors = await Tutor.find({ _id: { $in: ids } }).populate('user', 'name gender avatar').lean();
  res.json({ success: true, tutors: tutors.map(t => tutorFull(t)) });
});


/** GET /api/tutors/category-stats  -> per curriculum category: how many tutors are available + top tutors */
exports.categoryStats = ah(async (req, res) => {
  const { CATEGORIES } = require('../models/TuitionRequest');
  const all = await Tutor.find({ 'verification.status': { $ne: 'rejected' } })
    .populate('user', 'name gender avatar isBlocked').lean();
  const ok = all.filter(t => t.user && !t.user.isBlocked);
  const data = CATEGORIES.map(category => {
    const list = ok.filter(t => (t.categories || []).includes(category));
    const fees = list.map(t => t.fee).filter(Boolean);
    const rated = list.filter(t => t.rating > 0);
    const top = list.slice().sort((a, b) => (b.featured - a.featured) || (b.rating - a.rating) || (b.reviewsCount - a.reviewsCount)).slice(0, 5).map(t => tutorCard(t));
    return {
      category,
      tutors: list.length,
      verified: list.filter(t => t.verification?.status === 'approved').length,
      genius: list.filter(t => badgesOf(t).includes('genius')).length,
      newTeachers: list.filter(t => badgesOf(t).includes('new')).length,
      bookable: list.filter(t => (t.availability || []).length > 0).length,
      avgFee: fees.length ? Math.round(fees.reduce((a, b) => a + b, 0) / fees.length) : 0,
      minFee: fees.length ? Math.min(...fees) : 0,
      avgRating: rated.length ? +(rated.reduce((a, b) => a + b.rating, 0) / rated.length).toFixed(1) : 0,
      top
    };
  });
  res.json({ success: true, total: ok.length, data });
});
