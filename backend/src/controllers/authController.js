const User = require('../models/User');
const Tutor = require('../models/Tutor');
const { sign } = require('../utils/token');
const ah = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

const publicUser = (u) => ({
  id: u._id, name: u.name, email: u.email, phone: u.phone, role: u.role,
  gender: u.gender, grade: u.grade, location: u.location, avatar: u.avatar
});

/** POST /api/auth/register */
exports.register = ah(async (req, res) => {
  const { name, email, password, role = 'student', phone, gender, grade, location } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw new AppError('This email is already registered', 409);

  const user = await User.create({
    name, email, password, phone, gender,
    role: role === 'admin' ? 'student' : role,          // nobody can self-register as admin
    grade, location
  });

  // a tutor gets an empty (pending) profile straight away
  if (user.role === 'tutor') {
    try {
      await Tutor.create({
        user: user._id,
        subject: req.body.subject || 'Mathematics',
        fee: Math.max(0, Number(req.body.fee) || 0),
        location: location || 'Mirpur',
        modes: ['Offline']
      });
    } catch (err) {
      await User.findByIdAndDelete(user._id);   // don't leave a tutor account with no tutor profile
      throw err;
    }
  }

  res.status(201).json({ success: true, token: sign(user), user: publicUser(user) });
});

/** POST /api/auth/login */
exports.login = ah(async (req, res) => {
  const { email, password } = req.body;
  const identity = String(email).trim();
  const user = await User.findOne(
    identity.includes('@') ? { email: identity.toLowerCase() } : { phone: identity }
  ).select('+password');

  // Same generic message whether the email doesn't exist or the password
  // is wrong - don't leak which one it was to a would-be attacker.
  if (!user || !(await user.matchPassword(password)))
    throw new AppError('Email or password is incorrect', 401);

  if (user.isBlocked) throw new AppError('Your account has been blocked', 403);

  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  res.json({ success: true, token: sign(user), user: publicUser(user) });
});

/** GET /api/auth/me */
exports.me = ah(async (req, res) => {
  const data = { ...publicUser(req.user) };
  if (req.user.role === 'tutor') data.tutorProfile = await Tutor.findOne({ user: req.user._id });
  res.json({ success: true, user: data });
});

/** PUT /api/auth/me */
exports.updateMe = ah(async (req, res) => {
  const allowed = ['name', 'phone', 'gender', 'grade', 'subjects', 'location', 'avatar'];
  allowed.forEach(k => { if (req.body[k] !== undefined) req.user[k] = req.body[k]; });
  await req.user.save();
  res.json({ success: true, user: publicUser(req.user) });
});

/** POST /api/auth/avatar  (multipart: file) */
exports.uploadAvatar = ah(async (req, res) => {
  if (!req.file) throw new AppError('No image uploaded', 400);
  if (!/\.(jpe?g|png)$/i.test(req.file.filename)) {
    require('fs').unlink(req.file.path, () => {});
    throw new AppError('Profile photo must be a JPG or PNG image', 400);
  }
  req.user.avatar = `/uploads/${req.file.filename}`;
  await req.user.save();
  res.json({ success: true, user: publicUser(req.user) });
});

/** PUT /api/auth/password */
exports.changePassword = ah(async (req, res) => {
  const { current, next } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  if (!(await user.matchPassword(current))) throw new AppError('Current password is wrong', 400);
  if (current === next) throw new AppError('New password must be different from the current one', 400);

  user.password = next;
  await user.save();
  res.json({ success: true, message: 'Password updated' });
});
