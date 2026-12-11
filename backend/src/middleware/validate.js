const { validationResult } = require('express-validator');

/**
 * Usage: router.post('/register', validate(registerRules), controller.register)
 * Runs each validator, then short-circuits with a 400 + the first
 * field-level error message if anything failed.
 */
const validate = (rules) => [
  ...rules,
  (req, res, next) => {
    const result = validationResult(req);
    if (result.isEmpty()) return next();

    const errors = result.array({ onlyFirstError: true }).map((e) => ({
      field: e.path,
      message: e.msg,
    }));

    return res.status(400).json({
      success: false,
      message: errors[0].message,
      errors,
    });
  },
];

module.exports = validate;
