const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const ah = require('../utils/asyncHandler');
const { jwtSecret } = require('../config/env');

/** requires a valid Bearer token -> puts the user on req.user */
const protect = ah(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError('Not logged in', 401);

  let decoded;
  try {
    decoded = jwt.verify(token, jwtSecret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') throw new AppError('Session expired, please log in again', 401);
    throw new AppError('Invalid token', 401);
  }

  const user = await User.findById(decoded.id);
  if (!user) throw new AppError('User no longer exists', 401);
  if (user.isBlocked) throw new AppError('Your account has been blocked', 403);

  req.user = user;
  next();
});

/** role guard: authorize('admin') or authorize('tutor','admin') */
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    throw new AppError('You do not have permission for this action', 403);
  }
  next();
};

/** optional auth - used on public routes that behave a bit differently when logged in */
const optionalAuth = ah(async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return next();
  try {
    const decoded = jwt.verify(header.slice(7), jwtSecret);
    const user = await User.findById(decoded.id);
    if (user && !user.isBlocked) req.user = user;
  } catch (_) { /* invalid/expired token on a public route: just proceed as a guest */ }
  next();
});

module.exports = { protect, authorize, optionalAuth };
