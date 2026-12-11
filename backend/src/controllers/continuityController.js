const Request = require('../models/Request');
const Tutor = require('../models/Tutor');
const LearningTrack = require('../models/LearningTrack');
const ah = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const notify = require('../utils/notify');
const { matchScore } = require('../utils/match');
const { tutorCard } = require('../utils/shape');
const { ensureTrack } = require('../utils/continuity');

const POPULATE = [
  { path: 'tutor', populate: { path: 'user', select: 'name gender avatar' } },
  { path: 'student', select: 'name gender' }
];

/** loads a track and checks that the logged-in user belongs to it */
async function loadTrack(req, { as } = {}) {
  const track = await LearningTrack.findById(req.params.id).populate(POPULATE);
  if (!track) throw new AppError('Learning record not found', 404);

  const isStudent = String(track.student._id) === String(req.user._id);
  const isTutor = !!(track.tutor && track.tutor.user) && String(track.tutor.user._id) === String(req.user._id);
  if (!isStudent && !isTutor) throw new AppError('Not your learning record', 403);
  if (as === 'student' && !isStudent) throw new AppError('Only the student can do this', 403);
  if (as === 'tutor' && !isTutor) throw new AppError('Only the tutor can do this', 403);
  return { track, isStudent, isTutor };
}

/** GET /api/continuity/my  -> student: my learning records / tutor: records of my students */
exports.mine = ah(async (req, res) => {
  let filter;
  if (req.user.role === 'tutor') {
    const tutor = await Tutor.findOne({ user: req.user._id });
    if (!tutor) throw new AppError('Tutor profile not found', 404);
    const reqs = await Request.find({ tutor: tutor._id, status: { $in: ['accepted', 'active'] } });
    await Promise.all(reqs.map(ensureTrack));          // make sure every running tuition has a record
    filter = { tutor: tutor._id, status: { $ne: 'closed' } };
  } else {
    const reqs = await Request.find({ student: req.user._id, tutor: { $exists: true }, status: { $in: ['accepted', 'active'] } });
    await Promise.all(reqs.map(ensureTrack));
    filter = { student: req.user._id };
  }
  const tracks = await LearningTrack.find(filter).populate(POPULATE).sort('-updatedAt').limit(100);
  res.json({ success: true, count: tracks.length, tracks });
});

/** POST /api/continuity/:id/chapters   body: { chapters: ['Algebra', 'Geometry'] }   (tutor adds chapters) */
exports.addChapters = ah(async (req, res) => {
  const { track } = await loadTrack(req, { as: 'tutor' });
  if (track.status !== 'active') throw new AppError('This tuition is not running any more', 400);

  const titles = (Array.isArray(req.body.chapters) ? req.body.chapters : [])
    .map(t => String(t || '').trim()).filter(Boolean);
  if (!titles.length) throw new AppError('Add at least one chapter name', 400);
  if (titles.some(t => t.length > 120)) throw new AppError('A chapter name can be 120 characters at most', 400);
  if (track.chapters.length + titles.length > 60) throw new AppError('A tuition can have 60 chapters at most', 400);

  titles.forEach(title => track.chapters.push({ title }));
  await track.save();
  res.status(201).json({ success: true, track });
});

/** PUT /api/continuity/:id/chapters/:chId   body: { status: 'pending'|'in_progress'|'done', note }  (tutor) */
exports.updateChapter = ah(async (req, res) => {
  const { track } = await loadTrack(req, { as: 'tutor' });
  if (track.status !== 'active') throw new AppError('This tuition is not running any more', 400);

  const ch = track.chapters.id(req.params.chId);
  if (!ch) throw new AppError('Chapter not found', 404);

  const { status, note } = req.body;
  if (status !== undefined) {
    if (!['pending', 'in_progress', 'done'].includes(status)) throw new AppError('Invalid chapter status', 400);
    ch.status = status;
    ch.doneAt = status === 'done' ? new Date() : undefined;
  }
  if (note !== undefined) ch.note = String(note).slice(0, 300);
  await track.save();

  if (status === 'done') {
    const p = track.progress;
    await notify(track.student._id, {
      type: 'progress', title: 'Chapter completed',
      text: `${track.tutor.user.name} finished "${ch.title}" with you (${p.done}/${p.total} chapters done).`,
      link: '/view.html?v=progress'
    });
  }
  res.json({ success: true, track });
});

/** DELETE /api/continuity/:id/chapters/:chId   (tutor, only a chapter that has not been started) */
exports.removeChapter = ah(async (req, res) => {
  const { track } = await loadTrack(req, { as: 'tutor' });
  const ch = track.chapters.id(req.params.chId);
  if (!ch) throw new AppError('Chapter not found', 404);
  if (ch.status !== 'pending') throw new AppError('Only a chapter that has not started can be removed', 400);
  ch.deleteOne();
  await track.save();
  res.json({ success: true, track });
});

/**
 * POST /api/continuity/:id/leave   body: { reason }
 * The tutor stops teaching - or the student reports that the tutor disappeared.
 * The running request is cancelled and the learning record is kept for the next tutor.
 */
exports.leave = ah(async (req, res) => {
  const { track, isTutor } = await loadTrack(req);
  if (track.status !== 'active') throw new AppError('This tuition has already ended', 400);

  track.status = 'tutor_left';
  track.leftBy = isTutor ? 'tutor' : 'student';
  track.leftAt = new Date();
  track.leftReason = String(req.body.reason || '').slice(0, 300);
  await track.save();

  const request = await Request.findById(track.request);
  if (request && ['pending', 'accepted', 'active'].includes(request.status)) {
    request.status = 'cancelled';
    request.respondedAt = new Date();
    await request.save();
  }

  if (isTutor) {
    await notify(track.student._id, {
      type: 'progress', title: 'Your tutor stopped teaching',
      text: `Your progress in ${track.subject} is saved. Pick a backup tutor and continue where you stopped.`,
      link: '/view.html?v=progress'
    });
  } else {
    await notify(track.tutor.user._id, {
      type: 'progress', title: 'Tuition ended by the student',
      text: `${track.student.name} ended the ${track.subject} tuition.`, link: '/view.html?v=progress'
    });
  }
  res.json({ success: true, track });
});

/** GET /api/continuity/:id/backup-tutors   (student, only after the tutor left) -> ranked suggestions */
exports.backupTutors = ah(async (req, res) => {
  const { track } = await loadTrack(req, { as: 'student' });
  if (track.status !== 'tutor_left') throw new AppError('Backup tutors are suggested only after your tutor has stopped', 400);

  const old = await Request.findById(track.request).lean();
  const need = {
    subject: track.subject, grade: track.grade, location: old && old.location, budget: old && old.budget,
    mode: old && old.mode, days: old && old.days, time: old && old.preferredTime
  };

  // verified tutors who teach this subject, except the one who left
  const candidates = await Tutor.find({
    _id: { $ne: track.tutor._id },
    'verification.status': 'approved',
    $or: [{ subject: track.subject }, { 'moreSubjects.subject': track.subject }]
  }).populate('user', 'name gender avatar isBlocked').lean();

  const tutors = candidates
    .filter(t => t.user && !t.user.isBlocked)
    .map(t => { const m = matchScore(t, need); return { ...tutorCard(t, { match: m.score, distance: m.distance }), breakdown: m.breakdown }; })
    .sort((a, b) => b.match - a.match)
    .slice(0, 6);

  const p = track.progress;
  res.json({
    success: true, count: tutors.length, tutors,
    progress: p,
    resumeFrom: (track.chapters.find(c => c.status !== 'done') || {}).title || null
  });
});

/**
 * POST /api/continuity/:id/continue   body: { tutorId, shareHistory, note }
 * The student picks a backup tutor. A new request is sent to that tutor; if the student allows it,
 * the old chapter record is copied to the new tutor so teaching resumes from where it stopped.
 */
exports.continueWith = ah(async (req, res) => {
  const { track } = await loadTrack(req, { as: 'student' });
  if (track.status !== 'tutor_left') throw new AppError('You can only continue after your tutor has stopped', 400);

  // one live continuation at a time
  if (track.continuedBy) {
    const prev = await LearningTrack.findById(track.continuedBy).select('request');
    const prevReq = prev && await Request.findById(prev.request).select('status');
    if (prevReq && ['pending', 'accepted', 'active'].includes(prevReq.status))
      throw new AppError('You already sent a continuation request to another tutor', 409);
  }

  const tutor = await Tutor.findById(req.body.tutorId).populate('user', 'name isBlocked');
  if (!tutor || !tutor.user || tutor.user.isBlocked) throw new AppError('Tutor not found', 404);
  if (String(tutor._id) === String(track.tutor._id)) throw new AppError('Please choose a different tutor', 400);

  const dup = await Request.findOne({ student: req.user._id, tutor: tutor._id, status: { $in: ['pending', 'accepted', 'active'] } });
  if (dup) throw new AppError('You already have an open request with this tutor', 409);

  const old = await Request.findById(track.request).lean();
  if (!old) throw new AppError('Original request not found', 404);

  const share = req.body.shareHistory === true || req.body.shareHistory === 'true';
  const firstLeft = (track.chapters.find(c => c.status !== 'done') || {}).title;
  const p = track.progress;

  const request = await Request.create({
    student: req.user._id, tutor: tutor._id,
    subject: old.subject, grade: old.grade, location: old.location, budget: old.budget,
    mode: old.mode, days: old.days, preferredTime: old.preferredTime,
    note: String(req.body.note || `Continuing ${old.subject} after my previous tutor stopped.`).slice(0, 500),
    matchScore: matchScore(tutor.toObject(), { subject: old.subject, grade: old.grade, location: old.location, budget: old.budget, mode: old.mode, days: old.days, time: old.preferredTime }).score,
    continuityOf: track._id
  });

  const next = await LearningTrack.create({
    request: request._id, student: req.user._id, tutor: tutor._id,
    subject: track.subject, grade: track.grade,
    // the chapters are copied ONLY when the student allowed it
    chapters: share ? track.chapters.map(c => ({ title: c.title, status: c.status, doneAt: c.doneAt, note: c.note })) : [],
    handoff: {
      from: track._id, fromTutorName: track.tutor.user.name, shared: share,
      sharedAt: share ? new Date() : undefined, resumeFrom: share ? firstLeft : undefined
    }
  });
  track.continuedBy = next._id;
  await track.save();

  await notify(tutor.user._id, {
    type: 'request', title: 'Continuation request',
    text: share
      ? `${req.user.name} wants to continue ${old.subject}. Previous progress is shared: ${p.done}/${p.total} chapters done${firstLeft ? `, resume from "${firstLeft}"` : ''}.`
      : `${req.user.name} wants to continue ${old.subject} with you (previous progress not shared).`,
    link: '/view.html?v=progress'
  });

  res.status(201).json({ success: true, request, track: next });
});
