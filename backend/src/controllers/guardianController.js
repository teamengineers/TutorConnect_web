const crypto = require('crypto');
const Request = require('../models/Request');
const Tutor = require('../models/Tutor');
const ClassNote = require('../models/ClassNote');
const GuardianPass = require('../models/GuardianPass');
const LearningTrack = require('../models/LearningTrack');
const TutorPromise = require('../models/TutorPromise');
const ah = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const notify = require('../utils/notify');

const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const PASS_DAYS = () => Number(process.env.GUARDIAN_PASS_DAYS || 90);
const MAX_PASSES_PER_REQUEST = 3;

/* ======================= tutor: 3-line class notes ======================= */

/** POST /api/guardian/notes   body: { request, covered, homework, weakness, date? }   (tutor) */
exports.addNote = ah(async (req, res) => {
  const tutor = await Tutor.findOne({ user: req.user._id });
  if (!tutor) throw new AppError('Tutor profile not found', 404);

  const request = await Request.findById(req.body.request);
  if (!request || String(request.tutor) !== String(tutor._id)) throw new AppError('This is not one of your tuitions', 403);
  if (!['accepted', 'active'].includes(request.status)) throw new AppError('Class notes can be written only for a running tuition', 400);

  const covered = String(req.body.covered || '').trim();
  if (!covered) throw new AppError('Write what was taught in this class', 400);

  let date = new Date();
  if (req.body.date) {
    date = new Date(req.body.date);
    if (isNaN(date) || date > new Date(Date.now() + 864e5)) throw new AppError('Invalid class date', 400);
  }

  const note = await ClassNote.create({
    request: request._id, tutor: tutor._id, student: request.student, date,
    covered, homework: req.body.homework, weakness: req.body.weakness
  });

  await notify(request.student, {
    type: 'guardian', title: 'New class note',
    text: `${req.user.name} added a note for ${request.subject}.`, link: '/view.html?v=guardian'
  });
  res.status(201).json({ success: true, note });
});

/** GET /api/guardian/notes?request=ID   (the student or the tutor of that tuition) */
exports.listNotes = ah(async (req, res) => {
  const filter = {};
  if (req.user.role === 'tutor') {
    const tutor = await Tutor.findOne({ user: req.user._id });
    if (!tutor) throw new AppError('Tutor profile not found', 404);
    filter.tutor = tutor._id;
  } else {
    filter.student = req.user._id;
  }
  if (req.query.request) filter.request = req.query.request;

  const notes = await ClassNote.find(filter)
    .populate('request', 'subject grade')
    .populate({ path: 'tutor', select: 'user', populate: { path: 'user', select: 'name' } })
    .populate('student', 'name')
    .sort('-date').limit(100);
  res.json({ success: true, count: notes.length, notes });
});

/** DELETE /api/guardian/notes/:id   (the tutor who wrote it) */
exports.removeNote = ah(async (req, res) => {
  const tutor = await Tutor.findOne({ user: req.user._id });
  const note = tutor && await ClassNote.findOne({ _id: req.params.id, tutor: tutor._id });
  if (!note) throw new AppError('Note not found', 404);
  await note.deleteOne();
  res.json({ success: true, message: 'Note deleted' });
});

/* ======================= student: guardian links ======================= */

/** POST /api/guardian/passes   body: { request, guardianName }  -> returns the secret link ONCE */
exports.createPass = ah(async (req, res) => {
  const request = await Request.findById(req.body.request);
  if (!request || String(request.student) !== String(req.user._id)) throw new AppError('This is not your tuition', 403);
  if (!request.tutor || !['accepted', 'active', 'completed'].includes(request.status))
    throw new AppError('A guardian link can be created for an accepted, running or completed tuition', 400);

  const live = await GuardianPass.countDocuments({ request: request._id, revoked: false, expiresAt: { $gt: new Date() } });
  if (live >= MAX_PASSES_PER_REQUEST) throw new AppError(`You can have ${MAX_PASSES_PER_REQUEST} active links per tuition. Revoke one first.`, 409);

  const token = crypto.randomBytes(24).toString('hex');           // 192 bits of randomness
  const pass = await GuardianPass.create({
    student: req.user._id, request: request._id,
    guardianName: String(req.body.guardianName || 'Guardian').trim().slice(0, 60) || 'Guardian',
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + PASS_DAYS() * 864e5)
  });
  // the plain token is returned only here; afterwards only its hash exists
  res.status(201).json({ success: true, pass, token, path: `/guardian.html?t=${token}` });
});

/** GET /api/guardian/passes   (student) */
exports.myPasses = ah(async (req, res) => {
  const passes = await GuardianPass.find({ student: req.user._id })
    .populate({ path: 'request', select: 'subject tutor', populate: { path: 'tutor', select: 'user', populate: { path: 'user', select: 'name' } } })
    .sort('-createdAt').limit(100).lean();
  const now = new Date();
  res.json({
    success: true, count: passes.length,
    passes: passes.map(p => ({ ...p, tokenHash: undefined, state: p.revoked ? 'revoked' : p.expiresAt <= now ? 'expired' : 'active' }))
  });
});

/** DELETE /api/guardian/passes/:id   (student revokes a link - it stops working at once) */
exports.revokePass = ah(async (req, res) => {
  const pass = await GuardianPass.findOne({ _id: req.params.id, student: req.user._id });
  if (!pass) throw new AppError('Link not found', 404);
  pass.revoked = true;
  await pass.save();
  res.json({ success: true, message: 'Link revoked' });
});

/* ======================= public: what the guardian sees ======================= */

/**
 * GET /api/guardian/view/:token   (NO login)
 * Read-only. Shows names, chapter progress, promises and class notes - never emails, phone numbers or payments.
 */
exports.view = ah(async (req, res) => {
  const token = String(req.params.token || '');
  const pass = /^[a-f0-9]{48}$/.test(token) && await GuardianPass.findOne({ tokenHash: sha256(token) });
  if (!pass || pass.revoked || pass.expiresAt <= new Date()) throw new AppError('This link is invalid or has expired', 404);

  const request = await Request.findById(pass.request)
    .populate('student', 'name grade')
    .populate({ path: 'tutor', select: 'user subject verification', populate: { path: 'user', select: 'name' } });
  if (!request) throw new AppError('This link is invalid or has expired', 404);

  const [notes, track, promises] = await Promise.all([
    ClassNote.find({ request: request._id }).sort('-date').limit(30).lean(),
    LearningTrack.findOne({ request: request._id }),
    TutorPromise.find({ request: request._id }).sort('createdAt').lean()
  ]);

  GuardianPass.updateOne({ _id: pass._id }, { $inc: { views: 1 }, lastViewedAt: new Date() }).catch(() => {});

  // never cache a page that is protected only by its link; keep it out of search engines
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' });
  res.json({
    success: true,
    guardian: {
      guardianName: pass.guardianName, expiresAt: pass.expiresAt,
      student: { name: request.student.name, grade: request.grade },
      tutor: { name: request.tutor && request.tutor.user ? request.tutor.user.name : 'Tutor', verified: !!(request.tutor && request.tutor.verification && request.tutor.verification.status === 'approved') },
      subject: request.subject, status: request.status
    },
    progress: track ? { ...track.progress, chapters: track.chapters.map(c => ({ title: c.title, status: c.status })) } : { done: 0, total: 0, percent: 0, chapters: [] },
    promises: promises.map(p => ({ text: p.text, status: p.status, dueDate: p.dueDate })),
    notes: notes.map(n => ({ date: n.date, covered: n.covered, homework: n.homework, weakness: n.weakness }))
  });
});
