/* =========================================================
   Shared UI helpers
   ========================================================= */
(function () {
  'use strict';
  const TC = window.TC = window.TC || {};

  /* ---------- Icons (24x24, stroke based) ---------- */
  const ICONS = {
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7z"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3zM12 9v4M12 17h.01"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    shieldcheck: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    checkcircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    wallet: '<path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4"/><path d="M4 6v12c0 1.1.9 2 2 2h14v-4"/><path d="M18 12a2 2 0 0 0-2 2c0 1.1.9 2 2 2h4v-4z"/>',
    file: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    graduation: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5M22 10v6"/>',
    filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54z"/>',
    video: '<path d="m22 8-6 4 6 4V8z"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
    grid: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    trend: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    chevdown: '<path d="m6 9 6 6 6-6"/>',
    chevleft: '<path d="m15 18-6-6 6-6"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M16 8H8M16 12H8M13 16H8"/>',
    phone: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-6.4 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c6.4 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"/>',
    bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.7.6 1 1.4 1 2.3h6c0-.9.3-1.7 1-2.3A7 7 0 0 0 12 2z"/>'
  };
  const icon = (name, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  TC.icon = icon;

  /* ---------- Small utils ---------- */
  TC.bdt = n => '৳ ' + Number(n).toLocaleString('en-US');
  TC.$ = (s, r) => (r || document).querySelector(s);
  TC.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  TC.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  TC.getUser = () => { try { return JSON.parse(localStorage.getItem('tc_user')); } catch (e) { return null; } };
  TC.setUser = u => { try { localStorage.setItem('tc_user', JSON.stringify(u)); } catch (e) { /* ignore */ } };
  TC.role = () => (TC.getUser() || {}).role || 'student';
  TC.tutorById = id => TC.tutors.find(t => String(t.id) === String(id));

  /* ---------- Avatars (illustrated, generated – no photos needed) ---------- */
  const SKINS = ['#F2B48F', '#E9A47C', '#DC9A72', '#CB8862', '#F6C7A4'];
  const HAIR = ['#1F1B2E', '#2B1B17', '#3B2A20', '#111827'];
  const SHIRTS = ['#6366F1', '#F59E0B', '#10B981', '#EC4899', '#0EA5E9', '#F97316', '#8B5CF6', '#14B8A6'];
  const BGS = ['#DBEAFE', '#FCE7F3', '#DCFCE7', '#FEF3C7', '#E0F2FE', '#FFE4E6', '#DBEAFE'];
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

  function avatarSVG(name, g) {
    if (!g) {
      const t = TC.tutors.find(x => x.name === name);
      g = t ? t.g : (TC.people[name] || 'm');
    }
    const h = hash(name);
    const skin = SKINS[h % SKINS.length], hair = HAIR[(h >>> 3) % HAIR.length];
    const shirt = SHIRTS[(h >>> 5) % SHIRTS.length], bg = BGS[(h >>> 7) % BGS.length];
    const back = g === 'f' ? `<path d="M27 50C22 18 78 18 73 50L76 82C66 90 34 90 24 82Z" fill="${hair}"/>` : '';
    const top = g === 'f'
      ? `<path d="M31 47C28 22 72 22 69 47C64 37 52 33 47 29C44 38 38 43 31 47Z" fill="${hair}"/>`
      : `<path d="M32 46C29 22 71 22 68 46C66 38 60 33 50 33C40 33 34 38 32 46Z" fill="${hair}"/>`;
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${bg}"/>${back}` +
      `<path d="M10 100C10 79 30 71 50 71C70 71 90 79 90 100Z" fill="${shirt}"/>` +
      `<rect x="43" y="58" width="14" height="18" rx="6" fill="${skin}"/>` +
      `<ellipse cx="50" cy="46" rx="17" ry="20" fill="${skin}"/>${top}` +
      `<circle cx="43.5" cy="48" r="1.7" fill="#1F2937"/><circle cx="56.5" cy="48" r="1.7" fill="#1F2937"/>` +
      `<path d="M45 55.5Q50 60 55 55.5" stroke="#B4533F" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`;
  }
  TC.avatar = (name, size, g, photo) => `<span class="av" style="--s:${size || 48}px" data-avatar="${TC.esc(name)}" ${g ? `data-g="${g}"` : ''} ${photo ? `data-photo="${TC.esc(photo)}"` : ''}></span>`;
  TC.badges = (t, cls) => {
    const MAP = {
      genius:   '<span class="bdg bdg-genius" title="Top-rated, highly experienced">★ Genius</span>',
      verified: '<span class="bdg bdg-ver" title="Identity & qualification verified">✔ Verified</span>',
      new:      '<span class="bdg bdg-new" title="Joined in the last 30 days">✦ New</span>'
    };
    const list = (t.badges || []).map(b => MAP[b] || '');
    // Promise Tracker: shown only after enough promises were reviewed by students (the API sends null otherwise)
    if (t.promiseKept != null) list.push(`<span class="bdg bdg-promise" title="Share of promises this tutor kept, as marked by students (${t.promiseTotal || 0} reviewed)">🤝 Promise Kept: ${t.promiseKept}%</span>`);
    const html = list.join('');
    return html ? `<div class="bdgs ${cls || ''}">${html}</div>` : '';
  };

  /* ---------- Hydration ---------- */
  TC.hydrate = function (root) {
    root = root || document;
    TC.$$('i[data-icon]', root).forEach(el => {
      el.outerHTML = icon(el.dataset.icon, el.className);
    });
    TC.$$('[data-avatar]', root).forEach(el => {
      if (!el.firstChild) el.innerHTML = avatarSVG(el.dataset.avatar, el.dataset.g);
      if (el.dataset.photo && /^(\/(uploads|avatars)\/|https:\/\/randomuser\.me\/)/.test(el.dataset.photo) && !el.dataset.done) {
        el.dataset.done = '1';
        const im = new Image(); im.alt = el.dataset.avatar; im.loading = 'lazy';
        im.onload = () => { el.innerHTML = ''; el.appendChild(im); };
        im.src = el.dataset.photo;              // on error the initials avatar simply stays
      }
    });
  };

  /* ---------- Navigation ---------- */
  const NAV = {
    student: [
      ['home', 'Home', 'student-dashboard.html', 'home'],
      ['search', 'Find Tutor', 'tutors.html', 'find'],
      ['grid', 'Categories', 'categories.html', 'categories'],
      ['file', 'Tuition Jobs', 'tuition-jobs.html', 'jobs'],
      ['file', 'My Requests', null, 'requests'],
      ['message', 'Messages', 'chat.html', 'messages'],
      ['heart', 'Favorites', null, 'favorites'],
      ['calendar', 'My Classes', null, 'classes'],
      ['trend', 'Learning Progress', null, 'progress'],
      ['checkcircle', 'Promises', null, 'promises'],
      ['users', 'Guardian Pass', null, 'guardian'],
      ['wallet', 'Class Escrow', null, 'escrow'],
      ['shieldcheck', 'My Certificates', null, 'certificates'],
      ['flag', 'My Reports', null, 'myreports'],
      ['user', 'Profile', null, 'profile'],
      ['settings', 'Settings', null, 'settings']
    ],
    tutor: [
      ['grid', 'Dashboard', 'tutor-dashboard.html', 'dashboard'],
      ['file', 'Tuition Jobs', 'tuition-jobs.html', 'jobs'],
      ['user', 'My Profile', null, 'profile'],
      ['users', 'My Students', null, 'students'],
      ['trend', 'Learning Progress', null, 'progress'],
      ['checkcircle', 'Promises', null, 'promises'],
      ['file', 'Class Notes', null, 'notes'],
      ['wallet', 'Class Escrow', null, 'escrow'],
      ['message', 'Messages', 'chat.html', 'messages'],
      ['wallet', 'Earnings', null, 'earnings'],
      ['star', 'Reviews', null, 'reviews'],
      ['flag', 'My Reports', null, 'myreports'],
      ['settings', 'Settings', null, 'settings']
    ],
    admin: [
      ['grid', 'Dashboard', 'admin-dashboard.html', 'dashboard'],
      ['users', 'Users', null, 'users'],
      ['shieldcheck', 'Tutor Verification', 'tutor-verification.html', 'verification'],
      ['file', 'Certificates', null, 'certificates'],
      ['file', 'Tuition Requests', null, 'requests'],
      ['wallet', 'Session Escrow', null, 'escrow'],
      ['star', 'Reviews', null, 'reviews'],
      ['flag', 'Reports', null, 'reports'],
      ['wallet', 'Finance', null, 'finance'],
      ['settings', 'Settings', null, 'settings']
    ]
  };
  const WHO = {
    student: { name: 'Tanvir Rahman', g: 'm', label: 'Student', home: 'student-dashboard.html' },
    tutor: { name: 'Nusrat Jahan', g: 'f', label: 'Tutor', home: 'tutor-dashboard.html' },
    admin: { name: 'Admin User', g: 'm', label: 'Admin', home: 'admin-dashboard.html' }
  };
  const resolveRole = el => (el.dataset.nav || el.dataset.topbar) === 'auto' ? TC.role() : (el.dataset.nav || el.dataset.topbar);
  const logoLink = (role) => role === 'admin'
    ? `<a class="logo" href="admin-dashboard.html">${icon('graduation')}<span>Admin Panel</span></a>`
    : `<a class="logo" href="index.html">${icon('graduation')}<span>TutorConnect</span></a>`;
  const navItem = ([ic, label, href, key], active) =>
    `<a class="nav-item${key === active ? ' active' : ''}" href="${href || 'view.html?v=' + key}">${icon(ic)}<span>${label}</span></a>`;

  function renderSidebar(el) {
    const role = resolveRole(el), active = el.dataset.active;
    el.innerHTML = logoLink(role) +
      `<nav class="nav-list" aria-label="Main">${NAV[role].map(i => navItem(i, active)).join('')}</nav>` +
      (role === 'student' ? '' : `<div class="spacer"></div><a class="nav-item" href="login.html" data-logout>${icon('logout')}<span>Logout</span></a>`);
  }

  function renderTopbar(el) {
    const role = resolveRole(el);
    // show the real logged-in person (name saved at login); the sample name is only a demo-mode fallback
    const me = TC.getUser();
    const who = (me && me.role === role && me.name) ? { ...WHO[role], name: me.name, g: me.g || WHO[role].g } : WHO[role];
    el.innerHTML = `
      <div class="left">
        <button class="icon-btn menu-btn" aria-label="Open menu" data-menu>${icon('menu')}</button>
        <span class="chip">${who.label}</span>
      </div>
      <div class="right">
        <div class="dd" data-dd>
          <button class="icon-btn" aria-label="Notifications" data-dd-btn>${icon('bell')}<span class="dot"></span></button>
          <div class="dd-menu">
            <div class="dd-title">Notifications</div>
            <div class="notif">${icon('checkcircle', 'ic-sm')}<div>Your tuition request was accepted<small>10 min ago</small></div></div>
            <div class="notif">${icon('message', 'ic-sm')}<div>New message from Nusrat Jahan<small>1 hour ago</small></div></div>
            <div class="notif">${icon('video', 'ic-sm')}<div>Trial class booked for tomorrow<small>Yesterday</small></div></div>
            <a class="link" href="view.html?v=notifications" style="display:block;text-align:center;padding:8px">View all notifications</a>
          </div>
        </div>
        <a class="icon-btn" aria-label="Alerts" href="view.html?v=notifications" style="color:var(--danger)">${icon('alert')}</a>
        <div class="dd" data-dd>
          <button class="icon-btn" aria-label="Account menu" data-dd-btn style="width:auto;padding:0 2px">${TC.avatar(who.name, 34, who.g)}</button>
          <div class="dd-menu" style="min-width:200px">
            <div class="dd-title">${TC.esc(who.name)}</div>
            <a href="${who.home}">${icon('grid', 'ic-sm')}Dashboard</a>
            <a href="login.html">${icon('logout', 'ic-sm')}Log out</a>
          </div>
        </div>
      </div>`;
    loadTopbarNotifications(el);
  }

  /** replaces the sample notifications in the bell menu with the user's real ones (only when logged in and the backend is up) */
  async function loadTopbarNotifications(el) {
    try {
      if (!window.API || !API.token.get() || !(await API.ping())) return;
      const r = await API.notifications.list();
      const menu = TC.$('.dd-menu', el), dot = TC.$('.icon-btn .dot', el);
      if (dot) dot.style.display = r.unread ? '' : 'none';
      if (!menu) return;
      const ICON = { message: 'message', payment: 'wallet', review: 'star', trial: 'video', request: 'file' };
      const items = (r.notifications || []).slice(0, 4).map(n => `<a class="notif" ${n.link ? `href="${TC.esc(n.link)}"` : ''} style="${n.isRead ? 'opacity:.6;' : ''}">${icon(ICON[n.type] || 'checkcircle', 'ic-sm')}<div>${TC.esc(n.title)}<small>${TC.esc(n.text || '').slice(0, 70)}</small></div></a>`).join('');
      const title = '<div class="dd-title">Notifications' + (r.unread ? ` (${r.unread} new)` : '') + '</div>';
      const more = '<a class="link" href="view.html?v=notifications" style="display:block;text-align:center;padding:8px">View all notifications</a>';
      menu.innerHTML = title + (items || '<div class="notif"><div>No notifications yet</div></div>') + more;
    } catch (e) { /* keep the sample items */ }
  }

  function renderNavbar(el) {
    const a = el.dataset.active;
    const links = [['home', 'Home', 'index.html'], ['find', 'Find Tutor', 'tutors.html'], ['cat', 'Categories', 'categories.html'], ['jobs', 'Tuition Jobs', 'tuition-jobs.html'], ['become', 'Become a Tutor', 'register.html?role=tutor'], ['about', 'About', 'index.html#about']];
    el.innerHTML = `${logoLink('public')}
      <nav class="nav-links" aria-label="Primary">${links.map(([k, l, h]) => `<a href="${h}" class="${k === a ? 'active' : ''}">${l}</a>`).join('')}</nav>
      <div class="nav-cta"><a class="btn btn-outline btn-sm" href="login.html">Login</a><a class="btn btn-primary btn-sm" href="register.html">Sign Up</a></div>
      <button class="icon-btn nav-burger" aria-label="Menu" data-burger>${icon('menu')}</button>`;
  }

  /* ---------- Toast & modal ---------- */
  let toastTimer;
  TC.toast = function (msg) {
    let t = TC.$('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg;
    requestAnimationFrame(() => t.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  };

  TC.modal = function ({ icon: ic = 'check', title, text, actions = [] }) {
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${TC.esc(title)}">
      <div class="m-ico">${icon(ic)}</div><h2>${TC.esc(title)}</h2><p>${TC.esc(text)}</p>
      <div class="m-actions">${actions.map((x, i) => `<a class="btn ${x.cls || 'btn-primary'}" href="${x.href || '#'}" data-act="${i}">${TC.esc(x.label)}</a>`).join('')}</div></div>`;
    document.body.appendChild(back);
    const close = () => back.remove();
    back.addEventListener('click', e => {
      if (e.target === back) close();
      const b = e.target.closest('[data-act]');
      if (b) { const act = actions[+b.dataset.act]; if (act.onClick) { e.preventDefault(); act.onClick(); } if (!act.href || act.href === '#') { e.preventDefault(); } close(); }
    });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });
    const first = TC.$('[data-act]', back); if (first) first.focus();
    return close;
  };

  /* ---------- Tutor cards ---------- */
  const favs = () => { try { return JSON.parse(localStorage.getItem('tc_favs')) || []; } catch (e) { return []; } };
  TC.toggleFav = id => {
    id = String(id);
    const f = favs().map(String), i = f.indexOf(id);
    if (i > -1) f.splice(i, 1); else f.push(id);
    try { localStorage.setItem('tc_favs', JSON.stringify(f)); } catch (e) { /* ignore */ }
    if (window.API && API.online && API.token.get() && TC.role() === 'student') API.tutors.favorite(id).catch(() => {});
    return i === -1;
  };
  const modeText = t => TC.esc((t.modes || []).join(' + '));

  TC.cardV = t => `
    <article class="card tcard">
      <button class="fav ${favs().map(String).includes(String(t.id)) ? 'on' : ''}" data-fav="${t.id}" aria-label="Save ${TC.esc(t.name)} to favorites">${icon('heart')}</button>
      <a href="tutor-profile.html?id=${t.id}" aria-label="${TC.esc(t.name)} profile">${TC.avatar(t.name, 64, t.g, t.photo)}</a>
      <h3><a href="tutor-profile.html?id=${t.id}">${TC.esc(t.name)}</a></h3>
      ${TC.badges(t)}
      <p class="sub">${TC.esc(t.subject)}</p>
      <p class="rate">${icon('star', 'fill star')}${t.rating.toFixed(1)} <small>(${t.reviews})</small></p>
      <p class="fee">${TC.bdt(t.fee)}<small>/month</small></p>
      <p class="loc">${icon('pin')}${TC.esc(t.location)} • ${modeText(t)}</p>
    </article>`;

  TC.cardH = t => `
    <article class="card lcard">
      <a href="tutor-profile.html?id=${t.id}" aria-label="${TC.esc(t.name)} profile">${TC.avatar(t.name, 64, t.g, t.photo)}</a>
      <div class="lc-body">
        <h3>${TC.esc(t.name)}</h3>
        ${TC.badges(t)}
        <p class="muted" style="font-size:12.5px">${TC.esc(t.subject)}</p>
        <p class="rate">${icon('star', 'fill star')}${t.rating.toFixed(1)} <small>(${t.reviews})</small></p>
        <p class="fee">${TC.bdt(t.fee)}<small>/month</small></p>
        <p class="loc">${icon('pin')}${TC.esc(t.location)} • ${modeText(t)}</p>
      </div>
      <div class="lc-side">
        <span class="badge badge-green">${t.match}% Match</span>
        <a class="btn btn-outline btn-sm" href="tutor-profile.html?id=${t.id}">View Profile</a>
      </div>
    </article>`;

  /* ---------- Global wiring ---------- */
  function init() {
    TC.$$('[data-navbar]').forEach(renderNavbar);
    TC.$$('aside[data-nav]').forEach(renderSidebar);
    TC.$$('header[data-topbar]').forEach(renderTopbar);
    TC.hydrate();

    document.addEventListener('click', e => {
      const t = e.target;
      // logout: clear the JWT as well
      if (t.closest('[data-logout]') || (t.closest('a') && /login\.html$/.test(t.closest('a').getAttribute('href') || '') && /Log ?out/i.test(t.closest('a').textContent))) {
        try { localStorage.removeItem('tc_token'); localStorage.removeItem('tc_user'); } catch (err) { /* ignore */ }
      }
      // "coming soon" links / buttons for screens that are not in the design
      const soon = t.closest('[data-soon]');
      if (soon) { e.preventDefault(); TC.toast(`${soon.dataset.soon} isn't part of this demo yet`); return; }
      // sidebar
      if (t.closest('[data-menu]')) { TC.$('.sidebar').classList.add('open'); TC.$('.scrim').classList.add('show'); return; }
      if (t.closest('.scrim')) { TC.$('.sidebar').classList.remove('open'); t.closest('.scrim').classList.remove('show'); return; }
      // public navbar burger
      if (t.closest('[data-burger]')) { TC.$('.nav').classList.toggle('open'); return; }
      // dropdowns
      const btn = t.closest('[data-dd-btn]');
      TC.$$('[data-dd].open').forEach(d => { if (!btn || d !== btn.closest('[data-dd]')) d.classList.remove('open'); });
      if (btn) { btn.closest('[data-dd]').classList.toggle('open'); return; }
      // favorites
      const fav = t.closest('[data-fav]');
      if (fav) {
        e.preventDefault();
        const on = TC.toggleFav(fav.dataset.fav);
        fav.classList.toggle('on', on);
        TC.toast(on ? 'Added to favorites' : 'Removed from favorites');
      }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        TC.$$('[data-dd].open').forEach(d => d.classList.remove('open'));
        const sb = TC.$('.sidebar'); if (sb) sb.classList.remove('open');
        const sc = TC.$('.scrim'); if (sc) sc.classList.remove('show');
      }
    });

    syncFavorites();
    if (typeof TC.page === 'function') TC.page(document.body.dataset.page);
  }

  /** a student's saved tutors live in the database; mirror them into localStorage so the hearts show the right state on every device */
  async function syncFavorites() {
    try {
      if (!window.API || !API.token.get() || TC.role() !== 'student' || !(await API.ping())) return;
      const r = await API.tutors.favorites();
      localStorage.setItem('tc_favs', JSON.stringify((r.tutors || []).map(t => String(t.id))));
      TC.$$('[data-fav]').forEach(b => b.classList.toggle('on', (r.tutors || []).some(t => String(t.id) === String(b.dataset.fav))));
    } catch (e) { /* ignore */ }
  }
  document.addEventListener('DOMContentLoaded', init);
})();
