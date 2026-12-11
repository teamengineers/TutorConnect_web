const { body } = require('express-validator');
const validator = require('validator');

const registerRules = [
  body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Name must be 2-60 characters'),
  body('email').trim().isEmail().withMessage('Enter a valid email address').normalizeEmail(),
  body('password')
    .isLength({ min: 6, max: 72 })
    .withMessage('Password must be at least 6 characters')
    .matches(/\d/)
    .withMessage('Password must contain at least one number'),
  body('role').optional().isIn(['student', 'tutor']).withMessage('Role must be student or tutor'),
  body('phone').optional({ checkFalsy: true }).isMobilePhone('any').withMessage('Enter a valid phone number'),
  body('grade').optional({ checkFalsy: true }).isInt({ min: 1, max: 12 }).withMessage('Grade must be 1-12'),
];

// the login page accepts an email OR a phone number
const loginRules = [
  body('email')
    .trim()
    .notEmpty().withMessage('Enter your email or phone number')
    .customSanitizer((v) => (String(v).includes('@') ? (validator.normalizeEmail(String(v)) || String(v)) : String(v))),
  body('password').notEmpty().withMessage('Password is required'),
];

const changePasswordRules = [
  body('current').notEmpty().withMessage('Current password is required'),
  body('next')
    .isLength({ min: 6, max: 72 })
    .withMessage('New password must be at least 6 characters')
    .matches(/\d/)
    .withMessage('New password must contain at least one number'),
];

module.exports = { registerRules, loginRules, changePasswordRules };
