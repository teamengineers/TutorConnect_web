const jwt = require('jsonwebtoken');
const { jwtSecret, jwtExpires } = require('../config/env');

const sign = (user) => jwt.sign(
  { id: user._id, role: user.role },
  jwtSecret,
  { expiresIn: jwtExpires }
);

module.exports = { sign };
