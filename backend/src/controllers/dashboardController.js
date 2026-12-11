const Tutor = require('../models/Tutor');
const Request = require('../models/Request');
const Payment = require('../models/Payment');
const Review = require('../models/Review');
const EscrowSession = require('../models/EscrowSession');
const Notification = require('../models/Notification');
const ah = require('../utils/asyncHandler');
const { tutorCard } = require('../utils/shape');

/** GET /api/dashboard/student */
exports.student = ah(async (req, res) => {
  const [active, pending, history, favorites, unread] = await Promise.all([
    Request.find({ student: req.user._id, status: 'active' })
      .populate({ path: 'tutor', populate: { path: 'user', select: 'name gender' } }),
    Request.countDocuments({ student: req.user._id, status: 'pending' }),
    Request.countDocuments({ student: req.user._id, status: 'completed' }),
    req.user.populate({ path: 'favorites', populate: { path: 'user', select: 'name gender' } }),
    Notification.countDocuments({ user: req.user._id, isRead: false })
  ]);

  res.json({
    success: true,
    dashboard: {
      activeTuitions: active.length,
      pendingRequests: pending,
      completedTuitions: history,
      favoriteTutors: (favorites.favorites || []).map(t => tutorCard(t)),
      unreadNotifications: unread,
      upcomingClasses: active.map(r => ({
        tutor: r.tutor?.user?.name, subject: r.subject,
        days: r.days, time: r.preferredTime
      }))
    }
  });
});

/** GET /api/dashboard/tutor */
exports.tutor = ah(async (req, res) => {
  const tutor = await Tutor.findOne({ user: req.user._id });
  if (!tutor) return res.status(404).json({ success: false, message: 'Tutor profile not found' });

  const [pending, activeList, earningAgg, reviews, escrowAgg] = await Promise.all([
    Request.countDocuments({ tutor: tutor._id, status: 'pending' }),
    Request.find({ tutor: tutor._id, status: 'active' }).populate('student', 'name gender grade'),
    Payment.aggregate([
      { $match: { tutor: tutor._id, status: 'paid' } },
      { $group: { _id: null, total: { $sum: '$tutorEarning' } } }
    ]),
    Review.find({ tutor: tutor._id, isHidden: false }).populate('student', 'name gender').sort('-createdAt').limit(5),
    EscrowSession.aggregate([
      { $match: { tutor: tutor._id, status: 'released' } },
      { $group: { _id: null, total: { $sum: '$tutorEarning' } } }
    ])
  ]);

  res.json({
    success: true,
    dashboard: {
      pendingRequests: pending,
      activeStudents: activeList.length,
      totalEarning: ((earningAgg[0] && earningAgg[0].total) || 0) + ((escrowAgg[0] && escrowAgg[0].total) || 0),
      averageRating: tutor.rating,
      reviewsCount: tutor.reviewsCount,
      verified: tutor.verification.status === 'approved',
      upcomingClasses: activeList.map(r => ({
        student: r.student?.name, subject: r.subject, grade: r.grade,
        days: r.days, time: r.preferredTime
      })),
      recentReviews: reviews
    }
  });
});
