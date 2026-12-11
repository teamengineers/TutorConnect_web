const TutorPromise = require('../models/TutorPromise');
const Tutor = require('../models/Tutor');

/** minimum number of reviewed promises before the "Promise Kept" badge is shown publicly */
const BADGE_MIN = () => Number(process.env.PROMISE_BADGE_MIN || 3);

/** Re-count a tutor's reviewed promises and store the result on the tutor profile. */
async function recomputeTutorStats(tutorId) {
  const rows = await TutorPromise.aggregate([
    { $match: { tutor: tutorId, status: { $in: ['kept', 'broken'] } } },
    { $group: { _id: '$status', n: { $sum: 1 } } }
  ]);
  const kept = (rows.find(r => r._id === 'kept') || {}).n || 0;
  const broken = (rows.find(r => r._id === 'broken') || {}).n || 0;
  const total = kept + broken;
  const rate = total ? Math.round((kept / total) * 100) : null;
  await Tutor.findByIdAndUpdate(tutorId, { promiseStats: { kept, total, rate } });
  return { kept, total, rate };
}

module.exports = { recomputeTutorStats, BADGE_MIN };
