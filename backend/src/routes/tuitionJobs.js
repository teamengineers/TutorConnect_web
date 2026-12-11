const express = require('express');
const router = express.Router();
const TuitionRequest = require('../models/TuitionRequest');
const escapeRegex = require('../utils/escapeRegex');

const { CATEGORIES } = TuitionRequest;

// GET /api/tuition-jobs/categories/summary -> category list + live counts, for the "Choose Your Category" page
router.get('/categories/summary', async (req, res) => {
  try {
    const counts = await TuitionRequest.aggregate([
      { $match: { status: 'Active' } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);
    const countMap = Object.fromEntries(counts.map((c) => [c._id, c.count]));
    const data = CATEGORIES.map((category) => ({ category, count: countMap[category] || 0 }));
    return res.json({ success: true, data });
  } catch (err) {
    console.error('GET /api/tuition-jobs/categories/summary error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /api/tuition-jobs/meta/filters -> distinct district/thana/area lists, to populate filter dropdowns
router.get('/meta/filters', async (req, res) => {
  try {
    const [districts, thanas, areas] = await Promise.all([
      TuitionRequest.distinct('district'),
      TuitionRequest.distinct('thana'),
      TuitionRequest.distinct('area'),
    ]);
    return res.json({ success: true, data: { districts: districts.sort(), thanas: thanas.sort(), areas: areas.sort() } });
  } catch (err) {
    console.error('GET /api/tuition-jobs/meta/filters error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Builds the Mongo filter for the job listing from the query string.
// Exported separately so it can be unit-tested without a database.
function buildJobFilter(query = {}) {
  const {
    category, classLevel, district, thana, area,
    tutoringType, urgent, remote, newListings, jobId, q, status,
  } = query;

  const filter = {};
  const clean = (v) => (typeof v === 'string' ? v.trim() : '');

  // --- job id search: "1500" or "1500, 1501, 1502" (comma/space separated) ---
  const ids = clean(jobId)
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  const hasIdSearch = ids.length > 0;

  if (hasIdSearch) {
    // A job-id search looks across ALL categories/statuses, so a job that
    // belongs to another category (or is closed) is never silently hidden.
    filter.jobId = ids.length === 1 ? ids[0] : { $in: ids };
  } else {
    const cat = clean(category);
    if (cat) {
      // case-insensitive match against the official category names
      const match = CATEGORIES.find((c) => c.toLowerCase() === cat.toLowerCase());
      if (match) filter.category = match;
    }
    // Only open jobs by default, so the list agrees with the "Choose Your Category" counts.
    if (status === 'all') { /* no status filter */ }
    else if (status === 'Closed') filter.status = 'Closed';
    else filter.status = 'Active';
  }

  if (clean(classLevel)) filter.classLevel = clean(classLevel);
  if (clean(district)) filter.district = clean(district);
  if (clean(thana)) filter.thana = clean(thana);
  if (clean(area)) filter.area = clean(area);
  if (clean(tutoringType)) filter.tutoringType = clean(tutoringType);
  if (urgent === 'true') filter.urgent = true;
  if (remote === 'true') filter.remoteAvailable = true;
  if (newListings === 'true') {
    filter.postedAt = { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) };
  }

  // --- free-text search (subject, area, thana, district, landmark, class, category) ---
  const text = clean(q);
  if (text && !hasIdSearch) {
    const rx = new RegExp(escapeRegex(text), 'i');
    filter.$or = [
      { subjects: rx }, { area: rx }, { thana: rx }, { district: rx },
      { landmark: rx }, { classLevel: rx }, { category: rx },
    ];
  }

  return filter;
}

// GET /api/tuition-jobs -> filtered, paginated job listing
router.get('/', async (req, res) => {
  try {
    const filter = buildJobFilter(req.query);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 6));
    const skip = (page - 1) * limit;

    const [jobs, total, grandTotal] = await Promise.all([
      TuitionRequest.find(filter).sort({ postedAt: -1 }).skip(skip).limit(limit).lean(),
      TuitionRequest.countDocuments(filter),
      TuitionRequest.countDocuments({}),
    ]);

    return res.json({
      success: true,
      data: jobs,
      grandTotal,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    console.error('GET /api/tuition-jobs error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

// GET /api/tuition-jobs/:jobId -> single job detail (numeric jobId, not Mongo _id)
router.get('/:jobId', async (req, res) => {
  try {
    const idNum = Number(req.params.jobId);
    if (Number.isNaN(idNum)) {
      return res.status(400).json({ success: false, message: 'Invalid job id' });
    }
    const job = await TuitionRequest.findOne({ jobId: idNum }).lean();
    if (!job) return res.status(404).json({ success: false, message: 'Tuition request not found' });
    return res.json({ success: true, data: job });
  } catch (err) {
    console.error('GET /api/tuition-jobs/:jobId error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
module.exports.buildJobFilter = buildJobFilter;
