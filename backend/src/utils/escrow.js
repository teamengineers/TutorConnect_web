const EscrowSession = require('../models/EscrowSession');
const Tutor = require('../models/Tutor');
const notify = require('./notify');

/** how long the other side has to respond once a class is over / one side confirmed */
const WINDOW_MS = () => Number(process.env.ESCROW_AUTO_RELEASE_HOURS || 48) * 3600 * 1000;

/**
 * Moves the money to the tutor. The status filter inside findOneAndUpdate makes this atomic:
 * if two things try to release the same session (e.g. the sweeper and a confirmation) only
 * ONE of them wins, so the tutor can never be paid twice.
 */
async function releaseSession(id, by, fromStatuses = ['held']) {
  const s = await EscrowSession.findOneAndUpdate(
    { _id: id, status: { $in: fromStatuses } },
    { status: 'released', releasedAt: new Date(), releasedBy: by, releaseAt: null },
    { new: true }
  ).populate('tutor', 'user');
  if (!s) return null;

  await Tutor.findByIdAndUpdate(s.tutor._id, { $inc: { totalEarning: s.tutorEarning } });

  const how = by === 'both' ? 'Both sides confirmed the class.' : by === 'auto' ? 'No response within the confirmation window, so it was released automatically.' : 'An admin released it.';
  await notify(s.tutor.user, { type: 'escrow', title: 'Class payment released', text: `৳${s.tutorEarning} added to your earnings (${s.code}). ${how}`, link: '/view.html?v=escrow' });
  await notify(s.student, { type: 'escrow', title: 'Class payment released to tutor', text: `${s.code}: ${how}`, link: '/view.html?v=escrow' });
  return s;
}

/** Sends the money back to the student (it was never credited to the tutor). Atomic like releaseSession. */
async function refundSession(id, reason, fromStatuses = ['held']) {
  const s = await EscrowSession.findOneAndUpdate(
    { _id: id, status: { $in: fromStatuses } },
    { status: 'refunded', refundedAt: new Date(), refundReason: reason || '', releaseAt: null },
    { new: true }
  ).populate('tutor', 'user');
  if (!s) return null;

  await notify(s.student, { type: 'escrow', title: 'Class payment refunded', text: `৳${s.total} is going back to you (${s.code}). ${reason || ''}`.trim(), link: '/view.html?v=escrow' });
  await notify(s.tutor.user, { type: 'escrow', title: 'Class payment refunded to student', text: `${s.code} was refunded. ${reason || ''}`.trim(), link: '/view.html?v=escrow' });
  return s;
}

/** Auto-release every held session whose deadline has passed. Returns how many were released. */
async function sweepDue() {
  const due = await EscrowSession.find({ status: 'held', releaseAt: { $lte: new Date() } }).select('_id').limit(200).lean();
  let n = 0;
  for (const d of due) { if (await releaseSession(d._id, 'auto')) n++; }
  return n;
}

/** Background timer: checks every 10 minutes. Listing endpoints also sweep lazily, so nothing waits long. */
function startSweeper() {
  const run = () => sweepDue().catch(err => console.error('escrow sweep failed:', err.message));
  run();
  setInterval(run, 10 * 60 * 1000).unref();
}

module.exports = { releaseSession, refundSession, sweepDue, startSweeper, WINDOW_MS };
