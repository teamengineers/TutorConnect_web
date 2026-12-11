/* =========================================================
   TutorConnect – frontend API layer
   Backend আর frontend একই server থেকে চলে, তাই BASE = '/api'
   Backend/MongoDB বন্ধ থাকলে site demo data দিয়ে চলবে (demo mode)।
   ========================================================= */
window.TC = window.TC || {};
window.API = (function () {
  const BASE = '/api';
  const KEY = 'tc_token';

  const getToken = () => localStorage.getItem(KEY);
  const setToken = t => t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY);

  async function req(path, { method = 'GET', body, form } = {}) {
    const headers = {};
    if (!form) headers['Content-Type'] = 'application/json';
    const token = getToken();
    if (token) headers.Authorization = 'Bearer ' + token;

    const res = await fetch(BASE + path, {
      method, headers,
      body: form ? form : (body ? JSON.stringify(body) : undefined)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Something went wrong');
    return data;
  }

  const qs = o => {
    const p = new URLSearchParams();
    Object.entries(o || {}).forEach(([k, v]) => { if (v !== '' && v != null && v !== false && v !== 0 && v !== '0') p.set(k, v); });
    const s = p.toString();
    return s ? '?' + s : '';
  };

  let onlinePromise = null;

  const A = {
    token: { get: getToken, set: setToken, clear: () => setToken(null) },
    online: false,
    raw: (path, method = 'GET', body, form) => req(path, { method, body, form }),
    categoryStats: () => req('/tutors/category-stats'),

    /** backend চালু আছে কি না – একবারই check হয় */
    ping() {
      if (!onlinePromise) {
        onlinePromise = fetch(BASE + '/health')
          .then(r => r.ok).catch(() => false)
          .then(ok => { A.online = ok; return ok; });
      }
      return onlinePromise;
    },

    auth: {
      register: d => req('/auth/register', { method: 'POST', body: d }).then(r => (setToken(r.token), r)),
      login:    d => req('/auth/login',    { method: 'POST', body: d }).then(r => (setToken(r.token), r)),
      me:       () => req('/auth/me'),
      update:   d => req('/auth/me', { method: 'PUT', body: d }),
      logout:   () => setToken(null)
    },

    tutors: {
      list:      f   => req('/tutors' + qs(f)),
      get:       id  => req('/tutors/' + id),
      match:     d   => req('/tutors/match', { method: 'POST', body: d }),
      compare:   ids => req('/tutors/compare?ids=' + ids.join(',')),
      favorite:  id  => req(`/tutors/${id}/favorite`, { method: 'POST' }),
      favorites: ()  => req('/tutors/favorites/mine'),
      updateMe:  d   => req('/tutors/me', { method: 'PUT', body: d })
    },

    requests: {
      create:    d => req('/requests', { method: 'POST', body: d }),
      mine:      s => req('/requests/my' + qs({ status: s })),
      incoming:  s => req('/requests/incoming' + qs({ status: s })),
      open:      () => req('/requests/open'),
      setStatus: (id, status) => req(`/requests/${id}/status`, { method: 'PUT', body: { status } }),
      trial:     (id, date) => req(`/requests/${id}/trial`, { method: 'POST', body: { date } })
    },

    reviews: {
      create:   d  => req('/reviews', { method: 'POST', body: d }),
      forTutor: id => req('/reviews/tutor/' + id)
    },

    // report a user (student / tutor / guardian) to the admin team
    reports: {
      create: d  => req('/reports', { method: 'POST', body: d }),
      mine:   () => req('/reports/my')
    },

    chat: {
      conversations: ()        => req('/chat/conversations'),
      start:         userId    => req('/chat/conversations', { method: 'POST', body: { userId } }),
      messages:      id        => req(`/chat/${id}/messages`),
      send:          (id, text) => req(`/chat/${id}/messages`, { method: 'POST', body: { text } })
    },

    payments: {
      quote:    tutorId => req('/payments/quote?tutor=' + tutorId),
      pay:      d => req('/payments', { method: 'POST', body: d }),
      mine:     () => req('/payments/my'),
      earnings: () => req('/payments/earnings')
    },

    // student side: upload / list / delete own completion certificates
    certificates: {
      mine:   () => req('/certificates/my'),
      upload: form => req('/certificates', { method: 'POST', form }),
      remove: id => req('/certificates/' + id, { method: 'DELETE' })
    },

    // Feature 1: Smart Backup Tutor + Learning Continuity
    continuity: {
      mine:          () => req('/continuity/my'),
      addChapters:   (id, chapters) => req(`/continuity/${id}/chapters`, { method: 'POST', body: { chapters } }),
      setChapter:    (id, chId, body) => req(`/continuity/${id}/chapters/${chId}`, { method: 'PUT', body }),
      removeChapter: (id, chId) => req(`/continuity/${id}/chapters/${chId}`, { method: 'DELETE' }),
      leave:         (id, reason) => req(`/continuity/${id}/leave`, { method: 'POST', body: { reason } }),
      backupTutors:  id => req(`/continuity/${id}/backup-tutors`),
      continueWith:  (id, body) => req(`/continuity/${id}/continue`, { method: 'POST', body })
    },

    // Feature 2: Promise Tracker
    promises: {
      mine:   () => req('/promises/my'),
      create: d => req('/promises', { method: 'POST', body: d }),
      review: (id, verdict, note) => req(`/promises/${id}/review`, { method: 'PUT', body: { verdict, note } }),
      remove: id => req('/promises/' + id, { method: 'DELETE' }),
      tutor:  tutorId => req('/promises/tutor/' + tutorId)
    },

    // Feature 3: Guardian Pass
    guardian: {
      notes:      request => req('/guardian/notes' + qs({ request })),
      addNote:    d => req('/guardian/notes', { method: 'POST', body: d }),
      removeNote: id => req('/guardian/notes/' + id, { method: 'DELETE' }),
      passes:     () => req('/guardian/passes'),
      createPass: d => req('/guardian/passes', { method: 'POST', body: d }),
      revokePass: id => req('/guardian/passes/' + id, { method: 'DELETE' })
    },

    // Feature 4: Session Escrow
    escrow: {
      quote:   tutorId => req('/escrow/quote?tutor=' + tutorId),
      book:    d => req('/escrow', { method: 'POST', body: d }),
      mine:    () => req('/escrow/my'),
      confirm: id => req(`/escrow/${id}/confirm`, { method: 'POST' }),
      dispute: (id, reason) => req(`/escrow/${id}/dispute`, { method: 'POST', body: { reason } }),
      cancel:  id => req(`/escrow/${id}/cancel`, { method: 'POST' })
    },

    notifications: {
      list:    () => req('/notifications'),
      readAll: () => req('/notifications/read-all', { method: 'PUT' })
    },

    dashboard: {
      student: () => req('/dashboard/student'),
      tutor:   () => req('/dashboard/tutor')
    },

    admin: {
      stats:        () => req('/admin/stats'),
      revenue:      range => req('/admin/revenue' + qs({ range })),
      users:        f => req('/admin/users' + qs(f)),
      block:        (id, blocked) => req(`/admin/users/${id}/block`, { method: 'PUT', body: { blocked } }),
      verification: status => req('/admin/verification' + qs({ status })),
      verify:       (tutorId, action, note) => req('/admin/verification/' + tutorId, { method: 'PUT', body: { action, note } }),
      // approve / reject ONE uploaded document of a tutor
      verifyDocument: (tutorId, docId, status, note) => req(`/admin/verification/${tutorId}/documents/${docId}`, { method: 'PUT', body: { status, note } }),
      // student course-completion certificates
      certificates:  status => req('/admin/certificates' + qs({ status })),
      reviewCertificate: (id, action, note) => req('/admin/certificates/' + id, { method: 'PUT', body: { action, note } }),
      activity:     () => req('/admin/activity'),
      escrow:       status => req('/admin/escrow' + qs({ status })),
      resolveEscrow: (id, decision, note) => req(`/admin/escrow/${id}/resolve`, { method: 'PUT', body: { decision, note } }),
      transactions: () => req('/admin/transactions'),
      reports:      status => req('/admin/reports' + qs({ status })),
      updateReport: (id, status, adminNote) => req('/admin/reports/' + id, { method: 'PUT', body: { status, adminNote } })
    }
  };

  return A;
})();

/* ---------- Tutor data loader ----------
   Page render হওয়ার আগে TC.tutors-এ আসল database-এর tutor বসিয়ে দেয়।
   Backend বন্ধ থাকলে js/data.js-এর demo data-ই থেকে যায়।                 */
TC.loadTutors = async function () {
  if (!(await API.ping())) {
    TC.demoMode = true;
    console.info('[TutorConnect] Backend পাওয়া যায়নি – demo data দিয়ে চলছে।');
    return TC.tutors;
  }
  try {
    const r = await API.tutors.list({ limit: 100, sort: 'rating' });
    if (r.tutors && r.tutors.length) TC.tutors = r.tutors;
  } catch (err) {
    console.warn('[TutorConnect] Tutor load failed:', err.message);
  }
  return TC.tutors;
};

/** Find a tutor by id even when it is not among the first page loaded into TC.tutors
    (with 1000+ tutors, request / payment / chat pages used to silently fall back to "no tutor"). */
TC.ensureTutor = async function (id) {
  if (!id) return null;
  const found = (TC.tutors || []).find(t => String(t.id) === String(id));
  if (found || !(await API.ping())) return found || null;
  try {
    const r = await API.tutors.get(id);
    if (r && r.tutor) { TC.tutors.push(r.tutor); return r.tutor; }
  } catch (err) { console.warn('[TutorConnect] tutor lookup failed:', err.message); }
  return null;
};
