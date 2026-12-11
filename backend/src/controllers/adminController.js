const User = require('../models/User');
const Tutor = require('../models/Tutor');
const Request = require('../models/Request');
const Payment = require('../models/Payment');
const Review = require('../models/Review');
const Report = require('../models/Report');
const Certificate = require('../models/Certificate');
const EscrowSession = require('../models/EscrowSession');
const ah = require('../utils/asyncHandler');
const notify = require('../utils/notify');
const AppError = require('../utils/AppError');
const escapeRegex = require('../utils/escapeRegex');

/** GET /api/admin/stats  -> the four cards on the admin dashboard */
exports.stats = ah(async (req, res) => {
  const [students, tutors, verified, activeTuitions, money] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'tutor' }),
    Tutor.countDocuments({ 'verification.status': 'approved' }),
    Request.countDocuments({ status: 'active' }),
    Payment.aggregate([
      { $match: { status: 'paid' } },
      { $group: { _id: null, total: { $sum: '$total' }, revenue: { $sum: '$commission' }, n: { $sum: 1 } } }
    ])
  ]);
  const m = money[0] || { total: 0, revenue: 0, n: 0 };

  // Session Escrow: a released class payment also counts as platform revenue
  const esc = (await EscrowSession.aggregate([
    { $match: { status: 'released' } },
    { $group: { _id: null, total: { $sum: '$total' }, revenue: { $sum: '$commission' }, n: { $sum: 1 } } }
  ]))[0] || { total: 0, revenue: 0, n: 0 };
  m.total += esc.total; m.revenue += esc.revenue; m.n += esc.n;

  res.json({
    success: true,
    stats: {
      totalStudents: students,
      totalTutors: tutors,
      verifiedTutors: verified,
      activeTuitions,
      totalTransactions: m.total,
      transactionCount: m.n,
      platformRevenue: m.revenue,
      pendingVerification: await Tutor.countDocuments({ 'verification.status': 'pending' }),
      openReports: await Report.countDocuments({ status: 'open' }),
      pendingCertificates: await Certificate.countDocuments({ status: 'pending' }),
      disputedEscrow: await EscrowSession.countDocuments({ status: 'disputed' })
    }
  });
});

/** GET /api/admin/revenue?range=month|last|year  -> chart data */
exports.revenue = ah(async (req, res) => {
  const range = req.query.range || 'month';
  const now = new Date();
  let start, end, groupByMonth = false;

  if (range === 'year') {
    start = new Date(now.getFullYear(), 0, 1);
    end = now; groupByMonth = true;
  } else if (range === 'last') {
    start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
  } else {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end = now;
  }

  const rows = await Payment.aggregate([
    { $match: { status: 'paid', createdAt: { $gte: start, $lte: end } } },
    { $group: {
        _id: groupByMonth
          ? { $dateToString: { format: '%Y-%m', date: '$createdAt' } }
          : { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        revenue: { $sum: '$commission' }, gross: { $sum: '$total' } } },
    { $sort: { _id: 1 } }
  ]);

  // add the commission of released escrow classes (grouped the same way, by release date)
  const escRows = await EscrowSession.aggregate([
    { $match: { status: 'released', releasedAt: { $gte: start, $lte: end } } },
    { $group: {
        _id: groupByMonth
          ? { $dateToString: { format: '%Y-%m', date: '$releasedAt' } }
          : { $dateToString: { format: '%Y-%m-%d', date: '$releasedAt' } },
        revenue: { $sum: '$commission' }, gross: { $sum: '$total' } } }
  ]);
  const merged = new Map(rows.map(r => [r._id, { ...r }]));
  escRows.forEach(r => {
    const cur = merged.get(r._id) || { _id: r._id, revenue: 0, gross: 0 };
    cur.revenue += r.revenue; cur.gross += r.gross;
    merged.set(r._id, cur);
  });
  const all = [...merged.values()].sort((a, b) => (a._id < b._id ? -1 : 1));

  res.json({
    success: true,
    range,
    total: all.reduce((s, r) => s + r.revenue, 0),
    labels: all.map(r => r._id),
    values: all.map(r => r.revenue),
    gross: all.map(r => r.gross)
  });
});

/** GET /api/admin/users?role=&q=&page= */
exports.users = ah(async (req, res) => {
  const { role, q } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20)); // never let a caller ask for an unbounded page

  const filter = {};
  if (role) filter.role = role;
  if (q) {
    const safe = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ name: safe }, { email: safe }];
  }

  const total = await User.countDocuments(filter);
  const users = await User.find(filter).sort('-createdAt')
    .skip((page - 1) * limit).limit(limit);

  res.json({ success: true, count: total, page, pages: Math.ceil(total / limit) || 1, users });
});

/** PUT /api/admin/users/:id/block   body: { blocked: true|false } */
exports.blockUser = ah(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  if (user.role === 'admin') throw new AppError('An admin cannot be blocked', 403);

  user.isBlocked = req.body.blocked !== false;
  await user.save();
  res.json({ success: true, message: user.isBlocked ? 'User blocked' : 'User unblocked', user });
});

/** DELETE /api/admin/users/:id */
exports.deleteUser = ah(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  if (user.role === 'admin') throw new AppError('An admin cannot be deleted', 403);

  if (user.role === 'tutor') await Tutor.findOneAndDelete({ user: user._id });
  await User.findByIdAndDelete(user._id);
  res.json({ success: true, message: 'User deleted' });
});

/** GET /api/admin/verification?status=pending|approved|rejected */
exports.verificationQueue = ah(async (req, res) => {
  const status = req.query.status || 'pending';
  const tutors = await Tutor.find({ 'verification.status': status })
    .populate('user', 'name gender email').sort('-createdAt').lean();

  const counts = {
    pending:  await Tutor.countDocuments({ 'verification.status': 'pending' }),
    approved: await Tutor.countDocuments({ 'verification.status': 'approved' }),
    rejected: await Tutor.countDocuments({ 'verification.status': 'rejected' })
  };

  res.json({
    success: true, counts,
    tutors: tutors.map(t => ({
      id: t._id,
      name: t.user?.name, g: t.user?.gender, email: t.user?.email,
      subject: t.subject,
      documents: [t.verification.identity, t.verification.qualification, t.verification.certificate].filter(Boolean).length,
      totalDocuments: 3,
      appliedOn: t.createdAt,
      note: t.verification.note || '',
      // every uploaded document with its own status (documents saved before this feature count as pending)
      docs: (t.certificates || []).map(d => ({
        id: d._id, title: d.title, file: d.file, type: d.type || 'certificate',
        status: d.status || 'pending', note: d.note || '', uploadedAt: d.uploadedAt
      }))
    }))
  });
});

/** PUT /api/admin/verification/:tutorId  body: { action:'approve'|'reject', identity, qualification, certificate, note } */
exports.verifyTutor = ah(async (req, res) => {
  const { action, identity, qualification, certificate, note } = req.body;
  if (!['approve', 'reject'].includes(action)) throw new AppError("action must be 'approve' or 'reject'", 400);
  const tutor = await Tutor.findById(req.params.tutorId).populate('user', 'name');
  if (!tutor) throw new AppError('Tutor not found', 404);

  const approve = action === 'approve';
  tutor.verification = {
    status: approve ? 'approved' : 'rejected',
    identity:      approve ? (identity !== false) : !!identity,
    qualification: approve ? (qualification !== false) : !!qualification,
    certificate:   approve ? (certificate !== false) : !!certificate,
    note: note || '',
    reviewedAt: new Date(),
    reviewedBy: req.user._id
  };
  // the final decision also closes every document that is still waiting for a review
  tutor.certificates.forEach(d => {
    if (!d.status || d.status === 'pending') { d.status = approve ? 'approved' : 'rejected'; d.reviewedAt = new Date(); }
  });
  await tutor.save();

  await notify(tutor.user._id, {
    type: 'verification',
    title: approve ? 'Verification approved' : 'Verification rejected',
    text: approve ? 'Your Verified Tutor badge is now active.' : (note || 'Please re-upload your documents.'),
    link: '/tutor-dashboard.html'
  });

  res.json({ success: true, message: approve ? 'Tutor approved - verified badge issued' : 'Tutor rejected', tutor });
});

/** GET /api/admin/tuitions?status= */
exports.tuitions = ah(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const requests = await Request.find(filter)
    .populate('student', 'name')
    .populate({ path: 'tutor', populate: { path: 'user', select: 'name' } })
    .sort('-createdAt').limit(100);
  res.json({ success: true, count: requests.length, requests });
});

/** GET /api/admin/transactions */
exports.transactions = ah(async (req, res) => {
  const payments = await Payment.find()
    .populate('student', 'name')
    .populate({ path: 'tutor', populate: { path: 'user', select: 'name' } })
    .sort('-createdAt').limit(100);
  res.json({ success: true, count: payments.length, payments });
});

/** PUT /api/admin/payments/:id/refund  body:{ approve:true|false } */
exports.handleRefund = ah(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw new AppError('Payment not found', 404);
  if (!payment.refund || !payment.refund.requested || payment.refund.status !== 'pending')
    throw new AppError('There is no pending refund request on this payment', 400);

  const approve = req.body.approve !== false;
  payment.refund.status = approve ? 'approved' : 'rejected';
  if (approve) {
    payment.status = 'refunded';
    // take the money back out of the tutor's running total
    await Tutor.findByIdAndUpdate(payment.tutor, { $inc: { totalEarning: -payment.tutorEarning } });
  }
  await payment.save();
  res.json({ success: true, payment });
});

/** GET /api/admin/reviews  +  DELETE /api/admin/reviews/:id (hide) */
exports.reviews = ah(async (req, res) => {
  const reviews = await Review.find()
    .populate('student', 'name')
    .populate({ path: 'tutor', populate: { path: 'user', select: 'name' } })
    .sort('-createdAt').limit(100);
  res.json({ success: true, count: reviews.length, reviews });
});

exports.hideReview = ah(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new AppError('Review not found', 404);
  review.isHidden = req.body.hidden !== false;
  await review.save();
  await Review.recalc(review.tutor);
  res.json({ success: true, review });
});

/** GET /api/admin/reports  +  PUT /api/admin/reports/:id */
exports.reports = ah(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const reports = await Report.find(filter)
    .populate('reporter', 'name role').populate('against', 'name role')
    .sort('-createdAt');
  res.json({ success: true, count: reports.length, reports });
});

exports.updateReport = ah(async (req, res) => {
  const update = {};
  if (req.body.status !== undefined) {
    if (!['open', 'reviewing', 'resolved', 'dismissed'].includes(req.body.status)) throw new AppError('Invalid status', 400);
    update.status = req.body.status;
  }
  if (req.body.adminNote !== undefined) update.adminNote = String(req.body.adminNote).trim();
  const before = await Report.findById(req.params.id);
  if (!before) throw new AppError('Report not found', 404);
  const report = await Report.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });

  // tell the reporter when the status changes
  if (update.status && update.status !== before.status) {
    const label = { reviewing: 'is being reviewed', resolved: 'has been resolved', dismissed: 'was reviewed and dismissed', open: 'was re-opened' }[update.status];
    await notify(report.reporter, {
      type: 'system', title: 'Report update',
      text: `Your report ${report.code || ''} ${label}.${report.adminNote ? ' Admin note: ' + report.adminNote : ''}`, link: '/view.html?v=myreports'
    });
  }
  res.json({ success: true, report });
});

/** PUT /api/admin/tutors/:id/feature  body: { featured:true|false } */
exports.featureTutor = ah(async (req, res) => {
  const tutor = await Tutor.findByIdAndUpdate(req.params.id, { featured: req.body.featured !== false }, { new: true });
  if (!tutor) throw new AppError('Tutor not found', 404);
  res.json({ success: true, tutor });
});

/**
 * PUT /api/admin/verification/:tutorId/documents/:docId   body: { status:'approved'|'rejected', note }
 * Moderates ONE uploaded document of a tutor, then re-computes the identity / qualification /
 * certificate ticks so the admin sees exactly which proof is still missing.
 */
exports.reviewTutorDocument = ah(async (req, res) => {
  const { status, note } = req.body;
  if (!['approved', 'rejected'].includes(status)) throw new AppError("status must be 'approved' or 'rejected'", 400);

  const tutor = await Tutor.findById(req.params.tutorId);
  if (!tutor) throw new AppError('Tutor not found', 404);
  const doc = tutor.certificates.id(req.params.docId);
  if (!doc) throw new AppError('Document not found', 404);

  doc.status = status;
  doc.note = note || '';
  doc.reviewedAt = new Date();

  const ok = (type) => tutor.certificates.some(d => (d.type || 'certificate') === type && d.status === 'approved');
  tutor.verification.identity = ok('identity');
  tutor.verification.qualification = ok('qualification');
  tutor.verification.certificate = ok('certificate');
  await tutor.save();

  await notify(tutor.user, {
    type: 'verification',
    title: status === 'approved' ? 'Document approved' : 'Document rejected',
    text: status === 'approved' ? `"${doc.title}" was approved.` : `"${doc.title}" was rejected. ${note || 'Please upload a clearer copy.'}`,
    link: '/view.html?v=profile'
  });

  res.json({ success: true, message: `Document ${status}`, tutor });
});

/** GET /api/admin/certificates?status=pending|approved|rejected  -> student completion certificates */
exports.certificateQueue = ah(async (req, res) => {
  const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : 'pending';
  const [certificates, pending, approved, rejected] = await Promise.all([
    Certificate.find({ status }).populate('user', 'name email gender').sort('-createdAt').limit(200),
    Certificate.countDocuments({ status: 'pending' }),
    Certificate.countDocuments({ status: 'approved' }),
    Certificate.countDocuments({ status: 'rejected' })
  ]);
  res.json({ success: true, counts: { pending, approved, rejected }, certificates });
});

/** PUT /api/admin/certificates/:id   body: { action:'approve'|'reject', note } */
exports.reviewCertificate = ah(async (req, res) => {
  const { action, note } = req.body;
  if (!['approve', 'reject'].includes(action)) throw new AppError("action must be 'approve' or 'reject'", 400);

  const cert = await Certificate.findById(req.params.id);
  if (!cert) throw new AppError('Certificate not found', 404);

  const approve = action === 'approve';
  cert.status = approve ? 'approved' : 'rejected';
  cert.note = note || '';
  cert.reviewedAt = new Date();
  cert.reviewedBy = req.user._id;
  await cert.save();

  await notify(cert.user, {
    type: 'certificate',
    title: approve ? 'Certificate approved' : 'Certificate rejected',
    text: approve ? `Your certificate "${cert.title}" has been verified.` : (note || `Your certificate "${cert.title}" could not be verified.`),
    link: '/view.html?v=certificates'
  });

  res.json({ success: true, message: approve ? 'Certificate approved' : 'Certificate rejected', certificate: cert });
});

/** GET /api/admin/activity  -> latest events for the "Recent Activities" panel on the dashboard */
exports.activity = ah(async (req, res) => {
  const [users, requests, payments, reports, certs] = await Promise.all([
    User.find({ role: { $ne: 'admin' } }).sort('-createdAt').limit(4).select('name role createdAt'),
    Request.find().sort('-createdAt').limit(4).populate('student', 'name'),
    Payment.find({ status: 'paid' }).sort('-createdAt').limit(4).populate('student', 'name'),
    Report.find().sort('-createdAt').limit(4).populate('against', 'name'),
    Certificate.find({ status: 'pending' }).sort('-createdAt').limit(4).populate('user', 'name')
  ]);

  const items = [
    ...users.map(u => ({ kind: 'user', title: `New ${u.role} registration`, text: u.name, at: u.createdAt })),
    ...requests.map(r => ({ kind: 'request', title: 'Tuition request received', text: `From ${r.student?.name || 'a student'}`, at: r.createdAt })),
    ...payments.map(p => ({ kind: 'payment', title: 'Payment received', text: `৳ ${Number(p.total).toLocaleString('en-US')} from ${p.student?.name || 'a student'}`, at: p.createdAt })),
    ...reports.map(r => ({ kind: 'report', title: 'User reported', text: `Reported: ${r.against?.name || 'unknown user'}`, at: r.createdAt })),
    ...certs.map(c => ({ kind: 'certificate', title: 'Certificate awaiting review', text: `${c.user?.name || 'A student'} • ${c.title}`, at: c.createdAt }))
  ].sort((a, b) => b.at - a.at).slice(0, 8);

  res.json({ success: true, activities: items });
});
