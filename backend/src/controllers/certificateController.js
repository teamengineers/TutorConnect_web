const fs = require('fs');
const path = require('path');
const Certificate = require('../models/Certificate');
const ah = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');

/** POST /api/certificates   (student, multipart: file, title, course, institute, issuedOn) */
exports.upload = ah(async (req, res) => {
  if (!req.file) throw new AppError('Please attach the certificate file (jpg, png or pdf)', 400);

  const title = String(req.body.title || '').trim();
  if (!title) {
    fs.unlink(req.file.path, () => {});   // don't keep an orphan file when validation fails
    throw new AppError('Certificate title is required', 400);
  }

  const cert = await Certificate.create({
    user: req.user._id,
    title,
    course: req.body.course,
    institute: req.body.institute,
    issuedOn: req.body.issuedOn || undefined,
    file: `/uploads/${req.file.filename}`
  });
  res.status(201).json({ success: true, certificate: cert });
});

/** GET /api/certificates/my  -> the student's own certificates with their approval status */
exports.mine = ah(async (req, res) => {
  const certificates = await Certificate.find({ user: req.user._id }).sort('-createdAt');
  res.json({ success: true, count: certificates.length, certificates });
});

/** DELETE /api/certificates/:id  (only own, and only while it is not approved) */
exports.remove = ah(async (req, res) => {
  const cert = await Certificate.findOne({ _id: req.params.id, user: req.user._id });
  if (!cert) throw new AppError('Certificate not found', 404);
  if (cert.status === 'approved') throw new AppError('An approved certificate cannot be deleted', 400);

  fs.unlink(path.join(__dirname, '..', '..', cert.file), () => {});   // best effort
  await cert.deleteOne();
  res.json({ success: true, message: 'Certificate deleted' });
});
