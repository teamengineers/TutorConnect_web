const LearningTrack = require('../models/LearningTrack');
const notify = require('./notify');

/**
 * Returns the learning track of a request, creating an empty one the first time.
 * Safe against two requests creating it at the same moment (unique index on `request`).
 */
async function ensureTrack(request) {
  if (!request || !request.tutor) return null;
  const tutorId = request.tutor._id || request.tutor;
  const found = await LearningTrack.findOne({ request: request._id });
  if (found) return found;
  try {
    return await LearningTrack.create({
      request: request._id, student: request.student._id || request.student, tutor: tutorId,
      subject: request.subject, grade: request.grade
    });
  } catch (err) {
    if (err.code === 11000) return LearningTrack.findOne({ request: request._id });
    throw err;
  }
}

/**
 * Called by the request controller whenever a request changes status.
 *  - completed                    -> the track is closed
 *  - cancelled by the tutor       -> "tutor left": the student can now pick a backup tutor
 *  - cancelled by the student     -> the track is closed
 * It only touches a track that already exists and it never throws.
 */
async function onRequestStatusChange(request, status, byTutor) {
  try {
    const track = await LearningTrack.findOne({ request: request._id });
    if (!track || track.status !== 'active') return;

    if (status === 'completed') {
      track.status = 'closed';
    } else if (status === 'cancelled' && byTutor) {
      track.status = 'tutor_left';
      track.leftBy = 'tutor';
      track.leftAt = new Date();
      await notify(track.student, {
        type: 'progress', title: 'Your tutor stopped teaching',
        text: `Your progress in ${track.subject} is saved. Pick a backup tutor and continue where you stopped.`,
        link: '/view.html?v=progress'
      });
    } else if (status === 'cancelled') {
      track.status = 'closed';
    } else {
      return;
    }
    await track.save();
  } catch (err) {
    console.error('continuity hook failed:', err.message);
  }
}

module.exports = { ensureTrack, onRequestStatusChange };
