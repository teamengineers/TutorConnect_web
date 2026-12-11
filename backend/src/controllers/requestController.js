const Request = require('../models/Request');
const Tutor = require('../models/Tutor');
const ah = require('../utils/asyncHandler');
const notify = require('../utils/notify');
const { matchScore } = require('../utils/match');
const { onRequestStatusChange } = require('../utils/continuity');

/** POST /api/requests   (student sends a tuition request) */
exports.create = ah(async (req, res) => {
  const { tutor, subject, grade, location, budget, mode, days, preferredTime, note, trialClass } = req.body;

  let score = 0;
  let tutorDoc = null;
  if (tutor) {
    tutorDoc = await Tutor.findById(tutor).populate('user', 'name');
    if (!tutorDoc) return res.status(404).json({ success: false, message: 'Tutor not found' });

    const dup = await Request.findOne({ student: req.user._id, tutor, status: { $in: ['pending', 'accepted', 'active'] } });
    if (dup) return res.status(409).json({ success: false, message: 'You already have an open request with this tutor' });

    score = matchScore(tutorDoc.toObject(), {
      subject, grade, location, budget, mode,
      days, time: preferredTime
    }).score;
  }

  const request = await Request.create({
    student: req.user._id, tutor: tutor || undefined,
    subject, grade, location, budget, mode, days, preferredTime, note,
    matchScore: score,
    trialClass: trialClass ? { requested: true, status: 'pending', date: trialClass.date } : undefined
  });

  if (tutorDoc) {
    await notify(tutorDoc.user._id, {
      type: 'request',
      title: 'New tuition request',
      text: `${req.user.name} sent you a request for ${subject} (Class ${grade}).`,
      link: '/tutor-dashboard.html'
    });
  }

  res.status(201).json({ success: true, request });
});

/** GET /api/requests/my   (student: own requests) */
exports.myRequests = ah(async (req, res) => {
  const filter = { student: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  const requests = await Request.find(filter)
    .populate({ path: 'tutor', populate: { path: 'user', select: 'name gender' } })
    .sort('-createdAt');
  res.json({ success: true, count: requests.length, requests });
});

/** GET /api/requests/incoming   (tutor: requests sent to me) */
exports.incoming = ah(async (req, res) => {
  const tutor = await Tutor.findOne({ user: req.user._id });
  if (!tutor) return res.status(404).json({ success: false, message: 'Tutor profile not found' });

  const filter = { tutor: tutor._id };
  if (req.query.status) filter.status = req.query.status;
  const requests = await Request.find(filter).populate('student', 'name gender grade location').sort('-createdAt');
  res.json({ success: true, count: requests.length, requests });
});

/** GET /api/requests/open   (tutor: open tuition posts that fit me) */
exports.openPosts = ah(async (req, res) => {
  const tutor = await Tutor.findOne({ user: req.user._id }).lean();
  if (!tutor) return res.status(404).json({ success: false, message: 'Tutor profile not found' });

  const posts = await Request.find({ tutor: { $exists: false }, status: 'pending' })
    .populate('student', 'name gender').sort('-createdAt').lean();

  const ranked = posts.map(p => ({
    ...p,
    matchScore: matchScore(tutor, {
      subject: p.subject, grade: p.grade, location: p.location,
      budget: p.budget, mode: p.mode, days: p.days, time: p.preferredTime
    }).score
  })).sort((a, b) => b.matchScore - a.matchScore);

  res.json({ success: true, count: ranked.length, requests: ranked });
});

/** PUT /api/requests/:id/status   body: { status, note } */
exports.updateStatus = ah(async (req, res) => {
  const { status } = req.body;
  const allowed = ['accepted', 'rejected', 'active', 'completed', 'cancelled'];
  if (!allowed.includes(status))
    return res.status(400).json({ success: false, message: 'Invalid status' });

  const request = await Request.findById(req.params.id)
    .populate('student', 'name')
    .populate({ path: 'tutor', populate: { path: 'user', select: 'name' } });
  if (!request) return res.status(404).json({ success: false, message: 'Request not found' });

  const isStudent = !!request.student && String(request.student._id) === String(req.user._id);
  const isTutor = !!(request.tutor && request.tutor.user) && String(request.tutor.user._id) === String(req.user._id);
  if (!isStudent && !isTutor && req.user.role !== 'admin')
    return res.status(403).json({ success: false, message: 'Not your request' });

  // a student may only cancel; accept/reject belongs to the tutor
  if (isStudent && !['cancelled', 'completed'].includes(status))
    return res.status(403).json({ success: false, message: 'A student can only cancel or complete a request' });

  // only sensible transitions: a finished request can't be re-opened, and "completed"
  // can't be applied twice (it bumps the tutor's completed counter)
  const FLOW = {
    pending:   ['accepted', 'rejected', 'active', 'cancelled'],
    accepted:  ['active', 'completed', 'cancelled'],
    active:    ['completed', 'cancelled'],
    rejected:  [], completed: [], cancelled: []
  };
  if (!(FLOW[request.status] || []).includes(status))
    return res.status(400).json({ success: false, message: `A ${request.status} request cannot be changed to ${status}` });

  request.status = status;
  request.respondedAt = new Date();
  await request.save();

  if (status === 'completed' && request.tutor) {
    await Tutor.findByIdAndUpdate(request.tutor._id, { $inc: { completed: 1 } });
  }

  // Learning Continuity: close the learning record, or mark "tutor left" when the tutor cancels
  await onRequestStatusChange(request, status, isTutor);

  const target = isTutor ? (request.student && request.student._id) : (request.tutor && request.tutor.user && request.tutor.user._id);
  if (target) {
    await notify(target, {
      type: 'request',
      title: `Request ${status}`,
      text: `Your tuition request for ${request.subject} is now ${status}.`,
      link: isTutor ? '/student-dashboard.html' : '/tutor-dashboard.html'
    });
  }

  res.json({ success: true, request });
});

/** POST /api/requests/:id/trial   body: { date } */
exports.trialClass = ah(async (req, res) => {
  const request = await Request.findById(req.params.id)
    .populate({ path: 'tutor', populate: { path: 'user', select: 'name' } });
  if (!request) return res.status(404).json({ success: false, message: 'Request not found' });

  const isStudent = String(request.student) === String(req.user._id);
  const isTutor = !!(request.tutor && request.tutor.user) && String(request.tutor.user._id) === String(req.user._id);
  if (!isStudent && !isTutor && req.user.role !== 'admin')
    return res.status(403).json({ success: false, message: 'Not your request' });

  // only the tutor (or admin) may move a trial to scheduled/done; a student can only (re)request one
  const wanted = req.body.status;
  const status = (!isStudent && ['pending', 'scheduled', 'done'].includes(wanted)) ? wanted : 'pending';
  request.trialClass = { requested: true, date: req.body.date, status };
  await request.save();

  if (isStudent && request.tutor && request.tutor.user) {
    await notify(request.tutor.user._id, {
      type: 'trial', title: 'Trial class request',
      text: `${req.user.name} requested a trial class for ${request.subject}.`,
      link: '/tutor-dashboard.html'
    });
  }
  res.json({ success: true, request });
});
