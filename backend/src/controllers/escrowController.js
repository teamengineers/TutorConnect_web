const Request = require('../models/Request');
const Tutor = require('../models/Tutor');
const User = require('../models/User');
const EscrowSession = require('../models/EscrowSession');
const ah = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const notify = require('../utils/notify');
const { checkAccount } = require('../utils/account');
const { releaseSession, refundSession, sweepDue, WINDOW_MS } = require('../utils/escrow');

const RATE = () => Number(process.env.PLATFORM_COMMISSION || 5);
const SESSIONS_PER_MONTH = () => Math.max(1, Number(process.env.ESCROW_SESSIONS_PER_MONTH || 8));

/** price of ONE class = monthly fee / classes per month, in whole Taka */
function priceOf(tutor) {
  const fee = Math.max(1, Math.round(tutor.fee / SESSIONS_PER_MONTH()));
  const commission = Math.round(fee * RATE() / 100);
  return { fee, commissionRate: RATE(), commission, tutorEarning: fee - commission, total: fee + commission };
}

const POPULATE = [
  { path: 'tutor', select: 'user', populate: { path: 'user', select: 'name gender' } },
  { path: 'student', select: 'name gender' },
  { path: 'request', select: 'subject grade' }
];

/** works out whether the logged-in user is the student or the tutor of a session */
function partyOf(session, user) {
  if (String(session.student._id || session.student) === String(user._id)) return 'student';
  const tu = session.tutor && (session.tutor.user._id || session.tutor.user);
  if (tu && String(tu) === String(user._id)) return 'tutor';
  return null;
}

/** GET /api/escrow/quote?tutor=ID */
exports.quote = ah(async (req, res) => {
  const tutor = await Tutor.findById(req.query.tutor).populate('user', 'name');
  if (!tutor) throw new AppError('Tutor not found', 404);
  res.json({ success: true, quote: { tutor: tutor.user.name, sessionsPerMonth: SESSIONS_PER_MONTH(), windowHours: WINDOW_MS() / 36e5, ...priceOf(tutor) } });
});

/** POST /api/escrow   body: { request, scheduledAt, topic, method, account }   (student pays for ONE class) */
exports.book = ah(async (req, res) => {
  const { request: requestId, scheduledAt, topic, method = 'bKash', account } = req.body;

  const request = await Request.findById(requestId);
  if (!request || String(request.student) !== String(req.user._id)) throw new AppError('This is not your tuition', 403);
  if (!request.tutor || !['accepted', 'active'].includes(request.status))
    throw new AppError('You can book a paid class only in an accepted or running tuition', 400);

  const when = new Date(scheduledAt);
  if (isNaN(when)) throw new AppError('Choose the class date and time', 400);
  if (when < new Date(Date.now() - 10 * 60 * 1000)) throw new AppError('The class time cannot be in the past', 400);
  if (when > new Date(Date.now() + 60 * 864e5)) throw new AppError('You can book a class at most 60 days ahead', 400);

  const tutor = await Tutor.findById(request.tutor).populate('user', 'name isBlocked');
  if (!tutor || !tutor.user || tutor.user.isBlocked) throw new AppError('Tutor not found', 404);

  // double-click / duplicate guard: same tuition, same time slot (+-30 min)
  const clash = await EscrowSession.exists({
    request: request._id, status: { $in: ['held', 'disputed'] },
    scheduledAt: { $gte: new Date(+when - 30 * 60 * 1000), $lte: new Date(+when + 30 * 60 * 1000) }
  });
  if (clash) throw new AppError('You already booked a class around this time', 409);

  const acct = checkAccount(method, account);        // only a masked version is kept
  const price = priceOf(tutor);

  const session = await EscrowSession.create({
    student: req.user._id, tutor: tutor._id, request: request._id,
    topic: String(topic || '').trim().slice(0, 120), scheduledAt: when,
    ...price, method, accountMasked: acct.masked,
    status: 'held', releaseAt: new Date(+when + WINDOW_MS())
  });

  // like a normal payment, a booked class makes an accepted tuition active
  if (request.status === 'accepted') await Request.findByIdAndUpdate(request._id, { status: 'active', respondedAt: new Date() });

  await notify(tutor.user._id, {
    type: 'escrow', title: 'Class payment secured',
    text: `${req.user.name} paid ৳${price.total} for a class on ${when.toDateString()}. It is held safely and released after the class (${session.code}).`,
    link: '/view.html?v=escrow'
  });
  await notify(req.user._id, {
    type: 'escrow', title: 'Payment held safely',
    text: `৳${price.total} is held by TutorConnect. It reaches the tutor only after the class (${session.code}).`, link: '/view.html?v=escrow'
  });

  res.status(201).json({ success: true, session });
});

/** GET /api/escrow/my   (student: my paid classes / tutor: paid classes booked with me) */
exports.mine = ah(async (req, res) => {
  await sweepDue().catch(() => {});                  // release anything whose deadline already passed
  let filter;
  if (req.user.role === 'tutor') {
    const tutor = await Tutor.findOne({ user: req.user._id });
    if (!tutor) throw new AppError('Tutor profile not found', 404);
    filter = { tutor: tutor._id };
  } else {
    filter = { student: req.user._id };
  }
  const sessions = await EscrowSession.find(filter).populate(POPULATE).sort('-scheduledAt').limit(200);

  const sum = (st, key) => sessions.filter(s => s.status === st).reduce((a, s) => a + s[key], 0);
  res.json({
    success: true, count: sessions.length, sessions,
    summary: req.user.role === 'tutor'
      ? { held: sum('held', 'tutorEarning'), released: sum('released', 'tutorEarning'), disputed: sum('disputed', 'tutorEarning') }
      : { held: sum('held', 'total'), released: sum('released', 'total'), refunded: sum('refunded', 'total') }
  });
});

/** POST /api/escrow/:id/confirm   (student OR tutor says "the class happened") */
exports.confirm = ah(async (req, res) => {
  const session = await EscrowSession.findById(req.params.id).populate(POPULATE);
  if (!session) throw new AppError('Session not found', 404);
  const party = partyOf(session, req.user);
  if (!party) throw new AppError('Not your session', 403);
  if (session.status !== 'held') throw new AppError(`This session is already ${session.status}`, 400);
  if (session.scheduledAt > new Date()) throw new AppError('You can confirm only after the class time', 400);

  const field = party === 'student' ? 'studentConfirmedAt' : 'tutorConfirmedAt';
  if (session[field]) throw new AppError('You have already confirmed this class', 409);
  session[field] = new Date();

  // both confirmed -> release right now
  if (session.studentConfirmedAt && session.tutorConfirmedAt) {
    await session.save();
    const done = await releaseSession(session._id, 'both');
    return res.json({ success: true, released: true, session: done || session });
  }

  // one side confirmed -> the other side has the response window (default 48h), then it auto-releases
  session.releaseAt = new Date(Date.now() + WINDOW_MS());
  await session.save();

  const other = party === 'student' ? session.tutor.user._id : session.student._id;
  await notify(other, {
    type: 'escrow', title: 'Please confirm the class',
    text: `${req.user.name} confirmed the class (${session.code}). Confirm too, or raise a problem within ${WINDOW_MS() / 36e5} hours - otherwise the payment is released automatically.`,
    link: '/view.html?v=escrow'
  });
  res.json({ success: true, released: false, session });
});

/** POST /api/escrow/:id/dispute   body: { reason }   (either side; freezes the money for an admin) */
exports.dispute = ah(async (req, res) => {
  const session = await EscrowSession.findById(req.params.id).populate(POPULATE);
  if (!session) throw new AppError('Session not found', 404);
  const party = partyOf(session, req.user);
  if (!party) throw new AppError('Not your session', 403);
  if (session.status !== 'held') throw new AppError(`This session is already ${session.status}`, 400);

  const reason = String(req.body.reason || '').trim();
  if (reason.length < 5) throw new AppError('Please describe the problem (at least 5 characters)', 400);

  session.status = 'disputed';
  session.releaseAt = null;                          // no auto-release while a dispute is open
  session.dispute = { by: party, reason: reason.slice(0, 300), at: new Date() };
  await session.save();

  const other = party === 'student' ? session.tutor.user._id : session.student._id;
  await notify(other, { type: 'escrow', title: 'A problem was reported', text: `${req.user.name} reported a problem with ${session.code}. An admin will review it.`, link: '/view.html?v=escrow' });
  const admins = await User.find({ role: 'admin' }).select('_id').limit(10);
  await Promise.all(admins.map(a => notify(a._id, { type: 'escrow', title: 'Escrow dispute', text: `${session.code}: ${reason.slice(0, 120)}`, link: '/view.html?v=escrow' })));

  res.json({ success: true, session });
});

/**
 * POST /api/escrow/:id/cancel   (full refund)
 *  - student: until the class starts, as long as the tutor has not confirmed
 *  - tutor:   declines the class (until the tutor confirmed it)
 */
exports.cancel = ah(async (req, res) => {
  const session = await EscrowSession.findById(req.params.id).populate(POPULATE);
  if (!session) throw new AppError('Session not found', 404);
  const party = partyOf(session, req.user);
  if (!party) throw new AppError('Not your session', 403);
  if (session.status !== 'held') throw new AppError(`This session is already ${session.status}`, 400);

  if (party === 'student') {
    if (session.scheduledAt <= new Date()) throw new AppError('The class time has started - raise a problem instead', 400);
    if (session.tutorConfirmedAt) throw new AppError('The tutor already confirmed this class', 400);
  } else if (session.tutorConfirmedAt) {
    throw new AppError('You already confirmed this class', 400);
  }

  const done = await refundSession(session._id, party === 'student' ? 'Cancelled by the student before the class.' : 'The tutor could not hold the class.');
  if (!done) throw new AppError('This session was just updated - refresh and try again', 409);
  res.json({ success: true, session: done });
});

/* ======================= admin ======================= */

/** GET /api/admin/escrow?status=  -> disputes first, plus the money overview */
exports.adminList = ah(async (req, res) => {
  await sweepDue().catch(() => {});
  const filter = {};
  if (['held', 'released', 'refunded', 'disputed'].includes(req.query.status)) filter.status = req.query.status;

  const [sessions, agg] = await Promise.all([
    EscrowSession.find(filter).populate(POPULATE).sort('-updatedAt').limit(200),
    EscrowSession.aggregate([{ $group: { _id: '$status', n: { $sum: 1 }, total: { $sum: '$total' }, commission: { $sum: '$commission' } } }])
  ]);
  const by = k => agg.find(a => a._id === k) || { n: 0, total: 0, commission: 0 };
  res.json({
    success: true, count: sessions.length, sessions,
    summary: {
      held: by('held').total, heldCount: by('held').n,
      disputedCount: by('disputed').n, disputedAmount: by('disputed').total,
      released: by('released').total, platformRevenue: by('released').commission,
      refunded: by('refunded').total
    }
  });
});

/** PUT /api/admin/escrow/:id/resolve   body: { decision: 'release'|'refund', note } */
exports.adminResolve = ah(async (req, res) => {
  const { decision, note } = req.body;
  if (!['release', 'refund'].includes(decision)) throw new AppError("decision must be 'release' or 'refund'", 400);

  const session = await EscrowSession.findById(req.params.id);
  if (!session) throw new AppError('Session not found', 404);
  if (session.status !== 'disputed') throw new AppError('Only a disputed session can be resolved', 400);

  session.dispute.resolution = decision;
  session.dispute.adminNote = String(note || '').slice(0, 300);
  session.dispute.resolvedBy = req.user._id;
  session.dispute.resolvedAt = new Date();
  await session.save();

  const done = decision === 'release'
    ? await releaseSession(session._id, 'admin', ['disputed'])
    : await refundSession(session._id, `Admin decision. ${session.dispute.adminNote}`.trim(), ['disputed']);
  if (!done) throw new AppError('This session was just updated - refresh and try again', 409);
  res.json({ success: true, session: done });
});
