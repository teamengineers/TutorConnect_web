/* =========================================================
   Smart Tutor Matching
   ---------------------------------------------------------
   A student requirement is scored against a tutor profile.
   Total = 100
     Subject      30
     Location     20   (same area = full, else distance based)
     Budget       20
     Availability 15
     Trust/Rating 15
   ========================================================= */

// approximate coordinates of Dhaka areas (used for distance based matching)
const AREA_COORDS = {
  Mirpur:    { lat: 23.8223, lng: 90.3654 },
  Dhanmondi: { lat: 23.7465, lng: 90.3760 },
  Uttara:    { lat: 23.8759, lng: 90.3795 },
  Gulshan:   { lat: 23.7925, lng: 90.4078 },
  Mohammadpur: { lat: 23.7654, lng: 90.3588 },
  Bashundhara: { lat: 23.8103, lng: 90.4370 },
  Banani:    { lat: 23.7937, lng: 90.4066 },
  Motijheel: { lat: 23.7330, lng: 90.4172 }
};

const toRad = d => (d * Math.PI) / 180;

/** Haversine distance in km */
function distanceKm(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return null;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return +(2 * R * Math.asin(Math.sqrt(h))).toFixed(1);
}

const coordsOf = (tutor) =>
  (tutor.coords && tutor.coords.lat != null) ? tutor.coords : AREA_COORDS[tutor.location] || null;

const toMin = (t) => {
  if (!t) return null;
  const [h, m] = String(t).split(':').map(Number);
  return h * 60 + (m || 0);
};

/** how much of the student's preferred window the tutor can cover (0..1) */
function timeOverlap(slotFrom, slotTo, wantFrom, wantTo) {
  const a1 = toMin(slotFrom), a2 = toMin(slotTo), b1 = toMin(wantFrom), b2 = toMin(wantTo);
  if ([a1, a2, b1, b2].some(v => v == null)) return 0;
  const overlap = Math.min(a2, b2) - Math.max(a1, b1);
  const wanted = b2 - b1;
  if (overlap <= 0 || wanted <= 0) return 0;
  return Math.min(1, overlap / wanted);
}

/**
 * @param {Object} tutor  Tutor document (plain object is fine)
 * @param {Object} need   { subject, grade, location, budget, days, time:{from,to}, mode }
 * @returns {Object} { score, breakdown, distance }
 */
function matchScore(tutor, need = {}) {
  const b = { subject: 0, location: 0, budget: 0, availability: 0, trust: 0 };

  /* ---- Subject (30) ---- */
  if (need.subject) {
    const extra = (tutor.moreSubjects || []).map(m => m.subject);
    if (tutor.subject === need.subject) b.subject = 30;
    else if (extra.includes(need.subject)) b.subject = 22;
    else b.subject = 0;
  } else b.subject = 24;

  // class/grade range acts as a multiplier on the subject score
  if (need.grade) {
    const min = (tutor.grades && tutor.grades.min) || 1;
    const max = (tutor.grades && tutor.grades.max) || 12;
    if (need.grade < min || need.grade > max) b.subject = Math.round(b.subject * 0.3);
  }

  /* ---- Location (20) ---- */
  let distance = null;
  if (need.mode === 'Online' || (tutor.modes || []).join() === 'Online') {
    b.location = 20;                                   // online -> location does not matter
  } else if (!need.location) {
    b.location = 14;
  } else if (tutor.location === need.location) {
    b.location = 20;
  } else {
    distance = distanceKm(coordsOf(tutor), AREA_COORDS[need.location]);
    if (distance == null) b.location = 6;
    else if (distance <= 3) b.location = 18;
    else if (distance <= 6) b.location = 14;
    else if (distance <= 10) b.location = 9;
    else b.location = 4;
  }

  /* ---- Budget (20) ---- */
  if (!need.budget) b.budget = 14;
  else if (tutor.fee <= need.budget) {
    const saving = (need.budget - tutor.fee) / need.budget;   // cheaper = slightly better
    b.budget = Math.round(18 + Math.min(2, saving * 4));
  } else {
    const over = (tutor.fee - need.budget) / need.budget;
    b.budget = over <= 0.1 ? 12 : over <= 0.25 ? 6 : 0;
  }

  /* ---- Availability (15) ---- */
  const slots = tutor.availability || [];
  if (!slots.length) b.availability = 7;
  else {
    const wantDays = need.days && need.days.length ? need.days : null;
    const dayHits = wantDays ? slots.filter(s => wantDays.includes(s.day)) : slots;
    let dayScore = wantDays ? Math.min(1, dayHits.length / wantDays.length) : 0.7;

    let timeScore = 0.7;
    if (need.time && need.time.from && need.time.to) {
      const pool = dayHits.length ? dayHits : slots;
      timeScore = Math.max(0, ...pool.map(s => timeOverlap(s.from, s.to, need.time.from, need.time.to)));
    }
    b.availability = Math.round(15 * (dayScore * 0.5 + timeScore * 0.5));
  }

  /* ---- Trust / rating (15) ---- */
  const verified = tutor.verification && tutor.verification.status === 'approved';
  const rating = tutor.rating || 0;
  b.trust = Math.round(
    (verified ? 6 : 0) +
    (rating / 5) * 6 +
    Math.min(3, (tutor.completed || 0) / 10)
  );

  const score = Math.min(100, Object.values(b).reduce((a, v) => a + v, 0));
  return { score, breakdown: b, distance };
}

module.exports = { matchScore, distanceKm, AREA_COORDS };
