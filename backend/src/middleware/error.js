const { isProd } = require('../config/env');

function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.statusCode || 500;
  let message = err.message || 'Server error';

  // Known Mongoose/Mongo failure shapes get a clean, specific message.
  if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid id';
  } else if (err.code === 11000) {
    status = 409;
    message = `${Object.keys(err.keyValue || {}).join(', ') || 'value'} already exists`;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid JSON in request body';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large';
  } else if (err.name === 'MulterError') {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 5 MB)' : err.message;
  }

  // Anything that isn't a recognized/operational error (a genuine bug)
  // gets logged with its full stack, but the client only ever sees a
  // generic message in production - never leak internals to the response.
  if (!err.isOperational && status === 500) {
    console.error('💥 Unexpected error:', err);
    if (isProd) message = 'Something went wrong on our end';
  } else if (status >= 500) {
    console.error('❌', err.message);
  }

  res.status(status).json({ success: false, message });
}

module.exports = { notFound, errorHandler };
