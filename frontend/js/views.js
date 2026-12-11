/* =========================================================
   TutorConnect – account views (view.html?v=<name>)
   Every sidebar / "View All" / alert button lands here and talks to the real API.
   ========================================================= */
(function () {
  const { $, $$, esc } = TC;
  const root = $('#view');
  const view = new URLSearchParams(location.search).get('v') || 'requests';
  const raw = API.raw;
  const money = n => '৳' + Number(n || 0).toLocaleString('en-US');
  const when = d => d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
  const STATUS = { pending: 'badge-amber', accepted: 'badge-blue', active: 'badge-green', completed: 'badge-green', rejected: 'badge-red', cancelled: 'badge-red', paid: 'badge-green', refunded: 'badge-amber', failed: 'badge-red', open: 'badge-amber', reviewing: 'badge-blue', resolved: 'badge-green', dismissed: 'badge-red', scheduled: 'badge-blue', done: 'badge-green', approved: 'badge-green', held: 'badge-amber', released: 'badge-green', disputed: 'badge-red', kept: 'badge-green', broken: 'badge-red', in_progress: 'badge-blue', tutor_left: 'badge-red', closed: 'badge-blue', expired: 'badge-amber', revoked: 'badge-red' };
  const badge = s => `<span class="badge ${STATUS[s] || 'badge-blue'}">${esc(String(s).replace(/_/g, ' '))}</span>`;
  const empty = (t, link) => `<div class="empty card"><p>${esc(t)}</p>${link || ''}</div>`;
  const head = (title, sub) => `<h1 class="page-title">${esc(title)}</h1>${sub ? `<p class="page-sub">${esc(sub)}</p>` : ''}`;
  const set = html => { root.innerHTML = html; TC.hydrate(root); };
  const fail = e => TC.toast(e.message || 'Something went wrong');
  const jitsi = id => window.open('https://meet.jit.si/TutorConnect-' + String(id).slice(-10), '_blank', 'noopener');

  /* ---------- small modal with a form ---------- */
  function formModal({ title, body, submit = 'Save', onSubmit }) {
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<form class="modal" style="text-align:left"><h2 style="text-align:center">${esc(title)}</h2><div style="margin:14px 0;display:grid;gap:10px">${body}</div>
      <div class="m-actions"><button type="button" class="btn btn-outline" data-x>Cancel</button><button class="btn btn-primary" type="submit">${esc(submit)}</button></div></form>`;
    document.body.appendChild(back);
    const close = () => back.remove();
    back.addEventListener('click', e => { if (e.target === back || e.target.closest('[data-x]')) close(); });
    back.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target).entries());
      try { await onSubmit(f); close(); } catch (err) { fail(err); }
    });
    return close;
  }
  const confirmBox = (title, text, onYes) => TC.modal({ icon: 'alert', title, text, actions: [{ label: 'Yes', onClick: onYes }, { label: 'No', cls: 'btn-outline' }] });

  /* ---------- report a user (student <-> tutor) ---------- */
  const REPORT_REASONS = ['fraud', 'fake profile', 'misbehaviour', 'no show', 'other'];
  function reportModal(userId, name, after) {
    formModal({
      title: 'Report ' + (name || 'user'), submit: 'Send report',
      body: `<label>Reason<select class="select" name="reason" required>${REPORT_REASONS.map(r => `<option value="${r}">${r.charAt(0).toUpperCase() + r.slice(1)}</option>`).join('')}</select></label>
        <label>What happened?<textarea class="textarea" name="details" rows="4" maxlength="1000" placeholder="Describe the problem so our team can review it"></textarea></label>
        <p class="muted" style="font-size:12px">Our admin team will review your report. False reports may affect your account.</p>`,
      onSubmit: async f => { await API.reports.create({ against: userId, reason: f.reason, details: f.details }); TC.toast('Report submitted. Our team will review it.'); if (after) after(); }
    });
  }

  const nextDay = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const table = (cols, rows) => `<div class="card" style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px">
    <thead><tr>${cols.map(c => `<th style="text-align:left;padding:10px 12px;border-bottom:1px solid var(--border);color:var(--muted);font-weight:500">${c}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr>${r.map(c => `<td style="padding:10px 12px;border-bottom:1px solid var(--border);vertical-align:middle">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const btn = (label, act, id, cls = 'btn-outline') => `<button class="btn ${cls} btn-sm" data-act="${act}" data-id="${id}" style="margin:2px">${label}</button>`;
  function on(handlers) {
    root.onclick = async e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const h = handlers[b.dataset.act]; if (!h) return;
      b.disabled = true;
      try { await h(b.dataset.id, b); } catch (err) { fail(err); } finally { b.disabled = false; }
    };
  }

  /* ================= common: notifications, settings ================= */
  async function notifications() {
    const r = await raw('/notifications');
    set(head('Notifications', `${r.unread} unread`) +
      `<div style="margin-bottom:12px"><button class="btn btn-outline btn-sm" data-act="all">Mark all as read</button></div>` +
      (r.notifications.length ? r.notifications.map(n => `<a class="card notif-row" ${n.link ? `href="${esc(n.link)}"` : ''} data-act="read" data-id="${n._id}" style="display:block;padding:14px 16px;margin-bottom:8px;${n.isRead ? 'opacity:.6' : 'border-left:3px solid var(--primary)'}">
        <b>${esc(n.title)}</b><p class="muted" style="margin-top:2px">${esc(n.text)}</p><small class="muted">${when(n.createdAt)}</small></a>`).join('') : empty('No notifications yet.')));
    on({
      all: async () => { await raw('/notifications/read-all', 'PUT'); TC.toast('All marked as read'); notifications(); },
      read: async id => { raw('/notifications/' + id + '/read', 'PUT').catch(() => {}); }
    });
  }

  function settings() {
    const u = TC.getUser() || {};
    set(head('Settings', 'Manage your account') + `
      <div class="card form-card" style="max-width:520px;padding:20px;margin-bottom:16px"><h3>Account</h3>
        <p class="muted" style="margin:6px 0 12px">${esc(u.name || '')} · ${esc(u.email || '')} · ${esc(u.role || '')}</p>
        <a class="btn btn-outline" href="login.html" data-logout>Log out</a></div>
      <form id="pw" class="card form-card" style="max-width:520px;padding:20px;display:grid;gap:10px"><h3>Change password</h3>
        <input class="input" type="password" name="current" placeholder="Current password" required>
        <input class="input" type="password" name="next" placeholder="New password (min 6, include a number)" required>
        <input class="input" type="password" name="again" placeholder="Repeat new password" required>
        <button class="btn btn-primary" type="submit">Update password</button></form>`);
    $('#pw').onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      if (f.next !== f.again) return TC.toast('New passwords do not match');
      try { await raw('/auth/password', 'PUT', { current: f.current, next: f.next }); TC.toast('Password updated'); e.target.reset(); } catch (err) { fail(err); }
    };
  }

  /* ================= student ================= */
  async function requests() {
    const r = await API.requests.mine();
    set(head('My Requests', 'Tuition requests you sent to tutors') + (r.requests.length ? table(
      ['Tutor', 'Subject', 'Class', 'Budget', 'Status', 'Trial', 'Actions'],
      r.requests.map(q => {
        const tn = q.tutor && q.tutor.user ? q.tutor.user.name : 'Open post';
        const tid = q.tutor && q.tutor._id;
        const acts = [];
        if (tid && ['accepted', 'active'].includes(q.status)) acts.push(`<a class="btn btn-primary btn-sm" href="payment.html?tutor=${tid}" style="margin:2px">Pay</a>`);
        if (tid) acts.push(`<a class="btn btn-outline btn-sm" href="chat.html?tutor=${tid}" style="margin:2px">Message</a>`);
        if (q.tutor && q.tutor.user && q.tutor.user._id) acts.push(btn('Report', 'reporttutor', esc(q.tutor.user._id + '|' + (q.tutor.user.name || 'tutor').replace(/\|/g, ' ')), 'btn-danger-outline'));
        if (tid && !q.trialClass?.requested && ['pending', 'accepted'].includes(q.status)) acts.push(btn('Trial class', 'trial', q._id));
        if (q.status === 'active') acts.push(btn('Complete', 'complete', q._id, 'btn-success'));
        if (['pending', 'accepted'].includes(q.status)) acts.push(btn('Cancel', 'cancel', q._id, 'btn-danger-outline'));
        return [esc(tn), esc(q.subject), q.grade, money(q.budget), badge(q.status),
          q.trialClass?.requested ? `${badge(q.trialClass.status)}<br><small class="muted">${when(q.trialClass.date)}</small>` : '—', acts.join('')];
      })) : empty('You have not sent any request yet.', '<a class="btn btn-primary" href="tutors.html">Find a tutor</a>')));
    on({
      reporttutor: v => { const i = v.indexOf('|'); reportModal(v.slice(0, i), v.slice(i + 1)); },
      cancel: id => confirmBox('Cancel request?', 'The tutor will be notified.', async () => { await API.requests.setStatus(id, 'cancelled'); TC.toast('Request cancelled'); requests(); }),
      complete: async id => { await API.requests.setStatus(id, 'completed'); TC.toast('Marked as completed — you can now review the tutor'); requests(); },
      trial: id => formModal({ title: 'Request a trial class', submit: 'Send', body: `<label>Preferred date<input class="input" type="date" name="date" min="${nextDay(1)}" value="${nextDay(2)}" required></label>`,
        onSubmit: async f => { await API.requests.trial(id, new Date(f.date).toISOString()); TC.toast('Trial class requested'); requests(); } })
    });
  }

  async function favorites() {
    const r = await API.tutors.favorites();
    set(head('Favorites', 'Tutors you saved') + (r.tutors.length ? `<div class="grid-4">${r.tutors.map(t => `
      <div class="card tcard" style="padding:16px;text-align:center">${TC.avatar(t.name, 56, t.g)}
        <h3 style="margin-top:8px"><a href="tutor-profile.html?id=${t.id}">${esc(t.name)}</a></h3>
        <p class="muted">${esc(t.subject)} · ${esc(t.location)}</p><p>${money(t.fee)}/mo · ★ ${Number(t.rating).toFixed(1)}</p>
        <div style="margin-top:10px"><a class="btn btn-outline btn-sm" href="tutor-profile.html?id=${t.id}">View</a> ${btn('Remove', 'unfav', t.id, 'btn-danger-outline')}</div></div>`).join('')}</div>`
      : empty('No favorite tutors yet.', '<a class="btn btn-primary" href="tutors.html">Browse tutors</a>')));
    on({ unfav: async id => { await API.tutors.favorite(id); TC.toast('Removed from favorites'); favorites(); } });
  }

  async function classes() {
    const [a, b] = await Promise.all([API.requests.mine('accepted'), API.requests.mine('active')]);
    const list = [...b.requests, ...a.requests];
    set(head('My Classes', 'Accepted and running tuitions') + (list.length ? list.map(q => {
      const tn = q.tutor && q.tutor.user ? q.tutor.user.name : 'Tutor';
      return `<div class="card class-item" style="margin-bottom:10px">${TC.avatar(tn, 44)}<div class="info"><b>${esc(q.subject)}</b>
        <p>${esc((q.days || []).join(', ') || 'Flexible days')}${q.preferredTime?.from ? ` · ${q.preferredTime.from}–${q.preferredTime.to}` : ''}</p><p>With ${esc(tn)} ${badge(q.status)}</p></div>
        <div>${btn('Join class', 'join', q._id, 'btn-primary')} ${q.tutor ? `<a class="btn btn-outline btn-sm" href="chat.html?tutor=${q.tutor._id}">Message</a>` : ''}</div></div>`;
    }).join('') : empty('No running classes yet.', '<a class="btn btn-primary" href="tutors.html">Find a tutor</a>')));
    on({ join: id => jitsi(id) });
  }

  async function studentProfile() {
    const u = (await API.auth.me()).user;
    set(head('My Profile') + `<form id="pf" class="card form-card" style="max-width:560px;padding:20px;display:grid;gap:10px">
      <label>Name<input class="input" name="name" value="${esc(u.name)}" required minlength="2"></label>
      <label>Email<input class="input" value="${esc(u.email)}" disabled></label>
      <label>Phone<input class="input" name="phone" value="${esc(u.phone || '')}"></label>
      <label>Gender<select class="select" name="gender"><option value="m" ${u.gender === 'm' ? 'selected' : ''}>Male</option><option value="f" ${u.gender === 'f' ? 'selected' : ''}>Female</option><option value="other" ${u.gender === 'other' ? 'selected' : ''}>Other</option></select></label>
      <label>Class (1-12)<input class="input" type="number" min="1" max="12" name="grade" value="${u.grade || ''}"></label>
      <label>Location<input class="input" name="location" value="${esc(u.location || '')}"></label>
      <button class="btn btn-primary" type="submit">Save changes</button></form>`);
    $('#pf').onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target)); if (!f.grade) delete f.grade;
      try { const r = await API.auth.update(f); TC.setUser({ ...TC.getUser(), name: r.user.name }); TC.toast('Profile updated'); } catch (err) { fail(err); }
    };
  }

  /* ================= tutor ================= */
  async function tutorProfile() {
    const me = (await API.auth.me()).user, t = me.tutorProfile;
    if (!t) return set(empty('Tutor profile not found.'));
    const slots = (t.availability || []).slice();
    const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const slotRow = (s = { day: 'Sat', from: '19:00', to: '21:00' }) => `<div class="slot" style="display:flex;gap:8px"><select class="select" data-k="day">${DAYS.map(d => `<option ${d === s.day ? 'selected' : ''}>${d}</option>`).join('')}</select>
      <input class="input" type="time" data-k="from" value="${s.from}"><input class="input" type="time" data-k="to" value="${s.to}"><button type="button" class="btn btn-outline btn-sm" data-rm>✕</button></div>`;
    set(head('My Profile', 'Changing education or university sends your profile back to verification') + `
      <form id="pic" class="card form-card" style="max-width:640px;padding:20px;display:flex;gap:16px;align-items:center;margin-bottom:16px">
        ${TC.avatar(me.name, 72, me.gender, me.avatar)}<div style="flex:1"><b>Profile photo</b><p class="muted" style="font-size:12px">JPG or PNG. Students trust profiles with a clear face photo.</p>
        <input class="input" type="file" name="file" accept=".jpg,.jpeg,.png" required></div><button class="btn btn-outline" type="submit">Upload</button></form>
      <form id="tf" class="card form-card" style="max-width:640px;padding:20px;display:grid;gap:10px">
        <label>Main subject<input class="input" name="subject" value="${esc(t.subject)}" required></label>
        <label>Monthly fee (৳)<input class="input" type="number" min="0" name="fee" value="${t.fee}" required></label>
        <label>Location<input class="input" name="location" value="${esc(t.location)}" required></label>
        <label>Experience (years)<input class="input" type="number" min="0" name="experience" value="${t.experience || 0}"></label>
        <div style="display:flex;gap:8px"><label style="flex:1">Class from<input class="input" type="number" min="1" max="12" name="gmin" value="${t.grades?.min ?? 5}"></label><label style="flex:1">Class to<input class="input" type="number" min="1" max="12" name="gmax" value="${t.grades?.max ?? 12}"></label></div>
        <div><b>Mode</b> <label><input type="checkbox" name="modeOnline" ${(t.modes || []).includes('Online') ? 'checked' : ''}> Online</label> <label><input type="checkbox" name="modeOffline" ${(t.modes || []).includes('Offline') ? 'checked' : ''}> Offline</label></div>
        <label>Education<input class="input" name="education" value="${esc(t.education || '')}"></label>
        <label>University<input class="input" name="university" value="${esc(t.university || '')}"></label>
        <label>Bio<textarea class="textarea" name="bio" rows="4">${esc(t.bio || '')}</textarea></label>
        <div><b>Weekly availability</b><div id="slots" style="display:grid;gap:8px;margin:8px 0">${slots.map(slotRow).join('')}</div><button type="button" class="btn btn-outline btn-sm" id="addSlot">+ Add slot</button></div>
        <button class="btn btn-primary" type="submit">Save profile</button></form>
      <form id="cf" class="card form-card" style="max-width:640px;padding:20px;display:grid;gap:10px;margin-top:16px"><h3>Verification documents</h3>
        <ul>${(t.certificates || []).map(c => `<li><a class="link" href="${esc(c.file)}" target="_blank" rel="noopener">${esc(c.title)}</a> <small class="muted">(${esc(c.type || 'certificate')})</small> ${badge(c.status || 'pending')}${c.status === 'rejected' && c.note ? ` <small class="muted">– ${esc(c.note)}</small>` : ''}</li>`).join('') || '<li class="muted">None uploaded yet</li>'}</ul>
        <select class="select" name="type"><option value="identity">Identity (NID / passport)</option><option value="qualification">Qualification (degree / transcript)</option><option value="certificate" selected>Certificate</option></select>
        <input class="input" name="title" placeholder="Document title"><input class="input" type="file" name="file" accept=".jpg,.jpeg,.png,.pdf" required>
        <button class="btn btn-outline" type="submit">Upload document</button></form>`);
    $('#pic').onsubmit = async e => {
      e.preventDefault();
      try { await API.raw('/auth/avatar', 'POST', null, new FormData(e.target)); TC.toast('Photo updated'); tutorProfile(); } catch (err) { fail(err); }
    };
    $('#addSlot').onclick = () => $('#slots').insertAdjacentHTML('beforeend', slotRow());
    $('#slots').onclick = e => { if (e.target.closest('[data-rm]')) e.target.closest('.slot').remove(); };
    $('#tf').onsubmit = async e => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const body = {
        subject: f.subject, fee: +f.fee, location: f.location, experience: +f.experience, bio: f.bio,
        grades: { min: +f.gmin, max: +f.gmax },
        modes: [f.modeOnline && 'Online', f.modeOffline && 'Offline'].filter(Boolean),
        availability: $$('.slot', e.target).map(r => Object.fromEntries($$('[data-k]', r).map(i => [i.dataset.k, i.value])))
      };
      if (f.education !== (t.education || '')) body.education = f.education;
      if (f.university !== (t.university || '')) body.university = f.university;
      try { await API.tutors.updateMe(body); TC.toast('Profile saved'); } catch (err) { fail(err); }
    };
    $('#cf').onsubmit = async e => {
      e.preventDefault();
      try { await API.raw('/tutors/me/certificates', 'POST', null, new FormData(e.target)); TC.toast('Certificate uploaded — pending verification'); tutorProfile(); } catch (err) { fail(err); }
    };
  }

  async function students() {
    const r = await API.requests.incoming();
    set(head('My Students', 'Requests sent to you') + (r.requests.length ? table(
      ['Student', 'Subject', 'Class', 'Budget', 'Status', 'Trial', 'Actions'],
      r.requests.map(q => {
        const a = [];
        if (q.status === 'pending') a.push(btn('Accept', 'accepted', q._id, 'btn-success'), btn('Reject', 'rejected', q._id, 'btn-danger-outline'));
        if (q.status === 'accepted') a.push(btn('Start', 'active', q._id, 'btn-primary'));
        if (q.status === 'active') a.push(btn('Join class', 'join', q._id, 'btn-primary'), btn('Complete', 'completed', q._id, 'btn-success'));
        if (q.trialClass?.status === 'pending') a.push(btn('Confirm trial', 'trial', q._id));
        if (q.student && q.student._id) a.push(btn('Report', 'reportstudent', esc(q.student._id + '|' + (q.student.name || 'student').replace(/\|/g, ' ')), 'btn-danger-outline'));
        return [esc(q.student?.name || 'Student'), esc(q.subject), q.grade, money(q.budget), badge(q.status),
          q.trialClass?.requested ? `${badge(q.trialClass.status)}<br><small class="muted">${when(q.trialClass.date)}</small>` : '—', a.join('')];
      })) : empty('No requests yet. Complete your profile to get more.')));
    const setStatus = s => async id => { await API.requests.setStatus(id, s); TC.toast('Request ' + s); students(); };
    on({
      accepted: setStatus('accepted'), rejected: setStatus('rejected'), active: setStatus('active'), completed: setStatus('completed'),
      join: id => jitsi(id),
      reportstudent: v => { const i = v.indexOf('|'); reportModal(v.slice(0, i), v.slice(i + 1)); },
      trial: async id => { await raw(`/requests/${id}/trial`, 'POST', { status: 'scheduled', date: (r.requests.find(x => x._id === id).trialClass || {}).date }); TC.toast('Trial class confirmed'); students(); }
    });
  }

  async function earnings() {
    const [e, p] = await Promise.all([API.payments.earnings(), API.payments.mine()]);
    const max = Math.max(1, ...e.monthly.map(m => m.earning));
    set(head('Earnings', 'After the platform commission') + `<div class="stats"><div class="card stat"><span class="ico tone-green"><i data-icon="wallet"></i></span><span class="lbl">Total earned</span><span class="val">${money(e.total)}</span></div>
      <div class="card stat"><span class="ico tone-blue"><i data-icon="card"></i></span><span class="lbl">Payments received</span><span class="val">${p.payments.filter(x => x.status === 'paid').length}</span></div></div>
      <div class="card panel"><div class="panel-head"><h3>Monthly earnings</h3></div>${e.monthly.length ? e.monthly.map(m => `<div style="display:flex;align-items:center;gap:10px;margin:6px 0"><span style="width:70px">${m.month}</span><div style="flex:1;background:var(--primary-50);border-radius:6px"><div style="width:${Math.round(m.earning / max * 100)}%;background:var(--primary);height:14px;border-radius:6px"></div></div><b>${money(m.earning)}</b></div>`).join('') : '<p class="muted">No earnings yet.</p>'}</div>
      <h3 style="margin:18px 0 8px">Payments</h3>` + (p.payments.length ? table(['Date', 'Student', 'Fee', 'Commission', 'You get', 'Status'],
      p.payments.map(x => [when(x.createdAt), esc(x.student?.name || ''), money(x.fee), money(x.commission), money(x.tutorEarning), badge(x.status)])) : empty('No payments yet.')));
  }

  async function tutorReviews() {
    const t = (await API.auth.me()).user.tutorProfile;
    const r = t ? await API.reviews.forTutor(t._id) : { reviews: [] };
    set(head('Reviews', `${r.reviews.length} review(s) · average ★ ${Number(t?.rating || 0).toFixed(1)}`) + (r.reviews.length ? r.reviews.map(v => `<div class="card review" style="padding:14px 16px;margin-bottom:8px">
      <div class="row-between"><b>${esc(v.student?.name || 'Student')}</b><span class="star">★ ${Number(v.overall).toFixed(1)}</span></div>
      <p>${esc(v.text || '')}</p><small class="muted">Teaching ${v.teaching} · Communication ${v.communication} · Punctuality ${v.punctuality} · ${when(v.createdAt)}</small></div>`).join('') : empty('No reviews yet.')));
  }

  /* ================= student: completion certificates ================= */
  async function studentCertificates() {
    const r = await API.certificates.mine();
    set(head('My Certificates', 'Upload your course completion certificates. An admin checks each one before it shows as approved.') + `
      <form id="certForm" class="card form-card" style="max-width:640px;padding:20px;display:grid;gap:10px;margin-bottom:16px">
        <h3>Upload a certificate</h3>
        <input class="input" name="title" placeholder="Certificate title (e.g. Python Basics – Completion)" required maxlength="120">
        <input class="input" name="course" placeholder="Course name" maxlength="120">
        <input class="input" name="institute" placeholder="Institute / platform" maxlength="120">
        <label>Issued on <input class="input" type="date" name="issuedOn" max="${nextDay(0)}"></label>
        <input class="input" type="file" name="file" accept=".jpg,.jpeg,.png,.pdf" required>
        <button class="btn btn-primary" type="submit">Upload for approval</button>
      </form>` +
      (r.certificates.length ? table(['Title', 'Course', 'Institute', 'Uploaded', 'Status', 'Admin note', ''],
        r.certificates.map(c => [`<a class="link" href="${esc(c.file)}" target="_blank" rel="noopener">${esc(c.title)}</a>`, esc(c.course || '—'), esc(c.institute || '—'), when(c.createdAt), badge(c.status), esc(c.note || '—'),
          c.status === 'approved' ? '' : btn('Delete', 'del', c._id, 'btn-danger-outline')])) : empty('No certificates uploaded yet.')));
    $('#certForm').onsubmit = async e => {
      e.preventDefault();
      try { await API.certificates.upload(new FormData(e.target)); TC.toast('Certificate uploaded — waiting for admin approval'); studentCertificates(); } catch (err) { fail(err); }
    };
    on({ del: id => confirmBox('Delete certificate?', 'This cannot be undone.', async () => { await API.certificates.remove(id); TC.toast('Certificate deleted'); studentCertificates(); }) });
  }

  /* ================= admin: approve / reject student certificates ================= */
  async function adminCertificates() {
    const s = new URLSearchParams(location.search).get('status') || 'pending';
    const r = await API.admin.certificates(s);
    set(head('Student Certificates', 'Verify course completion certificates uploaded by students') +
      `<div style="margin-bottom:12px">${['pending', 'approved', 'rejected'].map(x => `<a class="btn ${x === s ? 'btn-primary' : 'btn-outline'} btn-sm" href="view.html?v=certificates&status=${x}">${x[0].toUpperCase() + x.slice(1)} (${r.counts[x]})</a>`).join(' ')}</div>` +
      (r.certificates.length ? table(['Student', 'Certificate', 'Course', 'Institute', 'Uploaded', 'Status', 'Action'],
        r.certificates.map(c => [`${esc(c.user?.name || 'Deleted user')}<br><small class="muted">${esc(c.user?.email || '')}</small>`,
          `<a class="link" href="${esc(c.file)}" target="_blank" rel="noopener">${esc(c.title)}</a>`, esc(c.course || '—'), esc(c.institute || '—'), when(c.createdAt), badge(c.status),
          c.status === 'pending' ? btn('Approve', 'approve', c._id, 'btn-success') + btn('Reject', 'reject', c._id, 'btn-danger-outline') : (c.note ? `<small>${esc(c.note)}</small>` : '—')])) : empty('Nothing here. 🎉')));
    const decide = action => id => formModal({
      title: action === 'approve' ? 'Approve certificate' : 'Reject certificate', submit: action === 'approve' ? 'Approve' : 'Reject',
      body: `<textarea class="textarea" name="note" rows="3" placeholder="${action === 'approve' ? 'Optional note' : 'Reason shown to the student'}"></textarea>`,
      onSubmit: async f => { await API.admin.reviewCertificate(id, action, f.note); TC.toast(action === 'approve' ? 'Certificate approved' : 'Certificate rejected'); adminCertificates(); }
    });
    on({ approve: decide('approve'), reject: decide('reject') });
  }

  /* ================= admin ================= */
  async function adminUsers() {
    const q = new URLSearchParams(location.search);
    const r = await API.admin.users({ q: q.get('q') || '', role: q.get('role') || '', limit: 50 });
    set(head('Users', `${r.count} user(s)`) + `<form class="search-bar" style="margin-bottom:12px" id="uf"><input class="input" name="q" placeholder="Search name or email" value="${esc(q.get('q') || '')}">
      <select class="select" name="role"><option value="">All roles</option>${['student', 'tutor', 'admin'].map(x => `<option ${q.get('role') === x ? 'selected' : ''}>${x}</option>`).join('')}</select><button class="btn btn-primary" type="submit">Filter</button></form>` +
      table(['Name', 'Email', 'Role', 'Joined', 'Status', 'Actions'], r.users.map(u => [esc(u.name), esc(u.email), badge(u.role), when(u.createdAt), u.isBlocked ? badge('cancelled').replace('cancelled', 'blocked') : badge('active'),
        u.role === 'admin' ? '—' : btn(u.isBlocked ? 'Unblock' : 'Block', 'block', u._id + '|' + !u.isBlocked) + btn('Delete', 'del', u._id, 'btn-danger-outline')])));
    $('#uf').onsubmit = e => { e.preventDefault(); const f = new URLSearchParams(new FormData(e.target)); f.set('v', 'users'); location.search = f.toString(); };
    on({
      block: async v => { const [id, b] = v.split('|'); await API.admin.block(id, b === 'true'); TC.toast(b === 'true' ? 'User blocked' : 'User unblocked'); adminUsers(); },
      del: id => confirmBox('Delete user?', 'This cannot be undone.', async () => { await raw('/admin/users/' + id, 'DELETE'); TC.toast('User deleted'); adminUsers(); })
    });
  }

  async function adminRequests() {
    const s = new URLSearchParams(location.search).get('status') || '';
    const r = await raw('/admin/tuitions' + (s ? '?status=' + s : ''));
    set(head('Tuition Requests', `${r.count} request(s)`) + `<div style="margin-bottom:12px">${['', 'pending', 'accepted', 'active', 'completed', 'rejected', 'cancelled'].map(x => `<a class="btn ${x === s ? 'btn-primary' : 'btn-outline'} btn-sm" href="view.html?v=requests&status=${x}">${x || 'All'}</a>`).join(' ')}</div>` +
      (r.requests.length ? table(['Student', 'Tutor', 'Subject', 'Class', 'Budget', 'Status', 'Date'], r.requests.map(q => [esc(q.student?.name || ''), esc(q.tutor?.user?.name || 'Open post'), esc(q.subject), q.grade, money(q.budget), badge(q.status), when(q.createdAt)])) : empty('Nothing here.')));
  }

  async function adminReviews() {
    const r = await raw('/admin/reviews');
    set(head('Reviews', `${r.count} review(s)`) + (r.reviews.length ? table(['Student', 'Tutor', 'Rating', 'Comment', 'Status', 'Action'],
      r.reviews.map(v => [esc(v.student?.name || ''), esc(v.tutor?.user?.name || ''), '★ ' + Number(v.overall).toFixed(1), esc(v.text || ''), v.isHidden ? badge('cancelled').replace('cancelled', 'hidden') : badge('active').replace('active', 'visible'),
        btn(v.isHidden ? 'Show' : 'Hide', 'hide', v._id + '|' + !v.isHidden)])) : empty('No reviews.')));
    on({ hide: async v => { const [id, h] = v.split('|'); await raw(`/admin/reviews/${id}/hide`, 'PUT', { hidden: h === 'true' }); TC.toast(h === 'true' ? 'Review hidden' : 'Review visible'); adminReviews(); } });
  }

  async function adminReports() {
    const st = new URLSearchParams(location.search).get('status') || '';
    const r = await API.admin.reports(st);
    const tabs = `<div style="margin-bottom:12px">${['', 'open', 'reviewing', 'resolved', 'dismissed'].map(x => `<a class="btn ${x === st ? 'btn-primary' : 'btn-outline'} btn-sm" href="view.html?v=reports&status=${x}">${x ? x.charAt(0).toUpperCase() + x.slice(1) : 'All'}</a>`).join(' ')}</div>`;
    set(head('Reports', `${r.count} report(s)`) + tabs + (r.reports.length ? table(['Code', 'Reporter', 'Against', 'Reason', 'Details', 'Status', 'Admin note', 'Date', 'Action'],
      r.reports.map(x => [esc(x.code || ''), esc(x.reporter?.name || '') + (x.reporter?.role ? `<br><small class="muted">${esc(x.reporter.role)}</small>` : ''),
        esc(x.against?.name || 'Removed user') + (x.against?.role ? `<br><small class="muted">${esc(x.against.role)}</small>` : ''), esc(x.reason), esc(x.details || ''), badge(x.status), esc(x.adminNote || '—'), when(x.createdAt),
        btn('Review', 'reviewing', x._id) + btn('Resolve', 'resolved', x._id, 'btn-success') + btn('Dismiss', 'dismissed', x._id, 'btn-danger-outline') +
        (x.against && x.against.role !== 'admin' ? btn('Block user', 'blockuser', esc(x.against._id + '|' + (x.against.name || 'user').replace(/\|/g, ' ')), 'btn-danger-outline') : '')])) : empty(st ? 'No ' + st + ' reports.' : 'No reports. 🎉')));
    const upd = s => id => formModal({ title: 'Admin note', submit: 'Save', body: '<textarea class="textarea" name="adminNote" rows="3" placeholder="Optional note (the reporter will see it)"></textarea>',
      onSubmit: async f => { await raw('/admin/reports/' + id, 'PUT', { status: s, adminNote: f.adminNote }); TC.toast('Report ' + s); adminReports(); } });
    on({
      reviewing: upd('reviewing'), resolved: upd('resolved'), dismissed: upd('dismissed'),
      blockuser: v => { const i = v.indexOf('|'); const id = v.slice(0, i), nm = v.slice(i + 1);
        confirmBox('Block ' + nm + '?', 'They will not be able to log in until you unblock them from Users.', async () => { await API.admin.block(id, true); TC.toast(nm + ' blocked'); adminReports(); }); }
    });
  }

  async function finance() {
    const [s, t] = await Promise.all([API.admin.stats(), API.admin.transactions()]);
    const st = s.stats || s;
    const cards = {
      'Platform revenue': st.platformRevenue ?? st.revenue ?? st.totalRevenue,
      'Total paid by students': st.totalTransactions,
      'Transactions': st.transactionCount,
      'Students': st.totalStudents ?? st.users ?? st.totalUsers,
      'Tutors': st.totalTutors ?? st.tutors
    };
    const isMoney = k => k === 'Platform revenue' || k === 'Total paid by students';
    set(head('Finance', 'Platform revenue and transactions') + `<div class="stats">${Object.entries(cards).filter(([, v]) => v != null).map(([k, v]) => `<div class="card stat"><span class="lbl">${k}</span><span class="val">${isMoney(k) ? money(v) : Number(v).toLocaleString('en-US')}</span></div>`).join('')}</div>` +
      (t.payments.length ? table(['Code', 'Student', 'Tutor', 'Total', 'Commission', 'Status', 'Refund'], t.payments.map(p => [esc(p.code || p.trxId || ''), esc(p.student?.name || ''), esc(p.tutor?.user?.name || ''), money(p.total), money(p.commission), badge(p.status),
        p.refund?.status === 'pending' ? `<small>${esc(p.refund.reason || '')}</small><br>${btn('Approve', 'ref-y', p._id, 'btn-success')}${btn('Reject', 'ref-n', p._id, 'btn-danger-outline')}` : (p.refund?.status && p.refund.status !== 'none' ? badge(p.refund.status) : '—')])) : empty('No transactions yet.')));
    const ref = ok => async id => { await raw(`/admin/payments/${id}/refund`, 'PUT', { approve: ok }); TC.toast(ok ? 'Refund approved' : 'Refund rejected'); finance(); };
    on({ 'ref-y': ref(true), 'ref-n': ref(false) });
  }

  /* =====================================================================
     Feature 1 - Smart Backup Tutor + Learning Continuity
     ===================================================================== */
  const bar = p => `<div class="pbar"><span style="width:${p.percent}%"></span></div><small class="muted">${p.done}/${p.total} chapters done · ${p.percent}%</small>`;
  const mark = s => (s === 'done' ? '✔' : s === 'in_progress' ? '▶' : '○');

  /** read-only chapter list (student side) */
  const chapterList = t => t.chapters.length
    ? `<ul class="chlist">${t.chapters.map(c => `<li class="${c.status}"><span>${mark(c.status)}</span><span class="grow">${esc(c.title)}</span>${c.status !== 'pending' ? badge(c.status) : ''}</li>`).join('')}</ul>`
    : '<p class="muted" style="margin-top:8px">The chapter list has not been added yet.</p>';

  async function studentProgress() {
    const r = await API.continuity.mine();
    set(head('Learning Progress', 'Your chapter record stays with you. If a tutor stops, the next tutor can continue from the same point.') +
      (r.tracks.length ? r.tracks.map(t => {
        const tn = t.tutor?.user?.name || 'Tutor';
        let actions = '';
        if (t.status === 'active') actions = btn('My tutor stopped teaching', 'left', t._id, 'btn-danger-outline');
        if (t.status === 'tutor_left') actions = t.continuedBy
          ? '<span class="muted">Continuation request sent - check My Requests.</span>'
          : btn('Find a backup tutor', 'backup', t._id, 'btn-primary');
        return `<div class="card panel" style="padding:16px;margin-bottom:14px">
          <div class="row-between"><div><h3>${esc(t.subject)} <small class="muted">with ${esc(tn)}</small></h3>
            ${t.handoff?.fromTutorName ? `<small class="muted">Continues from ${esc(t.handoff.fromTutorName)}${t.handoff.shared && t.handoff.resumeFrom ? ` - resumed from "${esc(t.handoff.resumeFrom)}"` : ''}</small>` : ''}</div>${badge(t.status)}</div>
          ${bar(t.progress)}${chapterList(t)}
          ${t.status === 'tutor_left' ? `<p class="muted" style="margin-top:8px">Tutor stopped on ${when(t.leftAt)}${t.leftReason ? ' - ' + esc(t.leftReason) : ''}</p>` : ''}
          <div style="margin-top:10px">${actions}</div><div id="bk-${t._id}"></div></div>`;
      }).join('') : empty('No running tuition yet. Your progress record appears here once a tutor accepts your request.', '<a class="btn btn-primary" href="tutors.html">Find a tutor</a>')));

    on({
      left: id => formModal({
        title: 'Your tutor stopped teaching?', submit: 'Confirm',
        body: '<p class="muted">Your chapter progress is kept. The current tuition will be closed.</p><textarea class="textarea" name="reason" rows="3" maxlength="300" placeholder="What happened? (optional)"></textarea>',
        onSubmit: async f => { await API.continuity.leave(id, f.reason); TC.toast('Saved. Now pick a backup tutor.'); studentProgress(); }
      }),
      backup: async (id) => {
        const box = $('#bk-' + id);
        const b = await API.continuity.backupTutors(id);
        box.innerHTML = `<div class="suggest"><b>Suggested backup tutors</b>
          <p class="muted" style="margin:4px 0 8px">${b.progress.done}/${b.progress.total} chapters are done${b.resumeFrom ? `, so teaching can resume from <b>${esc(b.resumeFrom)}</b>` : ''}.</p>
          <label style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><input type="checkbox" id="share-${id}" checked> Let the new tutor see my previous progress</label>
          ${b.tutors.length ? b.tutors.map(t => `<div class="cand">${TC.avatar(t.name, 44, t.g, t.photo)}
            <div class="info"><b>${esc(t.name)}</b> ${TC.badges(t)}<p class="muted">${esc(t.subject)} · ${esc(t.location)} · ${money(t.fee)}/mo · ★ ${Number(t.rating).toFixed(1)}</p></div>
            <span class="badge badge-green">${t.match}% match</span>
            ${btn('Continue with this tutor', 'pick', id + '|' + t.id, 'btn-primary')}</div>`).join('')
            : '<p class="muted">No other verified tutor teaches this subject yet. Try again later or search manually.</p>'}</div>`;
      },
      pick: async v => {
        const [id, tutorId] = v.split('|');
        const share = !!($('#share-' + id) || {}).checked;
        await API.continuity.continueWith(id, { tutorId, shareHistory: share });
        TC.toast(share ? 'Request sent - your progress was shared' : 'Request sent');
        studentProgress();
      }
    });
  }

  async function tutorProgress() {
    const r = await API.continuity.mine();
    set(head('Learning Progress', 'Keep the chapter list up to date. If you ever stop teaching, the student can hand this record to a new tutor.') +
      (r.tracks.length ? r.tracks.map(t => {
        const h = t.handoff && t.handoff.from;
        return `<div class="card panel" style="padding:16px;margin-bottom:14px">
          <div class="row-between"><h3>${esc(t.subject)} <small class="muted">- ${esc(t.student?.name || 'Student')}${t.grade ? ' (Class ' + t.grade + ')' : ''}</small></h3>${badge(t.status)}</div>
          ${h ? `<p class="muted" style="margin:6px 0">${t.handoff.shared
            ? `Handover from <b>${esc(t.handoff.fromTutorName || 'the previous tutor')}</b>: the student shared the old record${t.handoff.resumeFrom ? ` - continue from <b>${esc(t.handoff.resumeFrom)}</b>` : ''}.`
            : `The student continued after <b>${esc(t.handoff.fromTutorName || 'a previous tutor')}</b> but did not share the old progress.`}</p>` : ''}
          ${bar(t.progress)}
          ${t.chapters.length ? `<ul class="chlist">${t.chapters.map(c => `<li class="${c.status}"><span>${mark(c.status)}</span><span class="grow">${esc(c.title)}</span>
            ${c.status === 'pending' ? btn('Start', 'ch', `${t._id}|${c._id}|in_progress`) + btn('Remove', 'chdel', `${t._id}|${c._id}`, 'btn-danger-outline') : ''}
            ${c.status === 'in_progress' ? btn('Mark done', 'ch', `${t._id}|${c._id}|done`, 'btn-success') + btn('Undo', 'ch', `${t._id}|${c._id}|pending`) : ''}
            ${c.status === 'done' ? `<small class="muted">${when(c.doneAt)}</small>` + btn('Reopen', 'ch', `${t._id}|${c._id}|in_progress`) : ''}</li>`).join('')}</ul>` : '<p class="muted" style="margin-top:8px">No chapters yet - add the syllabus below.</p>'}
          <form data-addch="${t._id}" style="margin-top:12px;display:grid;gap:8px">
            <textarea class="textarea" name="chapters" rows="3" placeholder="Add chapters - one per line&#10;e.g. Chapter 1: Real Numbers" required></textarea>
            <div><button class="btn btn-outline btn-sm" type="submit">Add chapters</button> ${btn('I can no longer teach this student', 'stop', t._id, 'btn-danger-outline')}</div></form></div>`;
      }).join('') : empty('No running tuition yet. Records appear here once you accept a request.')));

    root.querySelectorAll('form[data-addch]').forEach(f => {
      f.onsubmit = async e => {
        e.preventDefault();
        const list = String(new FormData(f).get('chapters')).split('\n').map(x => x.trim()).filter(Boolean);
        try { await API.continuity.addChapters(f.dataset.addch, list); TC.toast('Chapters added'); tutorProgress(); } catch (err) { fail(err); }
      };
    });
    on({
      ch: async v => { const [id, ch, status] = v.split('|'); await API.continuity.setChapter(id, ch, { status }); tutorProgress(); },
      chdel: async v => { const [id, ch] = v.split('|'); await API.continuity.removeChapter(id, ch); tutorProgress(); },
      stop: id => formModal({
        title: 'Stop teaching this student?', submit: 'Stop teaching',
        body: '<p class="muted">The tuition will be cancelled. The student keeps the chapter record and can pick a backup tutor.</p><textarea class="textarea" name="reason" rows="3" maxlength="300" placeholder="Reason (optional)"></textarea>',
        onSubmit: async f => { await API.continuity.leave(id, f.reason); TC.toast('Tuition ended'); tutorProgress(); }
      })
    });
  }

  /* =====================================================================
     Feature 2 - Promise Tracker
     ===================================================================== */
  const dueText = d => { const n = Math.ceil((new Date(d) - Date.now()) / 864e5); return n <= 0 ? 'due now' : `due in ${n} day${n === 1 ? '' : 's'}`; };
  const groupBy = (list, key) => { const m = new Map(); list.forEach(x => { const k = key(x); (m.get(k) || m.set(k, []).get(k)).push(x); }); return [...m.values()]; };

  async function studentPromises() {
    const r = await API.promises.mine();
    set(head('Promises', 'At the start of a tuition your tutor makes 2-3 promises. Tell us whether each one was kept - it builds the tutor\'s public "Promise Kept" score.') +
      (r.promises.length ? groupBy(r.promises, p => p.request?._id).map(g => {
        const p0 = g[0], st = p0.tutor?.promiseStats || {};
        return `<div class="card panel" style="padding:16px;margin-bottom:14px">
          <div class="row-between"><h3>${esc(p0.request?.subject || 'Tuition')} <small class="muted">with ${esc(p0.tutor?.user?.name || 'Tutor')}</small></h3>
            ${st.total ? `<span class="badge badge-blue">Promise Kept: ${st.rate}% (${st.total} reviewed)</span>` : ''}</div>
          ${g.map(p => `<div class="class-item" style="gap:10px;align-items:center;margin-top:8px"><div class="info" style="flex:1"><b>${esc(p.text)}</b>
            <p class="muted">${p.status === 'pending' ? dueText(p.dueDate) : 'reviewed ' + when(p.reviewedAt)}${p.studentNote ? ' · "' + esc(p.studentNote) + '"' : ''}</p></div>
            ${badge(p.status)}${p.status === 'pending' ? btn('Kept', 'kept', p._id, 'btn-success') + btn('Not kept', 'broken', p._id, 'btn-danger-outline') : ''}</div>`).join('')}</div>`;
      }).join('') : empty('No promises yet. They appear here when a tutor makes one for your tuition.')));

    const review = verdict => id => formModal({
      title: verdict === 'kept' ? 'Promise kept?' : 'Promise not kept?', submit: 'Save',
      body: '<textarea class="textarea" name="note" rows="3" maxlength="300" placeholder="Add a short comment (optional)"></textarea>',
      onSubmit: async f => { await API.promises.review(id, verdict, f.note); TC.toast('Thanks - saved'); studentPromises(); }
    });
    on({ kept: review('kept'), broken: review('broken') });
  }

  async function tutorPromises() {
    const [r, inc, me] = await Promise.all([API.promises.mine(), API.requests.incoming(), API.auth.me()]);
    const running = inc.requests.filter(q => ['accepted', 'active'].includes(q.status));
    const st = (me.user.tutorProfile && me.user.tutorProfile.promiseStats) || {};
    const used = id => r.promises.filter(p => String(p.request?._id) === String(id)).length;

    set(head('Promises', 'Make 2-3 clear promises when a tuition starts. Students mark them kept or not kept at the end of the month.') +
      `<div class="stats"><div class="card stat"><span class="lbl">Your Promise Kept score</span><span class="val">${st.total ? st.rate + '%' : '-'}</span></div>
        <div class="card stat"><span class="lbl">Reviewed promises</span><span class="val">${st.total || 0}</span></div></div>` +
      (running.length ? `<form id="pf" class="card form-card" style="max-width:640px;padding:20px;display:grid;gap:10px;margin-bottom:16px"><h3>Make a promise</h3>
        <select class="select" name="request" required>${running.map(q => `<option value="${q._id}" ${used(q._id) >= 3 ? 'disabled' : ''}>${esc(q.student?.name || 'Student')} - ${esc(q.subject)} (${used(q._id)}/3 promises)</option>`).join('')}</select>
        <input class="input" name="text" required minlength="5" maxlength="200" placeholder='e.g. "Finish chapters 1 to 5 in 2 months" or "One mock test every week"'>
        <label>Review date (optional - default 30 days)<input class="input" type="date" name="dueDate" min="${nextDay(1)}"></label>
        <button class="btn btn-primary" type="submit">Add promise</button></form>` : empty('You need an accepted or running tuition before you can make a promise.')) +
      (r.promises.length ? table(['Student', 'Subject', 'Promise', 'Review', 'Status', ''], r.promises.map(p => [esc(p.student?.name || ''), esc(p.request?.subject || ''), esc(p.text),
        p.status === 'pending' ? dueText(p.dueDate) : (p.studentNote ? esc(p.studentNote) : when(p.reviewedAt)), badge(p.status),
        p.status === 'pending' ? btn('Delete', 'del', p._id, 'btn-danger-outline') : ''])) : ''));

    const f = $('#pf');
    if (f) f.onsubmit = async e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f)); if (!d.dueDate) delete d.dueDate;
      try { await API.promises.create(d); TC.toast('Promise added'); tutorPromises(); } catch (err) { fail(err); }
    };
    on({ del: id => confirmBox('Delete promise?', 'Only promises the student has not reviewed can be deleted.', async () => { await API.promises.remove(id); tutorPromises(); }) });
  }

  /* =====================================================================
     Feature 3 - Guardian Pass
     ===================================================================== */
  let freshLink = null;     // the secret link is shown only once, right after it was created
  const dt = d => d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

  async function studentGuardian() {
    const [mine, passes, notes] = await Promise.all([API.requests.mine(), API.guardian.passes(), API.guardian.notes()]);
    const usable = mine.requests.filter(q => q.tutor && ['accepted', 'active', 'completed'].includes(q.status));

    set(head('Guardian Pass', 'Give your parent a read-only link. They can follow your progress without creating an account.') +
      (freshLink ? `<div class="card" style="padding:16px;margin-bottom:16px;border-left:3px solid var(--primary)"><b>Your guardian link is ready</b>
        <p class="muted" style="margin:4px 0 8px">Copy it now and send it to your parent. For safety it is not shown again (you can always create a new one).</p>
        <div class="copybox"><input class="input" id="gl" readonly value="${esc(freshLink)}"><button class="btn btn-primary btn-sm" data-act="copy" data-id="x">Copy link</button></div></div>` : '') +
      (usable.length ? `<form id="gf" class="card form-card" style="max-width:640px;padding:20px;display:grid;gap:10px;margin-bottom:16px"><h3>Create a link</h3>
        <select class="select" name="request" required>${usable.map(q => `<option value="${q._id}">${esc(q.subject)} - ${esc(q.tutor.user?.name || 'Tutor')} (${esc(q.status)})</option>`).join('')}</select>
        <input class="input" name="guardianName" maxlength="60" placeholder="Guardian name (e.g. Father / Mother)">
        <button class="btn btn-primary" type="submit">Create guardian link</button></form>` : empty('A guardian link can be created once a tutor accepts your request.')) +
      '<h3 style="margin:18px 0 8px">My links</h3>' +
      (passes.passes.length ? table(['Guardian', 'Subject', 'Tutor', 'Created', 'Expires', 'Opened', 'Status', ''], passes.passes.map(p => [esc(p.guardianName), esc(p.request?.subject || ''), esc(p.request?.tutor?.user?.name || ''), when(p.createdAt), when(p.expiresAt),
        `${p.views}×${p.lastViewedAt ? '<br><small class="muted">' + dt(p.lastViewedAt) + '</small>' : ''}`, badge(p.state), p.state === 'active' ? btn('Revoke', 'revoke', p._id, 'btn-danger-outline') : ''])) : empty('No links yet.')) +
      '<h3 style="margin:18px 0 8px">Latest class notes from your tutors</h3>' +
      (notes.notes.length ? table(['Date', 'Subject', 'Taught', 'Homework', 'Weak areas'], notes.notes.slice(0, 15).map(n => [dt(n.date), esc(n.request?.subject || ''), esc(n.covered), esc(n.homework || '—'), esc(n.weakness || '—')])) : empty('Your tutor has not written a class note yet.')));

    const f = $('#gf');
    if (f) f.onsubmit = async e => {
      e.preventDefault();
      try {
        const r = await API.guardian.createPass(Object.fromEntries(new FormData(f)));
        freshLink = location.origin + r.path;
        studentGuardian();
      } catch (err) { fail(err); }
    };
    on({
      copy: async () => { const i = $('#gl'); i.select(); try { await navigator.clipboard.writeText(i.value); TC.toast('Link copied'); } catch (_) { document.execCommand('copy'); TC.toast('Link copied'); } },
      revoke: id => confirmBox('Revoke this link?', 'The link stops working immediately.', async () => { await API.guardian.revokePass(id); freshLink = null; TC.toast('Link revoked'); studentGuardian(); })
    });
  }

  async function tutorNotes() {
    const [inc, notes] = await Promise.all([API.requests.incoming(), API.guardian.notes()]);
    const running = inc.requests.filter(q => ['accepted', 'active'].includes(q.status));
    const now = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);

    set(head('Class Notes', 'Write a short 3-line note after each class. Parents see it through the student\'s Guardian Pass.') +
      (running.length ? `<form id="nf" class="card form-card note-grid" style="max-width:640px;padding:20px;margin-bottom:16px"><h3>New note</h3>
        <select class="select" name="request" required>${running.map(q => `<option value="${q._id}">${esc(q.student?.name || 'Student')} - ${esc(q.subject)}</option>`).join('')}</select>
        <label>Class date<input class="input" type="datetime-local" name="date" value="${now}" max="${now}"></label>
        <input class="input" name="covered" required maxlength="300" placeholder="1. What was taught today">
        <input class="input" name="homework" maxlength="300" placeholder="2. Homework given">
        <input class="input" name="weakness" maxlength="300" placeholder="3. Where the student is weak">
        <button class="btn btn-primary" type="submit">Save note</button></form>` : empty('You need an accepted or running tuition to write class notes.')) +
      (notes.notes.length ? table(['Date', 'Student', 'Subject', 'Taught', 'Homework', 'Weak areas', ''], notes.notes.map(n => [dt(n.date), esc(n.student?.name || ''), esc(n.request?.subject || ''), esc(n.covered), esc(n.homework || '—'), esc(n.weakness || '—'), btn('Delete', 'del', n._id, 'btn-danger-outline')])) : ''));

    const f = $('#nf');
    if (f) f.onsubmit = async e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(f)); d.date = d.date ? new Date(d.date).toISOString() : undefined;
      try { await API.guardian.addNote(d); TC.toast('Note saved - parents can see it'); tutorNotes(); } catch (err) { fail(err); }
    };
    on({ del: id => confirmBox('Delete note?', 'Parents will no longer see it.', async () => { await API.guardian.removeNote(id); tutorNotes(); }) });
  }

  /* =====================================================================
     Feature 4 - Session Escrow
     ===================================================================== */
  const localNow = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  const flow = '<div class="flow"><div><b>1. Pay for a class</b>The money is held safely by TutorConnect.</div><div><b>2. Class happens</b>Student and tutor both press "Class held".</div><div><b>3. Money is released</b>It goes to the tutor. No reply in 48 hours = automatic release.</div><div><b>Problem?</b>Report it and an admin decides.</div></div>';

  function escrowRows(list, role) {
    const now = new Date();
    return list.map(s => {
      const past = new Date(s.scheduledAt) <= now, mineKey = role === 'student' ? 'studentConfirmedAt' : 'tutorConfirmedAt', otherKey = role === 'student' ? 'tutorConfirmedAt' : 'studentConfirmedAt';
      const a = [];
      if (s.status === 'held') {
        if (past && !s[mineKey]) a.push(btn('Class held ✔', 'confirm', s._id, 'btn-success'));
        if (!s[mineKey] && (role === 'tutor' || !past) && !(role === 'student' && s.tutorConfirmedAt)) a.push(btn(role === 'tutor' ? 'Decline' : 'Cancel', 'cancel', s._id, 'btn-danger-outline'));
        a.push(btn('Report problem', 'dispute', s._id));
      }
      return [esc(s.code), esc(role === 'student' ? (s.tutor?.user?.name || '') : (s.student?.name || '')), esc(s.request?.subject || '') + (s.topic ? `<br><small class="muted">${esc(s.topic)}</small>` : ''),
        dt(s.scheduledAt), money(role === 'student' ? s.total : s.tutorEarning), badge(s.status),
        `<small>You: ${s[mineKey] ? '✔' : '—'}<br>${role === 'student' ? 'Tutor' : 'Student'}: ${s[otherKey] ? '✔' : '—'}</small>` +
          (s.status === 'held' && s.releaseAt ? `<br><small class="muted">auto-release ${dt(s.releaseAt)}</small>` : '') +
          (s.status === 'disputed' ? `<br><small class="muted">${esc(s.dispute?.by || '')}: ${esc(s.dispute?.reason || '')}</small>` : ''),
        a.join('')];
    });
  }

  function escrowActions(reload) {
    return {
      confirm: async id => { const r = await API.escrow.confirm(id); TC.toast(r.released ? 'Both confirmed - payment released to the tutor' : 'Confirmed. Waiting for the other side.'); reload(); },
      cancel: id => confirmBox('Cancel this class?', 'The full amount is refunded to the student.', async () => { await API.escrow.cancel(id); TC.toast('Class cancelled and refunded'); reload(); }),
      dispute: id => formModal({
        title: 'Report a problem', submit: 'Send to admin',
        body: '<p class="muted">The money stays frozen until an admin decides.</p><textarea class="textarea" name="reason" rows="3" minlength="5" maxlength="300" required placeholder="What went wrong?"></textarea>',
        onSubmit: async f => { await API.escrow.dispute(id, f.reason); TC.toast('Reported. An admin will review it.'); reload(); }
      })
    };
  }

  async function studentEscrow() {
    const [mine, r] = await Promise.all([API.requests.mine(), API.escrow.mine()]);
    const usable = mine.requests.filter(q => q.tutor && ['accepted', 'active'].includes(q.status));
    const S = r.summary;
    set(head('Class Escrow', 'Pay per class. Your money is held safely and reaches the tutor only after the class.') + flow +
      `<div class="stats"><div class="card stat"><span class="lbl">Held now</span><span class="val">${money(S.held)}</span></div><div class="card stat"><span class="lbl">Released to tutors</span><span class="val">${money(S.released)}</span></div><div class="card stat"><span class="lbl">Refunded</span><span class="val">${money(S.refunded)}</span></div></div>` +
      (usable.length ? `<form id="ef" class="card form-card" style="max-width:640px;padding:20px;display:grid;gap:10px;margin:16px 0"><h3>Book and pay for a class</h3>
        <select class="select" name="request" id="er" required>${usable.map(q => `<option value="${q._id}" data-tutor="${q.tutor._id}">${esc(q.tutor.user?.name || 'Tutor')} - ${esc(q.subject)}</option>`).join('')}</select>
        <div id="quote" class="muted" style="font-size:13px">Loading price…</div>
        <label>Class date and time<input class="input" type="datetime-local" name="scheduledAt" min="${localNow()}" value="${localNow()}" required></label>
        <input class="input" name="topic" maxlength="120" placeholder="Topic for this class (optional)">
        <select class="select" name="method" id="em"><option>bKash</option><option>Nagad</option><option>Rocket</option><option>Card</option></select>
        <input class="input" name="number" id="en" inputmode="numeric" placeholder="bKash / Nagad / Rocket number (01XXXXXXXXX)" required>
        <div id="card" style="display:none;gap:8px;grid-template-columns:1fr 1fr">
          <input class="input" name="cname" placeholder="Name on card" style="grid-column:1/3"><input class="input" name="expiry" placeholder="MM/YY"><input class="input" name="cvc" placeholder="CVC" inputmode="numeric"></div>
        <button class="btn btn-primary" type="submit">Pay and hold safely</button>
        <small class="muted">Demo gateway: nothing is charged and only a masked number is kept.</small></form>` : empty('You can book a paid class once a tutor accepts your request.', '<a class="btn btn-primary" href="tutors.html">Find a tutor</a>')) +
      '<h3 style="margin:18px 0 8px">My classes</h3>' +
      (r.sessions.length ? table(['Code', 'Tutor', 'Subject', 'Class time', 'Paid', 'Status', 'Confirmations', ''], escrowRows(r.sessions, 'student')) : empty('No paid classes yet.')));

    const f = $('#ef');
    if (f) {
      const loadQuote = async () => {
        const o = $('#er').selectedOptions[0]; if (!o) return;
        try {
          const q = (await API.escrow.quote(o.dataset.tutor)).quote;
          $('#quote').innerHTML = `Price of one class: <b>${money(q.fee)}</b> + platform fee ${money(q.commission)} = <b>${money(q.total)}</b> <small>(monthly fee ÷ ${q.sessionsPerMonth} classes)</small>`;
        } catch (e) { $('#quote').textContent = ''; }
      };
      $('#er').onchange = loadQuote; loadQuote();
      $('#em').onchange = () => { const card = $('#em').value === 'Card'; $('#card').style.display = card ? 'grid' : 'none'; $('#en').placeholder = card ? 'Card number' : `${$('#em').value} number (01XXXXXXXXX)`; };
      f.onsubmit = async e => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(f));
        try {
          await API.escrow.book({ request: d.request, topic: d.topic, method: d.method, scheduledAt: new Date(d.scheduledAt).toISOString(), account: { number: d.number, name: d.cname, expiry: d.expiry, cvc: d.cvc } });
          TC.toast('Payment is held safely until the class is done'); studentEscrow();
        } catch (err) { fail(err); }
      };
    }
    on(escrowActions(studentEscrow));
  }

  async function tutorEscrow() {
    const r = await API.escrow.mine(), S = r.summary;
    set(head('Class Escrow', 'Students pay before the class. The money is released to you after the class is confirmed.') + flow +
      `<div class="stats"><div class="card stat"><span class="lbl">Waiting for release</span><span class="val">${money(S.held)}</span></div><div class="card stat"><span class="lbl">Released to you</span><span class="val">${money(S.released)}</span></div><div class="card stat"><span class="lbl">In dispute</span><span class="val">${money(S.disputed)}</span></div></div>` +
      '<h3 style="margin:18px 0 8px">Paid classes</h3>' +
      (r.sessions.length ? table(['Code', 'Student', 'Subject', 'Class time', 'You get', 'Status', 'Confirmations', ''], escrowRows(r.sessions, 'tutor')) : empty('No paid classes yet. Students can book and pay for a class from their dashboard.')));
    on(escrowActions(tutorEscrow));
  }

  async function adminEscrow() {
    const s = new URLSearchParams(location.search).get('status') || 'disputed';
    const r = await API.admin.escrow(s === 'all' ? '' : s), S = r.summary;
    set(head('Session Escrow', 'Class payments held by the platform. Disputed ones need your decision.') +
      `<div class="stats"><div class="card stat"><span class="lbl">Held now</span><span class="val">${money(S.held)}</span></div><div class="card stat"><span class="lbl">Open disputes</span><span class="val">${S.disputedCount}</span></div><div class="card stat"><span class="lbl">Released (all time)</span><span class="val">${money(S.released)}</span></div><div class="card stat"><span class="lbl">Commission earned</span><span class="val">${money(S.platformRevenue)}</span></div></div>` +
      `<div style="margin:12px 0">${['disputed', 'held', 'released', 'refunded', 'all'].map(x => `<a class="btn ${x === s ? 'btn-primary' : 'btn-outline'} btn-sm" href="view.html?v=escrow&status=${x}">${x[0].toUpperCase() + x.slice(1)}</a>`).join(' ')}</div>` +
      (r.sessions.length ? table(['Code', 'Student', 'Tutor', 'Class time', 'Paid', 'Commission', 'Status', 'Details / action'], r.sessions.map(x => [esc(x.code), esc(x.student?.name || ''), esc(x.tutor?.user?.name || ''), dt(x.scheduledAt), money(x.total), money(x.commission), badge(x.status),
        x.status === 'disputed'
          ? `<small><b>${esc(x.dispute?.by || '')}</b>: ${esc(x.dispute?.reason || '')}</small><br>${btn('Release to tutor', 'rel', x._id, 'btn-success')}${btn('Refund student', 'ref', x._id, 'btn-danger-outline')}`
          : (x.dispute?.resolution ? `<small>Admin: ${esc(x.dispute.resolution)}${x.dispute.adminNote ? ' - ' + esc(x.dispute.adminNote) : ''}</small>` : (x.releasedBy ? `<small class="muted">released: ${esc(x.releasedBy)}</small>` : '—'))])) : empty('Nothing here. 🎉')));
    const decide = decision => id => formModal({
      title: decision === 'release' ? 'Release money to the tutor' : 'Refund the student', submit: 'Confirm',
      body: '<textarea class="textarea" name="note" rows="3" maxlength="300" placeholder="Note for both sides (optional)"></textarea>',
      onSubmit: async f => { await API.admin.resolveEscrow(id, decision, f.note); TC.toast(decision === 'release' ? 'Released to the tutor' : 'Refunded to the student'); adminEscrow(); }
    });
    on({ rel: decide('release'), ref: decide('refund') });
  }

  /* ================= my reports (student + tutor) ================= */
  async function myReports() {
    const r = await API.reports.mine();
    set(head('My Reports', 'Reports you sent to the admin team') + (r.reports.length ? table(['Code', 'Against', 'Reason', 'Details', 'Status', 'Admin note', 'Date'],
      r.reports.map(x => [esc(x.code || ''), esc(x.against?.name || 'Removed user'), esc(x.reason), esc(x.details || ''), badge(x.status), esc(x.adminNote || '—'), when(x.createdAt)]))
      : empty('You have not reported anyone. You can report a user from My Requests / My Students or from a tutor profile.')));
  }

  /* ================= router ================= */
  const MAP = {
    student: { requests, favorites, classes, progress: studentProgress, promises: studentPromises, guardian: studentGuardian, escrow: studentEscrow, certificates: studentCertificates, myreports: myReports, profile: studentProfile, settings },
    tutor: { profile: tutorProfile, students, progress: tutorProgress, promises: tutorPromises, notes: tutorNotes, escrow: tutorEscrow, earnings, reviews: tutorReviews, myreports: myReports, settings },
    admin: { users: adminUsers, certificates: adminCertificates, escrow: adminEscrow, requests: adminRequests, reviews: adminReviews, reports: adminReports, finance, settings }
  };

  (async function boot() {
    set('<p class="muted">Loading…</p>');
    if (!(await API.ping())) return set(empty('Backend is not running — start it with npm run dev (these pages need the database).'));
    if (!API.token.get()) { TC.toast('Please log in first'); return setTimeout(() => (location.href = 'login.html'), 900); }
    const fn = view === 'notifications' ? notifications : (MAP[TC.role()] || {})[view];
    if (!fn) return set(empty('This page is not available for your account type.'));
    try { await fn(); } catch (e) {
      if (/token|not authorized|login/i.test(e.message)) { TC.toast('Session expired — please log in again'); return setTimeout(() => (location.href = 'login.html'), 900); }
      set(empty(e.message));
    }
  })();
})();