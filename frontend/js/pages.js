/* =========================================================
   Page logic – one function per screen (body[data-page])
   ========================================================= */
(function () {
  'use strict';
  const TC = window.TC;
  const { $, $$, esc, icon, bdt } = TC;
  const qs = new URLSearchParams(location.search);
  const P = {};

  const fillSelect = (sel, list, placeholder, value) => {
    sel.innerHTML = (placeholder ? `<option value="">${placeholder}</option>` : '') + list.map(x => `<option${x === value ? ' selected' : ''}>${x}</option>`).join('');
  };
  const firstName = n => (n || '').trim().split(/\s+/)[0];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const nowTime = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  /* ---------------- Landing ---------------- */
  P.home = function () {
    $('#popular').innerHTML = TC.tutors.slice(0, 4).map(TC.cardV).join('');
    fillSelect($('#hsSubject'), TC.subjects, 'Select subject');
    fillSelect($('#hsLocation'), TC.locations, 'Select location');
    $('#heroSearch').addEventListener('submit', e => {
      e.preventDefault();
      const p = new URLSearchParams();
      if ($('#hsSubject').value) p.set('subject', $('#hsSubject').value);
      if ($('#hsLocation').value) p.set('location', $('#hsLocation').value);
      location.href = 'tutors.html' + (p.toString() ? '?' + p : '');
    });
    TC.hydrate();
  };

  /* ---------------- Auth ---------------- */
  function segControl(onChange) {
    $$('.seg button').forEach(b => b.addEventListener('click', () => {
      $$('.seg button').forEach(x => { x.classList.remove('active'); x.setAttribute('aria-pressed', 'false'); });
      b.classList.add('active'); b.setAttribute('aria-pressed', 'true');
      if (onChange) onChange(b.dataset.role);
    }));
  }
  const activeRole = () => ($('.seg button.active') || {}).dataset.role || 'student';
  const setErr = (input, msg) => {
    const f = input.closest('.field'); f.classList.toggle('invalid', !!msg);
    const e = $('.err', f); if (e && msg) e.textContent = msg;
    return !msg;
  };
  function pwToggle() {
    const btn = $('.toggle-pw'); if (!btn) return;
    btn.addEventListener('click', () => {
      const i = $('#password'), show = i.type === 'password';
      i.type = show ? 'text' : 'password';
      btn.innerHTML = icon(show ? 'eyeoff' : 'eye');
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
  }
  const goHome = (role) => location.href = role === 'admin' ? 'admin-dashboard.html' : role === 'tutor' ? 'tutor-dashboard.html' : 'student-dashboard.html';

  P.login = function () {
    segControl();
    pwToggle();
    $('#loginForm').addEventListener('submit', async e => {
      e.preventDefault();
      const id = $('#identity'), pw = $('#password');
      const ok1 = setErr(id, id.value.trim() ? '' : 'Enter your email or phone number');
      const ok2 = setErr(pw, pw.value ? '' : 'Enter your password');
      if (!ok1 || !ok2) return;

      // real login through the API
      if (await API.ping()) {
        const btn = $('#loginForm button[type="submit"]');
        btn.disabled = true; btn.textContent = 'Logging in...';
        try {
          const r = await API.auth.login({ email: id.value.trim(), password: pw.value });
          TC.setUser({ role: r.user.role, name: r.user.name, id: r.user.id, email: r.user.email, g: r.user.gender === 'f' ? 'f' : 'm' });
          return goHome(r.user.role);
        } catch (err) {
          setErr(pw, err.message);
          btn.disabled = false; btn.textContent = 'Login';
          return;
        }
      }

      // demo fallback (backend off)
      const isAdmin = /^admin/i.test(id.value.trim());
      const role = isAdmin ? 'admin' : activeRole();
      const nameGuess = id.value.includes('@') ? cap(id.value.split('@')[0].replace(/[._-]+/g, ' ')) : '';
      const old = TC.getUser();
      TC.setUser({ role, name: (old && old.role === role && old.name) || nameGuess || (role === 'tutor' ? 'Nusrat Jahan' : 'Tanvir') });
      goHome(role);
    });
  };

  P.register = function () {
    segControl();
    pwToggle();
    if (qs.get('role') === 'tutor') $('.seg button[data-role="tutor"]').click();
    $('#registerForm').addEventListener('submit', async e => {
      e.preventDefault();
      const n = $('#fullName'), m = $('#email'), pw = $('#password');
      const ok = [
        setErr(n, n.value.trim().length >= 2 ? '' : 'Enter your full name'),
        setErr(m, /^\S+@\S+\.\S+$/.test(m.value.trim()) ? '' : 'Enter a valid email address'),
        setErr(pw, pw.value.length >= 6 && /\d/.test(pw.value) ? '' : 'Use at least 6 characters, including a number')
      ].every(Boolean);
      if (!ok) return;
      const role = activeRole();

      if (await API.ping()) {
        const btn = $('#registerForm button[type="submit"]');
        btn.disabled = true; btn.textContent = 'Creating account...';
        try {
          const r = await API.auth.register({ name: n.value.trim(), email: m.value.trim(), password: pw.value, role });
          TC.setUser({ role: r.user.role, name: r.user.name, id: r.user.id, email: r.user.email, g: r.user.gender === 'f' ? 'f' : 'm' });
          return goHome(r.user.role);
        } catch (err) {
          // show the server's message under the field it is actually about
          setErr(/password/i.test(err.message) ? pw : /name/i.test(err.message) ? n : m, err.message);
          btn.disabled = false; btn.textContent = 'Create Account';
          return;
        }
      }

      TC.setUser({ role, name: n.value.trim() });
      goHome(role);
    });
  };

  /* ---------------- Student dashboard ---------------- */
  P.studentDashboard = async function () {
    const u = TC.getUser();
    if (u && u.role === 'student' && u.name) $('[data-username]').textContent = firstName(u.name);
    if (!(await API.ping()) || !API.token.get()) return;
    try {
      const { dashboard: d } = await API.dashboard.student();
      const vals = $$('.stats .stat .val');
      if (vals.length >= 4) {
        vals[0].textContent = d.activeTuitions;
        vals[1].textContent = d.pendingRequests;
        vals[2].textContent = (d.favoriteTutors || []).length;
        vals[3].textContent = (d.upcomingClasses || []).length;
      }
      const panel = $('#upH') && $('#upH').closest('.panel');
      if (panel) {
        $$('.class-item', panel).forEach(el => el.remove());
        if (!(d.upcomingClasses || []).length) panel.insertAdjacentHTML('beforeend', '<p class="muted" style="padding:18px 4px">No upcoming classes yet. <a class="link" href="tutors.html">Find a tutor</a> and send a request.</p>');
        panel.insertAdjacentHTML('beforeend', (d.upcomingClasses || []).map(c => `
          <div class="class-item">${TC.avatar(c.tutor || 'Tutor', 44)}
            <div class="info"><b>${esc(c.subject)}</b>
              <p>${(c.days || []).join(', ') || 'Schedule TBD'}${c.time && c.time.from ? ` • ${c.time.from} - ${c.time.to}` : ''}</p>
              <p>With ${esc(c.tutor || 'Tutor')}</p></div>
            <a class="btn btn-outline btn-sm" href="chat.html">Message</a></div>`).join(''));
        TC.hydrate(panel);
      }
    } catch (err) { console.warn(err.message); }
  };

  /* ---------------- Tutor list ---------------- */
  P.tutors = function () {
    const grades = []; for (let g = 5; g <= 12; g++) grades.push('Class ' + g);
    fillSelect($('#fSubject'), TC.subjects, 'All subjects', qs.get('subject'));
    fillSelect($('#fLocation'), TC.locations, 'All locations', qs.get('location'));
    $('#fGrade').innerHTML = '<option value="">Select class</option>' + grades.map(g => `<option value="${g.slice(6)}">${g}</option>`).join('');

    const CATS = ['Bangla Version', 'English Version', 'English Medium (Cambridge Curriculum)', 'English Medium (Edexcel Curriculum)', 'Madrasa Curriculum', 'Religious Studies', 'Arts', 'IELTS Preparation', 'Professional Growth & skill Development'];
    fillSelect($('#fCategory'), CATS, 'All categories', qs.get('category'));
    if (qs.get('badge')) $('#fBadge').value = qs.get('badge');
    let LIMIT = 24;
    const more = $('#moreBtn'); more.onclick = () => { LIMIT += 24; apply(); };
    const list = $('#results'), count = $('#count');
    const read = () => ({
      category: $('#fCategory').value, badge: $('#fBadge').value,
      subject: $('#fSubject').value, location: $('#fLocation').value, grade: +$('#fGrade').value || 0,
      budget: +$('#fBudget').value || 0, online: $('#fOnline').checked, offline: $('#fOffline').checked,
      gender: $('#fGender').value, exp: +$('#fExp').value || 0, sort: $('#fSort').value
    });
    async function apply() {
      const s = read();
      syncChips(s);

      // backend চালু থাকলে server-ই filter করে আর আসল % Match হিসাব করে
      if (await API.ping()) {
        try {
          const mode = (s.online && !s.offline) ? 'Online' : ((s.offline && !s.online) ? 'Offline' : '');
          const res = await API.tutors.list({
            subject: s.subject, location: s.location, grade: s.grade, budget: s.budget,
            gender: s.gender, exp: s.exp, sort: s.sort, mode, category: s.category, badge: s.badge, limit: LIMIT
          });
          const found = res.tutors || [];
          count.textContent = `Found ${res.count} tutor${res.count === 1 ? '' : 's'}`;
          list.innerHTML = found.length ? found.map(TC.cardH).join('') :
            `<div class="card empty"><h3>No tutors match these filters</h3><p>Try a higher budget or clear a filter to see more tutors.</p><button class="btn btn-outline btn-sm" style="margin-top:14px" data-clear>Clear filters</button></div>`;
          more.hidden = found.length >= res.count;
          TC.hydrate(list);
          return;
        } catch (err) { console.warn(err.message); }
      }

      let r = TC.tutors.filter(t =>
        (!s.subject || t.subject === s.subject || t.more.some(m => m[0] === s.subject)) &&
        (!s.location || t.location === s.location) &&
        (!s.grade || (t.grades[0] <= s.grade && t.grades[1] >= s.grade)) &&
        (!s.budget || t.fee <= s.budget) &&
        ((!s.online && !s.offline) || (s.online && t.modes.includes('Online')) || (s.offline && t.modes.includes('Offline'))) &&
        (!s.gender || (s.gender === 'Female') === (t.g === 'f')) &&
        (!s.exp || t.exp >= s.exp));
      const by = { match: (a, b) => b.match - a.match, rating: (a, b) => b.rating - a.rating, low: (a, b) => a.fee - b.fee, high: (a, b) => b.fee - a.fee };
      r.sort(by[s.sort] || by.match);
      count.textContent = `Found ${r.length} tutor${r.length === 1 ? '' : 's'}`;
      list.innerHTML = r.length ? r.map(TC.cardH).join('') :
        `<div class="card empty"><h3>No tutors match these filters</h3><p>Try a higher budget or clear a filter to see more tutors.</p><button class="btn btn-outline btn-sm" style="margin-top:14px" data-clear>Clear filters</button></div>`;
      TC.hydrate(list);
    }
    $$('#filterForm select, #filterForm input, #fSubject, #fLocation, #fSort').forEach(el => el.addEventListener('change', () => { LIMIT = 24; apply(); }));
    $('#filterForm').addEventListener('submit', e => e.preventDefault());

    /* quick groups: Male/Female x Online/Offline (sets the same filters as the sidebar) */
    function syncChips(s) {
      $$('#groupChips button').forEach(b => {
        const mode = s.online && !s.offline ? 'online' : (s.offline && !s.online ? 'offline' : '');
        b.classList.toggle('on', (b.dataset.g || '') === (s.gender || '') && b.dataset.m === mode);
      });
    }
    $('#groupChips').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $('#fGender').value = b.dataset.g;
      $('#fOnline').checked = b.dataset.m === 'online';
      $('#fOffline').checked = b.dataset.m === 'offline';
      LIMIT = 24; apply();
    });
    $('#filterBtn').addEventListener('click', () => {
      apply();
      if (window.matchMedia('(max-width: 900px)').matches) $('#filters').classList.toggle('show');
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('[data-clear]')) return;
      $('#filterForm').reset(); $('#fSubject').value = ''; $('#fLocation').value = ''; apply();
    });
    apply();
  };

  /* ---------------- Tutor profile ---------------- */
  P.profile = async function () {
    let t = TC.tutorById(qs.get('id')) || TC.tutors[0];
    let reviews = TC.reviewsSample.map(r => ({ name: r.name, g: r.g, rating: r.rating, text: r.text, when: r.when }));
    let ratings = null;

    if (await API.ping()) {
      try {
        const r = await API.tutors.get(qs.get('id') || t.id);
        t = Object.assign({}, t, r.tutor);
        ratings = r.ratings;
        if (r.reviews && r.reviews.length) {
          reviews = r.reviews.map(x => ({
            name: x.name, g: x.g, rating: x.rating, text: x.text,
            when: new Date(x.when).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
          }));
        } else { reviews = []; }
      } catch (err) { console.warn(err.message); }
    }

    document.title = `${t.name} – TutorConnect`;
    const all = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    const hour = h => { const [H, M] = String(h).split(':').map(Number); const ap = H >= 12 ? 'PM' : 'AM'; const h12 = H % 12 || 12; return M ? `${h12}:${String(M).padStart(2, '0')} ${ap}` : `${h12} ${ap}`; };
    const slots = {};
    if (t.availability && t.availability.length) {
      t.availability.forEach(a => { slots[a.day] = `${hour(a.from)}-${hour(a.to)}`; });
    } else {
      const seed = String(t.id).split('').reduce((a, c) => a + c.charCodeAt(0), 0);
      [['Mon', 'Wed', 'Fri'], ['Sat', 'Sun', 'Tue'], ['Sun', 'Tue', 'Thu']][seed % 3].forEach(d => { slots[d] = '7-9 PM'; });
    }
    const verified = t.verified !== false;
    const stars = icon('star', 'fill star ic-sm');
    $('#profile').innerHTML = `
      <div class="profile-grid">
        <section class="card profile-card">
          <div class="profile-head">
            ${TC.avatar(t.name, 112, t.g)}
            <div style="flex:1;min-width:0">
              <h1>${esc(t.name)} ${verified ? `<span class="badge badge-verified">${icon('shieldcheck', 'ic-sm')}Verified Tutor</span>` : '<span class="badge">Verification pending</span>'}</h1>
              <p class="rate" style="margin-top:4px">${stars}${t.rating.toFixed(1)} <small>(${t.reviews} reviews)</small></p>
              <ul class="meta-list">
                <li>${icon('book')}${esc(t.subject)}</li>
                <li>${icon('graduation')}${esc(t.edu)}</li>
                <li>${icon('clock')}${t.exp} year${t.exp > 1 ? 's' : ''} experience</li>
                <li>${icon('pin')}${esc(t.location)}, Dhaka • ${esc(t.modes.join(' + '))}</li>
                <li>${icon('wallet')}<span><b style="color:var(--ink)">${bdt(t.fee)}</b>/month</span></li>
              </ul>
              <div class="profile-actions">
                <a class="btn btn-primary" href="request-tutor.html?tutor=${t.id}">Request Tutor</a>
                <a class="btn btn-outline" href="chat.html?tutor=${t.id}">Message</a>
              </div>
            </div>
          </div>
          <div class="tabs" role="tablist">
            <button class="tab active" role="tab" data-tab="about">About</button>
            <button class="tab" role="tab" data-tab="subjects">Subjects</button>
            <button class="tab" role="tab" data-tab="availability">Availability</button>
            <button class="tab" role="tab" data-tab="reviews">Reviews</button>
          </div>
          <div class="tab-panel active" id="tab-about">
            <h3>About Me</h3>
            <p>Passionate about teaching and helping students achieve their academic goals. I have ${t.exp} year${t.exp > 1 ? 's' : ''} of teaching experience and specialize in ${esc(t.subject)}. My classes focus on clear concepts, regular practice and weekly progress checks.</p>
          </div>
          <div class="tab-panel" id="tab-subjects">
            <h3>Subjects I teach</h3>
            <div class="subj-item">${icon('book')}<div><b>${esc(t.subject)}</b><small>Class ${t.grades[0]}-${t.grades[1]}</small></div></div>
            ${t.more.map(m => `<div class="subj-item">${icon('book')}<div><b>${esc(m[0])}</b><small>${esc(m[1])}</small></div></div>`).join('')}
          </div>
          <div class="tab-panel" id="tab-availability">
            <h3>Weekly availability</h3>
            <p class="muted" style="font-size:13px">Time slots are matched against your preferred time when you send a request.</p>
            <div class="avail">${all.map(d => slots[d] ? `<div class="on">${d}<small>${slots[d]}</small></div>` : `<div>${d}<small>—</small></div>`).join('')}</div>
          </div>
          <div class="tab-panel" id="tab-reviews">
            <h3>Ratings</h3>
            <div class="bars">
              ${(ratings
                ? [['Teaching', ratings.teaching], ['Communication', ratings.communication], ['Punctuality', ratings.punctuality], ['Overall', ratings.overall || t.rating]]
                : [['Teaching', t.rating], ['Communication', Math.max(4, t.rating - 0.1)], ['Punctuality', Math.min(5, t.rating + 0.05)], ['Overall', t.rating]]
              ).map(([l, v]) =>
                `<div class="bar-row"><span>${l}</span><div class="bar"><span style="width:${(Number(v) / 5 * 100).toFixed(0)}%"></span></div><b>${Number(v).toFixed(1)}</b></div>`).join('')}
            </div>
            ${reviews.length
              ? reviews.map(r => `<div class="review">${TC.avatar(r.name, 38, r.g)}<div style="flex:1"><div class="head">${esc(r.name)}<span class="rate">${stars}${Number(r.rating).toFixed(1)}</span></div><p>${esc(r.text)}</p><p style="font-size:11px">${r.when}</p></div></div>`).join('')
              : `<p class="muted" style="font-size:13px">No reviews yet.</p>`}
          </div>
        </section>
        <aside>
          <section class="card panel">
            <div class="panel-head"><h3>Trust Profile</h3></div>
            <ul class="trust-list">
              <li>${icon('shieldcheck')}Identity Verified</li>
              <li>${icon('shieldcheck')}Qualification Verified</li>
              <li>${icon('shieldcheck')}Certificate Verified</li>
              <li>${icon('checkcircle')}Completed Tuition<span class="v">${t.completed}</span></li>
              <li>${icon('zap')}Response Rate<span class="v">${t.response}%</span></li>
            </ul>
          </section>
          <section class="card panel" style="margin-top:16px">
            <div class="panel-head"><h3>Subjects</h3></div>
            <div class="subj-item" style="margin-top:0">${icon('book')}<div><b>${esc(t.subject)}</b><small>Class ${t.grades[0]}-${t.grades[1]}</small></div></div>
            ${t.more.map(m => `<div class="subj-item">${icon('book')}<div><b>${esc(m[0])}</b><small>${esc(m[1])}</small></div></div>`).join('')}
          </section>
        </aside>
      </div>`;
    TC.hydrate($('#profile'));
    $('#profile').addEventListener('click', e => {
      const tab = e.target.closest('[data-tab]'); if (!tab) return;
      $$('.tab', $('#profile')).forEach(x => x.classList.toggle('active', x === tab));
      $$('.tab-panel', $('#profile')).forEach(p => p.classList.toggle('active', p.id === 'tab-' + tab.dataset.tab));
    });
  };

  /* ---------------- Request a tutor ---------------- */
  P.request = async function () {
    fillSelect($('#rSubject'), TC.subjects, 'Select subject');
    fillSelect($('#rLocation'), TC.locations, 'Select location');
    const t = await TC.ensureTutor(qs.get('tutor'));
    if (t) {
      $('#rSubject').value = t.subject; $('#rLocation').value = t.location;
      if (!$('#rSubject').value) { const o = document.createElement('option'); o.textContent = t.subject; $('#rSubject').appendChild(o); $('#rSubject').value = t.subject; }
      if (!$('#rLocation').value) { const o = document.createElement('option'); o.textContent = t.location; $('#rLocation').appendChild(o); $('#rLocation').value = t.location; }
      const opts = [3000, 5000, 7000, 10000], best = opts.find(o => o >= t.fee) || 10000;
      $('#rBudget').value = String(best);
      const strip = $('#tutorStrip'); strip.hidden = false;
      strip.innerHTML = `${TC.avatar(t.name, 40, t.g)}<div><b>Requesting ${esc(t.name)}</b><small>${esc(t.subject)} • ${bdt(t.fee)}/month</small></div>`;
      TC.hydrate(strip);
    }
    $('#requestForm').addEventListener('submit', async e => {
      e.preventDefault();
      const ok = ['#rSubject', '#rGrade', '#rLocation'].map(id => setErr($(id), $(id).value ? '' : 'Please choose an option')).every(Boolean);
      if (!ok) return;

      if (await API.ping()) {
        if (!API.token.get()) { TC.toast('Please login first'); return setTimeout(() => location.href = 'login.html', 900); }
        const TIMES = {
          'Morning (8 - 11 AM)':   { from: '08:00', to: '11:00' },
          'Afternoon (2 - 5 PM)':  { from: '14:00', to: '17:00' },
          'Evening (7 - 9 PM)':    { from: '19:00', to: '21:00' }
        };
        const MODES = { 'Offline (home visit)': 'Offline', 'Online': 'Online', 'Either is fine': 'Any' };
        const btn = $('#requestForm button[type="submit"]');
        btn.disabled = true;
        try {
          await API.requests.create({
            tutor: t ? t.id : undefined,
            subject: $('#rSubject').value,
            grade: +String($('#rGrade').value).replace(/\D/g, ''),
            location: $('#rLocation').value,
            budget: +$('#rBudget').value,
            mode: MODES[$('#rMode').value] || 'Any',
            days: ['Sun', 'Tue', 'Thu'],
            preferredTime: TIMES[$('#rTime').value] || { from: '19:00', to: '21:00' },
            note: $('#rMsg').value.trim()
          });
        } catch (err) {
          btn.disabled = false;
          return TC.toast(err.message);
        }
      }

      TC.modal({
        icon: 'check', title: 'Request sent',
        text: t ? `${t.name} will review your request and get back to you soon.` : 'Matching tutors will review your request and get back to you soon.',
        actions: [
          { label: 'Continue to payment', href: 'payment.html' + (t ? '?tutor=' + t.id : '') },
          { label: 'Back to dashboard', href: 'student-dashboard.html', cls: 'btn-outline' }
        ]
      });
    });
  };

  /* ---------------- Chat ---------------- */
  /* ---------------- Chat ---------------- */
  P.chat = async function () {
    const online = (await API.ping()) && !!API.token.get();
    if (!online) return demoChat();

    const chat = $('#chat'), listEl = $('#contacts'), msgs = $('#messages');
    let convos = [], current = null, timer = null, socket = null, typingTimer = null;
    const time = d => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

    async function loadConvos() {
      const r = await API.chat.conversations();
      convos = r.conversations || [];
    }

    function drawList(filter) {
      const f = (filter || '').toLowerCase();
      const rows = convos.filter(c => (c.with.name || '').toLowerCase().includes(f));
      if (!rows.length) { listEl.innerHTML = `<p class="muted" style="padding:16px;font-size:13px">No conversations yet. Open a tutor profile and press Message.</p>`; return; }
      listEl.innerHTML = rows.map(c => `
        <button class="contact${current && c.id === current.id ? ' active' : ''}" data-id="${c.id}">
          ${TC.avatar(c.with.name, 44, c.with.g)}
          <span><b>${esc(c.with.name)}</b><small><i class="status-dot on"></i>${esc((c.lastMessage && c.lastMessage.text) || c.with.role || '')}</small></span>
          ${c.unread ? `<span class="badge badge-green">${c.unread}</span>` : ''}
        </button>`).join('');
      TC.hydrate(listEl);
    }

    const bubble = (m, who) => `<div class="msg-row ${m.who}">${m.who === 'them' ? TC.avatar(who.name, 30, who.g) : ''}<div><div class="bubble">${esc(m.text)}</div><time>${time(m.at)}</time></div></div>`;

    async function drawConvo(keepScroll) {
      if (!current) {
        $('#chatName').textContent = 'Select a conversation';
        msgs.innerHTML = '';
        return;
      }
      const r = await API.chat.messages(current.id);
      $('#chatName').textContent = current.with.name;
      $('#chatStatus').innerHTML = `<i class="status-dot on"></i>${esc(current.with.role || 'Tutor')}`;
      const av = $('#chatAvatar');
      if (av) { av.innerHTML = ''; av.dataset.avatar = current.with.name; av.dataset.g = current.with.g; }
      msgs.innerHTML = (r.messages || []).map(m => bubble(m, current.with)).join('');
      TC.hydrate($('.chat-head')); TC.hydrate(msgs);
      if (!keepScroll) msgs.scrollTop = msgs.scrollHeight;
    }

    // ?tutor=<id> এলে ওই tutor-এর সাথে conversation খুলে দেয়
    async function openFromQuery() {
      const tid = qs.get('tutor');
      if (!tid) return;
      const t = await TC.ensureTutor(tid);
      if (!t || !t.userId) return;
      const r = await API.chat.start(t.userId);
      await loadConvos();
      current = convos.find(c => String(c.id) === String(r.conversation._id)) ||
                { id: r.conversation._id, with: { name: t.name, g: t.g, role: 'Tutor' } };
      chat.classList.add('open');
    }

    listEl.addEventListener('click', async e => {
      const b = e.target.closest('.contact'); if (!b) return;
      current = convos.find(c => String(c.id) === b.dataset.id);
      drawList($('#chatSearch').value);
      await drawConvo();
      chat.classList.add('open');
    });
    $('#chatSearch').addEventListener('input', e => drawList(e.target.value));
    $('.chat-back').addEventListener('click', () => chat.classList.remove('open'));

    /* ---- real-time: Socket.IO (falls back to the 5 s polling below if the socket is not available) ---- */
    function connectSocket() {
      if (typeof io !== 'function') return;                       // socket.io client script not loaded
      socket = io({ auth: { token: API.token.get() } });          // server checks the JWT in io.use(...)

      // a new message arrived for me -> refresh the list (unread badge) and the open chat
      socket.on('message:new', async (m) => {
        try {
          await loadConvos(); drawList($('#chatSearch').value);
          if (current && String(current.id) === String(m.conversation)) await drawConvo();
        } catch (e) { /* ignore, polling will catch up */ }
      });

      // the other person is typing -> show it under their name for 2 seconds
      socket.on('typing', ({ from }) => {
        if (!current || String(current.with.id) !== String(from)) return;
        $('#chatStatus').innerHTML = '<i class="status-dot on"></i>typing…';
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => { $('#chatStatus').innerHTML = `<i class="status-dot on"></i>${esc(current.with.role || 'Tutor')}`; }, 2000);
      });
    }
    // tell the other person that I am typing (at most once per second)
    let lastTyping = 0;
    $('#msgInput').addEventListener('input', () => {
      if (!socket || !current || !current.with.id || Date.now() - lastTyping < 1000) return;
      lastTyping = Date.now();
      socket.emit('typing', { to: current.with.id });
    });

    $('#composer').addEventListener('submit', async e => {
      e.preventDefault();
      const inp = $('#msgInput'), text = inp.value.trim();
      if (!text || !current) return;
      inp.value = '';
      try {
        await API.chat.send(current.id, text);
        await drawConvo();
        await loadConvos(); drawList($('#chatSearch').value);
      } catch (err) { TC.toast(err.message); }
    });

    try {
      await loadConvos();
      await openFromQuery();
      if (!current && convos.length) current = convos[0];
      drawList();
      await drawConvo();
      connectSocket();
      // backup polling: every 5 s without a socket, every 30 s when the socket is connected
      timer = setInterval(async () => {
        try { await loadConvos(); drawList($('#chatSearch').value); if (current) await drawConvo(true); } catch (e) { clearInterval(timer); }
      }, socket ? 30000 : 5000);
    } catch (err) {
      console.warn(err.message);
      demoChat();
    }
  };

  function demoChat() {
    const ids = TC.tutors.slice(0, 4).map(t => String(t.id));
    const convo = {};
    convo[ids[0]] = [['me', "Hi! I'm interested in your tuition classes. Can you tell me about your availability?", '10:30 AM'], ['them', "Sure! I'm available on Mon, Wed, Fri from 7 PM to 9 PM. 😊", '10:32 AM']];
    if (ids[1]) convo[ids[1]] = [['me', 'Hello sir, do you take Physics for Class 10?', 'Yesterday'], ['them', 'Yes, I do. Online classes are available too.', 'Yesterday']];
    if (ids[2]) convo[ids[2]] = [['them', 'Thanks for your request! Would you like a trial class this week?', 'Mon']];
    if (ids[3]) convo[ids[3]] = [['me', 'Is the ICT batch still open?', 'Sun'], ['them', 'Yes, two seats left. Shall I send the schedule?', 'Sun']];
    const replies = ['Thanks for your message! I will get back to you shortly.', 'Sure, that works for me. 👍', 'Would you like to book a trial class this week?', 'Great, I will share the schedule with you soon.'];
    const asked = TC.tutorById(qs.get('tutor'));
    let current = asked ? String(asked.id) : ids[0], ri = 0;
    if (!ids.includes(current)) { ids.push(current); convo[current] = [['them', `Hello! Thanks for reaching out. How can I help you with ${TC.tutorById(current).subject}?`, nowTime()]]; }

    const chat = $('#chat'), list = $('#contacts'), msgs = $('#messages');
    const online = id => String(id) !== String(ids[2]);
    function drawList(filter) {
      const f = (filter || '').toLowerCase();
      list.innerHTML = ids.map(TC.tutorById).filter(t => t.name.toLowerCase().includes(f)).map(t => `
        <button class="contact${t.id === current ? ' active' : ''}" data-id="${t.id}">
          ${TC.avatar(t.name, 44, t.g)}
          <span><b>${esc(t.name)}</b><small><i class="status-dot ${online(t.id) ? 'on' : ''}"></i>${online(t.id) ? 'Online' : 'Offline'} • ${esc(t.subject)}</small></span>
        </button>`).join('');
      TC.hydrate(list);
    }
    const bubble = (who, text, time, t) => `<div class="msg-row ${who}">${who === 'them' ? TC.avatar(t.name, 30, t.g) : ''}<div><div class="bubble">${esc(text)}</div><time>${time}</time></div></div>`;
    function drawConvo() {
      const t = TC.tutorById(current);
      $('#chatName').textContent = t.name;
      $('#chatStatus').innerHTML = `<i class="status-dot ${online(current) ? 'on' : ''}"></i>${online(current) ? 'Online' : 'Offline'} • ${esc(t.subject)}`;
      $('#chatAvatar').innerHTML = ''; $('#chatAvatar').dataset.avatar = t.name; $('#chatAvatar').dataset.g = t.g;
      msgs.innerHTML = (convo[current] || []).map(([w, txt, tm]) => bubble(w, txt, tm, t)).join('');
      TC.hydrate($('.chat-head')); TC.hydrate(msgs);
      msgs.scrollTop = msgs.scrollHeight;
    }
    list.addEventListener('click', e => {
      const b = e.target.closest('.contact'); if (!b) return;
      current = b.dataset.id; drawList($('#chatSearch').value); drawConvo(); chat.classList.add('open');
    });
    $('#chatSearch').addEventListener('input', e => drawList(e.target.value));
    $('.chat-back').addEventListener('click', () => chat.classList.remove('open'));
    $('#composer').addEventListener('submit', e => {
      e.preventDefault();
      const inp = $('#msgInput'), text = inp.value.trim(); if (!text) return;
      const t = TC.tutorById(current), id = current;
      (convo[id] = convo[id] || []).push(['me', text, nowTime()]);
      inp.value = ''; drawConvo();
      const typing = document.createElement('div');
      typing.className = 'msg-row'; typing.innerHTML = `${TC.avatar(t.name, 30, t.g)}<div class="bubble typing"><i></i><i></i><i></i></div>`;
      msgs.appendChild(typing); TC.hydrate(typing); msgs.scrollTop = msgs.scrollHeight;
      setTimeout(() => {
        convo[id].push(['them', replies[ri++ % replies.length], nowTime()]);
        if (current === id) drawConvo();
      }, 1100);
    });
    drawList(); drawConvo();
    if (qs.get('tutor')) chat.classList.add('open');
  };

  /* ---------------- Payment ---------------- */
  P.payment = async function () {
    const t = await TC.ensureTutor(qs.get('tutor'));
    let fee = t ? t.fee : 5000, commission = Math.round(fee * 0.05), total = fee + commission;

    // real quote from the server (commission rate comes from .env)
    if (t && await API.ping()) {
      try {
        const { quote } = await API.payments.quote(t.id);
        fee = quote.fee; commission = quote.commission; total = quote.total;
      } catch (err) { console.warn(err.message); }
    }
    $('#payFee').textContent = bdt(fee);
    $('#payComm').textContent = bdt(commission);
    $('#payTotal').textContent = bdt(total);
    if (t) $('#payFor').textContent = `Monthly tuition with ${t.name}`;

    /* ----- method-specific fields + inline validation ----- */
    const luhn = n => { let sum = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } sum += d; alt = !alt; } return sum % 10 === 0; };
    const onlyDigits = v => v.replace(/\D/g, '');
    const RULES = {
      acctNumber: v => /^01[3-9]\d{8}$/.test(v) ? '' : 'Enter a valid 11-digit mobile number (01XXXXXXXXX)',
      cardNumber: v => { const n = onlyDigits(v); return n.length >= 13 && n.length <= 19 && luhn(n) ? '' : 'Enter a valid card number'; },
      cardName:   v => v.trim() ? '' : 'Enter the name on the card',
      cardExp:    v => {
        const m = /^(\d{2})\/(\d{2})$/.exec(v);
        if (!m || +m[1] < 1 || +m[1] > 12) return 'Use the format MM/YY';
        const now = new Date(), y = 2000 + +m[2];
        return (y < now.getFullYear() || (y === now.getFullYear() && +m[1] < now.getMonth() + 1)) ? 'This card has expired' : '';
      },
      cardCvc:    v => /^\d{3,4}$/.test(v) ? '' : 'Enter the 3 or 4 digit CVC'
    };
    const WALLET_FIELDS = ['acctNumber'], CARD_FIELDS = ['cardNumber', 'cardName', 'cardExp', 'cardCvc'];
    const method = () => ($('input[name="method"]:checked') || {}).value || 'bKash';
    const activeFields = () => method() === 'Card' ? CARD_FIELDS : WALLET_FIELDS;

    const check = id => {
      const el = $('#' + id), msg = RULES[id](el.value.trim());
      el.classList.toggle('invalid', !!msg);
      el.classList.toggle('valid', !msg && !!el.value);
      $(`[data-err="${id}"]`).textContent = msg;
      return !msg;
    };

    // formatting helpers
    $('#acctNumber').addEventListener('input', e => { e.target.value = onlyDigits(e.target.value).slice(0, 11); });
    $('#cardNumber').addEventListener('input', e => { e.target.value = onlyDigits(e.target.value).slice(0, 19).replace(/(.{4})/g, '$1 ').trim(); });
    $('#cardCvc').addEventListener('input', e => { e.target.value = onlyDigits(e.target.value).slice(0, 4); });
    $('#cardExp').addEventListener('input', e => {
      let d = onlyDigits(e.target.value).slice(0, 4);
      e.target.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
    });

    [...WALLET_FIELDS, ...CARD_FIELDS].forEach(id => {
      const el = $('#' + id);
      el.addEventListener('blur', () => check(id));
      el.addEventListener('input', () => { if (el.classList.contains('invalid')) check(id); });
    });

    const showFields = () => {
      const card = method() === 'Card';
      $('#walletFields').hidden = card;
      $('#cardFields').hidden = !card;
      $('#acctTitle').textContent = card ? 'Card Details' : method() + ' Account';
      $('#acctNumber').placeholder = '01XXXXXXXXX';
    };
    $$('input[name="method"]').forEach(r => r.addEventListener('change', showFields));
    showFields();

    $('#payBtn').addEventListener('click', async () => {
      // validate every visible field; focus the first bad one
      const bad = activeFields().filter(id => !check(id));
      if (bad.length) { $('#' + bad[0]).focus(); return; }

      const m = method();
      const account = m === 'Card'
        ? { number: onlyDigits($('#cardNumber').value), name: $('#cardName').value.trim(), expiry: $('#cardExp').value, cvc: $('#cardCvc').value }
        : { number: $('#acctNumber').value };

      let code = '';
      if (t && await API.ping()) {
        if (!API.token.get()) { TC.toast('Please login first'); return setTimeout(() => location.href = 'login.html', 900); }
        $('#payBtn').disabled = true;
        try {
          const r = await API.payments.pay({ tutor: t.id, method: m, account });
          code = r.payment.code || r.payment.trxId;
        } catch (err) {
          $('#payBtn').disabled = false;
          return TC.toast(err.message);   // e.g. "This tuition is already paid for"
        }
      }
      TC.modal({
        icon: 'check', title: 'Payment successful',
        text: `${bdt(total)} paid via ${m}.${t ? ' Your tuition with ' + t.name + ' is now active.' : ' Your tuition is now active.'}${code ? ' Ref: ' + code : ''}`,
        actions: [{ label: 'Go to dashboard', href: 'student-dashboard.html' }]
      });
    });
  };

  /* ---------------- Tutor dashboard ---------------- */
  P.tutorDashboard = async function () {
    const u = TC.getUser();
    if (u && u.role === 'tutor' && u.name) $('[data-username]').textContent = u.name;
    $$('[data-join]').forEach(b => b.addEventListener('click', () => window.open('https://meet.jit.si/TutorConnect-' + Math.random().toString(36).slice(2, 10), '_blank', 'noopener')));
    if (!(await API.ping()) || !API.token.get()) return;
    try {
      const { dashboard: d } = await API.dashboard.tutor();
      const vals = $$('.stats .stat .val');
      if (vals.length >= 4) {
        vals[0].textContent = d.activeStudents;
        vals[1].textContent = d.pendingRequests;
        vals[2].textContent = bdt(d.totalEarning);
        vals[3].textContent = Number(d.averageRating || 0).toFixed(1);
      }
    } catch (err) { console.warn(err.message); }
  };

  /* ---------------- Admin dashboard ---------------- */
  const SETS = {
    month: { total: 42500, labels: ['1 Sep', '5 Sep', '10 Sep', '15 Sep', '20 Sep', '25 Sep', '30 Sep'], vals: [3000, 5200, 4600, 8800, 8200, 11500, 14000] },
    last: { total: 38200, labels: ['1 Aug', '5 Aug', '10 Aug', '15 Aug', '20 Aug', '25 Aug', '31 Aug'], vals: [2800, 4400, 5200, 6900, 7600, 9800, 11400] },
    year: { total: 364000, labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'], vals: [14000, 22000, 28000, 31000, 36000, 42000, 48000, 52000, 42500] }
  };
  function drawChart(el, labels, vals) {
    const W = 620, H = 240, pl = 44, pr = 30, pt = 14, pb = 32;
    const top = Math.max(...vals), step = top > 30000 ? 20000 : 5000, max = Math.max(step, Math.ceil(top / step) * step);
    const X = i => pl + i * (W - pl - pr) / (vals.length - 1), Y = v => pt + (1 - v / max) * (H - pt - pb);
    const pts = vals.map((v, i) => [X(i), Y(v)]);
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
    }
    const base = H - pb;
    let grid = '';
    for (let v = 0; v <= max; v += step) {
      grid += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#EEF0F6"/><text x="${pl - 10}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#9CA3AF">${v === 0 ? '0' : v / 1000 + 'k'}</text>`;
    }
    const xl = labels.map((l, i) => `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#9CA3AF">${l}</text>`).join('');
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Revenue over time">
      <defs><linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2563EB" stop-opacity=".22"/><stop offset="1" stop-color="#2563EB" stop-opacity="0"/></linearGradient></defs>
      ${grid}${xl}<path d="${d} L${pts[pts.length - 1][0]},${base} L${pts[0][0]},${base} Z" fill="url(#rev)"/>
      <path d="${d}" fill="none" stroke="#2563EB" stroke-width="2.5" stroke-linecap="round"/>
      ${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="#fff" stroke="#2563EB" stroke-width="2"/>`).join('')}</svg>`;
  }
  P.admin = async function () {
    const sel = $('#range'), out = $('#revTotal'), chart = $('#chart');
    const fmt = n => '৳ ' + Number(n).toLocaleString('en-US');
    const online = await API.ping() && !!API.token.get();

    const shortLabel = l => {
      const p = l.split('-');
      const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return p.length === 3 ? `${+p[2]} ${M[+p[1] - 1]}` : M[+p[1] - 1];
    };

    async function draw() {
      if (online) {
        try {
          const r = await API.admin.revenue(sel.value);
          out.textContent = fmt(r.total);
          if (r.values.length > 1) return drawChart(chart, r.labels.map(shortLabel), r.values);
          if (r.values.length === 1) return drawChart(chart, [shortLabel(r.labels[0]), shortLabel(r.labels[0])], [r.values[0], r.values[0]]);
          return drawChart(chart, ['', ''], [0, 0]);
        } catch (err) { console.warn(err.message); }
      }
      const s = SETS[sel.value];
      out.textContent = fmt(s.total);
      drawChart(chart, s.labels, s.vals);
    }
    sel.addEventListener('change', draw);
    await draw();

    if (online) {
      try {
        const { stats } = await API.admin.stats();
        const vals = $$('.stats .stat .val');
        if (vals.length >= 4) {
          vals[0].textContent = stats.totalStudents.toLocaleString('en-US');
          vals[1].textContent = stats.totalTutors.toLocaleString('en-US');
          vals[2].textContent = stats.verifiedTutors.toLocaleString('en-US');
          vals[3].textContent = stats.activeTuitions.toLocaleString('en-US');
        }
        // pending moderation counters
        $('#pendVerif').textContent = stats.pendingVerification.toLocaleString('en-US');
        $('#pendCert').textContent = stats.pendingCertificates.toLocaleString('en-US');
        if ($('#openReports')) $('#openReports').textContent = (stats.openReports || 0).toLocaleString('en-US');
      } catch (err) { console.warn(err.message); }

      // "Recent Activities" from real data (falls back to the static demo rows if the call fails)
      try {
        const { activities } = await API.admin.activity();
        const TONE = { user: ['blue', 'user'], request: ['amber', 'file'], payment: ['green', 'wallet'], report: ['red', 'flag'], certificate: ['blue', 'shieldcheck'] };
        const ago = d => {
          const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 60000));
          return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hours ago` : `${Math.round(m / 1440)} days ago`;
        };
        const box = $('#activity');
        if (activities.length) {
          box.innerHTML = activities.map(a => `<div class="act"><span class="ico tone-${TONE[a.kind][0]}"><i data-icon="${TONE[a.kind][1]}"></i></span><div><b>${esc(a.title)}</b><small>${esc(a.text)} • ${ago(a.at)}</small></div></div>`).join('');
          TC.hydrate(box);
        }
      } catch (err) { console.warn(err.message); }
    } else {
      $('#pendVerif').textContent = '8'; $('#pendCert').textContent = '5'; if ($('#openReports')) $('#openReports').textContent = '3';   // demo numbers
    }
  };

  /* ---------------- Tutor verification ---------------- */
  P.verification = async function () {
    const demo = {
      pending: [
        ['Rafiq Islam', 'm', 'Physics', 2, '19 Sep 2026'], ['Mitu Akter', 'f', 'Chemistry', 3, '18 Sep 2026'], ['Arif Hossain', 'm', 'English', 2, '17 Sep 2026'],
        ['Nabila Sultana', 'f', 'Biology', 3, '16 Sep 2026'], ['Shahriar Alam', 'm', 'Mathematics', 1, '15 Sep 2026'], ['Lamia Chowdhury', 'f', 'ICT', 3, '14 Sep 2026'],
        ['Kamrul Hasan', 'm', 'Physics', 2, '13 Sep 2026'], ['Ishrat Jahan', 'f', 'English', 3, '12 Sep 2026']
      ],
      approved: [
        ['Nusrat Jahan', 'f', 'Mathematics', 3, '02 Sep 2026'], ['Tanvir Ahmed', 'm', 'Physics', 3, '01 Sep 2026'], ['Sadia Rahman', 'f', 'English', 3, '29 Aug 2026'],
        ['Fahim Hasan', 'm', 'ICT', 3, '27 Aug 2026'], ['Farhana Yesmin', 'f', 'Biology', 3, '25 Aug 2026'], ['Imran Khan', 'm', 'Mathematics', 3, '22 Aug 2026']
      ],
      rejected: [['Jubayer Ahmed', 'm', 'Mathematics', 1, '10 Sep 2026'], ['Tania Akter', 'f', 'English', 0, '05 Sep 2026'], ['Sohel Rana', 'm', 'Chemistry', 1, '30 Aug 2026']]
    };
    const items = { pending: [], approved: [], rejected: [] };
    let counts = { pending: 0, approved: 36, rejected: 0 };
    let tab = 'pending';
    const list = $('#vlist');
    const online = (await API.ping()) && !!API.token.get();
    const date = d => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

    async function load(which) {
      if (!online) { items[which] = demo[which].slice(); counts = { pending: demo.pending.length, approved: 36 + demo.approved.length, rejected: demo.rejected.length }; return; }
      const r = await API.admin.verification(which);
      counts = r.counts;
      items[which] = r.tutors.map(t => [t.name, t.g, t.subject, t.documents, date(t.appliedOn), t.id, t.docs || []]);
    }

    function paint() {
      $('#cPending').textContent = counts.pending;
      $('#cApproved').textContent = counts.approved;
      $('#cRejected').textContent = counts.rejected;
      $$('.ptabs button').forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });

      const rows = items[tab] || [];
      if (!rows.length) { list.innerHTML = `<div class="empty"><h3>All caught up</h3><p>No tutors are waiting in this list.</p></div>`; return; }
      list.innerHTML = rows.map((r, i) => `
        <div class="vrow">
          ${TC.avatar(r[0], 52, r[1])}
          <div class="info"><b>${esc(r[0])}</b><p>${esc(r[2])}</p><p>Documents: ${r[3]}/3</p><p>Applied on: ${r[4]}</p></div>
          <div class="acts">${online ? `<button class="btn btn-outline btn-sm" data-docs="${i}">Review documents (${(r[6] || []).length})</button>` : ''}${tab === 'pending'
            ? `<button class="btn btn-success btn-sm" data-approve="${i}">Approve</button><button class="btn btn-danger-outline btn-sm" data-reject="${i}">Reject</button>`
            : `<span class="badge ${tab === 'approved' ? 'badge-verified' : 'badge-red'}">${tab === 'approved' ? 'Approved' : 'Rejected'}</span>`}</div>
        </div>`).join('');
      TC.hydrate(list);
    }

    async function show(which) {
      tab = which;
      list.innerHTML = `<div class="empty"><p>Loading…</p></div>`;
      try { await load(which); } catch (err) { TC.toast(err.message); }
      paint();
    }

    $('.ptabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.tab); });

    /* Modal that lists a tutor's uploaded documents; the admin approves / rejects each one separately. */
    function openDocs(row) {
      const TYPE = { identity: 'Identity', qualification: 'Qualification', certificate: 'Certificate' };
      const CLS = { pending: 'badge-amber', approved: 'badge-green', rejected: 'badge-red' };
      const back = document.createElement('div');
      back.className = 'modal-back';
      document.body.appendChild(back);
      const close = () => back.remove();

      function render() {
        const docs = row[6] || [];
        back.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="Tutor documents" style="text-align:left;max-width:560px;width:92%;max-height:86vh;overflow:auto">
          <h2>${esc(row[0])} – documents</h2>
          ${docs.length ? docs.map((d, i) => `
            <div style="border-top:1px solid var(--border);padding:12px 0">
              <div style="display:flex;justify-content:space-between;gap:10px;align-items:center">
                <div><b>${esc(d.title)}</b><br><small class="muted">${TYPE[d.type] || 'Certificate'} • <a class="link" href="${esc(d.file)}" target="_blank" rel="noopener">Open file</a></small></div>
                <span class="badge ${CLS[d.status] || 'badge-amber'}">${esc(d.status)}</span>
              </div>
              <div style="display:flex;gap:8px;margin-top:8px">
                <input class="input" data-note="${i}" placeholder="Reason (optional)" value="${esc(d.note || '')}" style="flex:1">
                <button class="btn btn-success btn-sm" data-doc="${i}" data-st="approved">Approve</button>
                <button class="btn btn-danger-outline btn-sm" data-doc="${i}" data-st="rejected">Reject</button>
              </div>
            </div>`).join('') : '<p class="muted" style="margin:12px 0">This tutor has not uploaded any documents yet.</p>'}
          <div class="m-actions"><button class="btn btn-outline" data-close>Close</button></div></div>`;
      }

      back.addEventListener('click', async e => {
        if (e.target === back || e.target.closest('[data-close]')) return close();
        const b = e.target.closest('[data-doc]');
        if (!b) return;
        const doc = row[6][+b.dataset.doc];
        const note = (back.querySelector(`[data-note="${b.dataset.doc}"]`) || {}).value || '';
        b.disabled = true;
        try {
          const r = await API.admin.verifyDocument(row[5], doc.id, b.dataset.st, note);
          doc.status = b.dataset.st; doc.note = note;
          const v = r.tutor.verification;
          row[3] = [v.identity, v.qualification, v.certificate].filter(Boolean).length;   // refresh "Documents: x/3"
          TC.toast(`Document ${b.dataset.st}`);
          render(); paint();
        } catch (err) { TC.toast(err.message); b.disabled = false; }
      });
      document.addEventListener('keydown', function esc(ev) { if (ev.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });
      render();
    }

    list.addEventListener('click', async e => {
      const dbtn = e.target.closest('[data-docs]');
      if (dbtn) return openDocs(items[tab][+dbtn.dataset.docs]);
      const a = e.target.closest('[data-approve]'), r = e.target.closest('[data-reject]');
      if (!a && !r) return;
      const idx = +(a || r).dataset[a ? 'approve' : 'reject'];
      const row = items.pending[idx];
      if (!row) return;

      if (online) {
        try { await API.admin.verify(row[5], a ? 'approve' : 'reject'); }
        catch (err) { return TC.toast(err.message); }
      }
      items.pending.splice(idx, 1);
      counts.pending = Math.max(0, counts.pending - 1);
      if (a) { counts.approved++; items.approved.unshift(row); TC.toast(`${row[0]} approved – Verified badge issued`); }
      else { counts.rejected++; items.rejected.unshift(row); TC.toast(`${row[0]} rejected`); }
      paint();
    });

    await show('pending');
  };

  /* ---------------- Showcase ---------------- */
  P.showcase = function () { /* static page */ };

  TC.page = async (name) => {
    if (typeof TC.loadTutors === 'function') { try { await TC.loadTutors(); } catch (e) { /* demo mode */ } }
    if (P[name]) P[name]();
  };
})();