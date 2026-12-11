/* Converts a Tutor document into the exact shape the frontend (js/data.js) expects. */
const DAY = 864e5;
function badgesOf(t) {
  const out = [];
  const age = t.createdAt ? Date.now() - new Date(t.createdAt).getTime() : Infinity;
  if ((t.rating || 0) >= 4.8 && (t.reviewsCount || 0) >= 10 && (t.completed || 0) >= 20) out.push('genius');
  if (t.verification?.status === 'approved') out.push('verified');
  if (age < 30 * DAY) out.push('new');
  return out;
}

const AVATAR_COUNT = 24;   // variants per group, see tools/generate-avatars.js
const hashStr = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

/** Online / Offline / Both, from the tutor's teaching modes */
function modeOf(t) {
  const m = t.modes || [];
  if (m.includes('Online') && m.includes('Offline')) return 'Both';
  return m.includes('Online') ? 'Online' : 'Offline';
}

/** One of the generated illustrations: /avatars/<male|female>/<online|offline>/NN.svg
    (a tutor who teaches both ways gets an online or offline picture, picked per tutor) */
const fs = require('fs');
const path = require('path');
const AV_DIR = path.join(__dirname, '..', '..', '..', 'frontend', 'avatars');
const photoCache = {};
/** real/AI photos dropped into public/avatars/<gender>/<mode>/ (jpg, png, webp) are preferred over the SVG illustrations */
function photosIn(gender, mode) {
  const key = `${gender}/${mode}`;
  if (!photoCache[key]) {
    try { photoCache[key] = fs.readdirSync(path.join(AV_DIR, gender, mode)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort(); }
    catch (e) { photoCache[key] = []; }
  }
  return photoCache[key];
}

function generatedAvatar(t) {
  const u = t.user || {};
  const h = hashStr(t._id || u._id || u.name || '');
  const gender = u.gender === 'f' ? 'female' : 'male';
  const m = modeOf(t);
  const mode = m === 'Both' ? ((h >>> 9) % 2 ? 'online' : 'offline') : m.toLowerCase();

  // 1) your own photos dropped into public/avatars/<gender>/<mode>/ (e.g. AI-generated) always win
  const photos = photosIn(gender, mode);
  if (photos.length) return `/avatars/${gender}/${mode}/${photos[h % photos.length]}`;

  // 2) default: human portrait photos (randomuser.me placeholders). Online tutors use portraits 0-49, offline 50-99,
  //    so the four groups (male/female x online/offline) never share a face. Set AVATAR_SOURCE=illustration in .env to disable.
  if (process.env.AVATAR_SOURCE !== 'illustration') {
    const n = (mode === 'online' ? 0 : 50) + (h % 50);
    return `https://randomuser.me/api/portraits/${gender === 'female' ? 'women' : 'men'}/${n}.jpg`;
  }
  return `/avatars/${gender}/${mode}/${String(h % AVATAR_COUNT).padStart(2, '0')}.svg`;
}

/** Promise Tracker: the "Promise Kept %" is public only after enough promises were reviewed */
const PROMISE_MIN = () => Number(process.env.PROMISE_BADGE_MIN || 3);
function promiseOf(t) {
  const s = t.promiseStats || {};
  const show = (s.total || 0) >= PROMISE_MIN() && s.rate != null;
  return { promiseKept: show ? s.rate : null, promiseTotal: show ? s.total : 0 };
}

function tutorCard(t, extra = {}) {
  const u = t.user || {};
  return {
    // a real uploaded profile photo wins; otherwise the generated avatar for this gender + online/offline group
    photo:    /^\/uploads\//.test(u.avatar || '') ? u.avatar : generatedAvatar(t),
    mode:     modeOf(t),
    categories: t.categories || [],
    badges:   badgesOf(t),
    joined:   t.createdAt || null,
    id:       t._id,
    userId:   u._id,
    name:     u.name || 'Tutor',
    g:        u.gender || 'm',
    subject:  t.subject,
    more:     (t.moreSubjects || []).map(m => [m.subject, m.grades]),
    grades:   [t.grades?.min ?? 5, t.grades?.max ?? 12],
    rating:   t.rating || 0,
    reviews:  t.reviewsCount || 0,
    fee:      t.fee,
    location: t.location,
    modes:    t.modes || [],
    exp:      t.experience || 0,
    edu:      t.education || '',
    completed: t.completed || 0,
    response:  t.responseRate || 0,
    verified:  t.verification?.status === 'approved',
    featured:  !!t.featured,
    ...promiseOf(t),
    match:     extra.match ?? null,
    distance:  extra.distance ?? null
  };
}

function tutorFull(t, extra = {}) {
  return {
    ...tutorCard(t, extra),
    bio: t.bio,
    university: t.university,
    availability: t.availability || [],
    verification: {
      status: t.verification?.status,
      identity: !!t.verification?.identity,
      qualification: !!t.verification?.qualification,
      certificate: !!t.verification?.certificate
    },
    certificates: (t.certificates || []).map(c => ({ title: c.title, file: c.file }))
  };
}

module.exports = { tutorCard, tutorFull, badgesOf, generatedAvatar, modeOf };
