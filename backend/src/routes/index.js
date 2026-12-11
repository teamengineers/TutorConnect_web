const router = require('express').Router();

router.use('/auth', require('./auth'));
router.use('/tutors', require('./tutors'));
router.use('/requests', require('./requests'));
router.use('/reviews', require('./reviews'));
router.use('/chat', require('./chat'));
router.use('/payments', require('./payments'));
router.use('/notifications', require('./notifications'));
router.use('/reports', require('./reports'));
router.use('/dashboard', require('./dashboard'));
router.use('/admin', require('./admin'));
router.use('/certificates', require('./certificates'));
router.use('/tuition-jobs', require('./tuitionJobs'));
router.use('/continuity', require('./continuity'));   // Smart Backup Tutor + Learning Continuity
router.use('/promises', require('./promises'));       // Promise Tracker
router.use('/guardian', require('./guardian'));       // Guardian Pass
router.use('/escrow', require('./escrow'));           // Session Escrow

router.get('/health', (req, res) => res.json({ success: true, message: 'TutorConnect API is running' }));

module.exports = router;
