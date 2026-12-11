/**
 * An "operational" error - something expected (bad input, not found,
 * not authorized) as opposed to a bug. Controllers can just
 * `throw new AppError('message', 404)` and let the central error
 * handler turn it into a consistent JSON response.
 */
class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
