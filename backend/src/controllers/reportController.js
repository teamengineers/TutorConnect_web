const Report = require('../models/Report');
const User = require('../models/User');
const ah = require('../utils/asyncHandler');
const notify = require('../utils/notify');

const REASONS = ['fraud', 'fake profile', 'misbehaviour', 'no show', 'other'];

/** POST /api/reports   body: { against, reason, details } */
exports.create = ah(async (req, res) => {
  const { against, reason, details } = req.body;
  if (!against) return res.status(400).json({ success: false, message: 'Who are you reporting?' });
  if (String(against) === String(req.user._id))
    return res.status(400).json({ success: false, message: 'You cannot report yourself' });

  if (!(await User.exists({ _id: against }))) return res.status(404).json({ success: false, message: 'User not found' });

  if (reason && !REASONS.includes(reason))
    return res.status(400).json({ success: false, message: 'Invalid reason' });
  if (String(details || '').length > 1000)
    return res.status(400).json({ success: false, message: 'Details are too long (max 1000 characters)' });

  // one active report per person pair - stops accidental / spam duplicates
  if (await Report.exists({ reporter: req.user._id, against, status: { $in: ['open', 'reviewing'] } }))
    return res.status(409).json({ success: false, message: 'You already have an active report against this user. Our team is reviewing it.' });

  const report = await Report.create({ reporter: req.user._id, against, reason, details: String(details || '').trim() });

  // let every admin know there is something to review
  const admins = await User.find({ role: 'admin' }).select('_id');
  await Promise.all(admins.map(a => notify(a._id, {
    type: 'system', title: 'New user report',
    text: `${req.user.name} reported a user (${report.reason}). Code ${report.code}.`, link: '/view.html?v=reports'
  })));
  res.status(201).json({ success: true, message: 'Report submitted. Our team will review it.', report });
});

/** GET /api/reports/my */
exports.mine = ah(async (req, res) => {
  const reports = await Report.find({ reporter: req.user._id }).populate('against', 'name role').sort('-createdAt');
  res.json({ success: true, reports });
});
