/* WedPilot – shell: routing, navigation, onboarding, search, notifications, settings, demo data */
(function () {
  var S = WP.S;
  var view = document.getElementById('view');

  /* ---------- routing ---------- */
  WP.route = function () {
    var h = (location.hash || '').replace(/^#/, '') || 'dashboard';
    var m;
    if ((m = h.match(/^w-([a-z0-9]+)(?:-([a-z]+))?$/))) return { name: 'wedding', id: m[1], tab: m[2] || 'overview' };
    if ((m = h.match(/^portal-([a-z0-9]+)$/))) return { name: 'portal', id: m[1] };
    return { name: h };
  };
  WP.go = function (h) { if (location.hash !== '#' + h) location.hash = h; else render(); };

  var NAV = [
    { h: 'dashboard', l: 'Dashboard', i: 'dashboard' },
    { h: 'weddings', l: 'Weddings', i: 'rings' },
    { h: 'tasks', l: 'All tasks', i: 'tasks' },
    { h: 'calendar', l: 'Calendar', i: 'calendar' },
    { h: 'vendors', l: 'Vendors', i: 'vendors', p: 'vendors' },
    { sep: 'Organization' },
    { h: 'team', l: 'Team & roles', i: 'team' },
    { h: 'templates', l: 'Checklist templates', i: 'templates' },
    { h: 'reports', l: 'Reports', i: 'reports', p: 'reports' },
    { h: 'settings', l: 'Settings', i: 'settings' }
  ];
  function renderNav() {
    var r = WP.route();
    var cur = r.name === 'wedding' ? 'weddings' : r.name;
    var internal = WP.can('workspace');
    document.getElementById('nav').innerHTML = !internal ? clientNav() : NAV.filter(function (n) { return !n.p || WP.can(n.p) || n.p === 'vendors'; }).map(function (n) {
      if (n.sep) return '<div class="sep">' + esc(n.sep) + '</div>';
      return '<a href="#' + n.h + '" class="' + (cur === n.h ? 'on' : '') + '">' + WP.icon(n.i) + esc(n.l) + '</a>';
    }).join('');
    document.getElementById('orgName').textContent = (S.org && S.org.name) || '';
    var plan = S.org && WP.C.plans.find(function (p) { return p.id === S.org.plan; });
    var foot = document.getElementById('sideFoot');
    foot.textContent = plan ? plan.name + ' plan' : '';
    if (WP.isWP) foot.innerHTML += (plan ? '<br>' : '') + (S.isOwner || S.canEdit ? '<a href="' + esc(window.WEDPILOT_WP.adminUrl) + '">WP Admin</a> · ' : '') + '<a href="' + esc(window.WEDPILOT_WP.logout) + '">Log out</a>';
    var meEl = document.getElementById('me');
    var nm = WP.myName();
    meEl.innerHTML = S.me.id ? WP.avatar(nm) + '<span class="nm">' + esc(nm) + '<br><span class="mute small" style="font-weight:500">' + esc(WP.myRole()) + '</span></span>' : '';
  }
  function clientNav() {
    var ws = WP.visibleWeddings();
    return '<div class="sep">Your wedding</div>' + ws.map(function (w) {
      return '<a href="#portal-' + w.id + '" class="on">' + WP.icon('rings') + esc(WP.weddingTitle(w)) + '</a>';
    }).join('');
  }

  /* ---------- render with focus/value preservation ---------- */
  function snapshotFields(root) {
    var a = document.activeElement, st = { vals: {} };
    root.querySelectorAll('input[id],textarea[id],select[id]').forEach(function (i) {
      if (i.type === 'file') return;
      st.vals[i.id] = (i.type === 'checkbox' || i.type === 'radio') ? i.checked : i.value;
    });
    if (a && a.id && root.contains(a)) { st.focus = a.id; try { st.s = a.selectionStart; st.e = a.selectionEnd; } catch (e) {} }
    return st;
  }
  function restoreFields(root, st, keepVals) {
    if (keepVals) Object.keys(st.vals).forEach(function (id) {
      var i = root.querySelector('#' + CSS.escape(id));
      if (!i || i.dataset.live === '1') return;
      if (i.type === 'checkbox' || i.type === 'radio') return;
      if (i.tagName === 'TEXTAREA' || (i.type === 'text' && i.dataset.keep)) i.value = st.vals[id];
    });
    if (st.focus) {
      var f = root.querySelector('#' + CSS.escape(st.focus));
      if (f) { f.focus({ preventScroll: true }); try { if (st.s != null) f.setSelectionRange(st.s, st.e); } catch (e) {} }
    }
  }
  WP.paint = function (root, html, bind) {
    var st = snapshotFields(root);
    root.innerHTML = html;
    if (bind) bind(root);
    restoreFields(root, st, true);
  };

  function render() {
    if (WP.dragging) { WP.renderAfterDrag = true; return; }
    renderNav();
    if (!S.ready) return;
    if (S.noDb) {
      view.innerHTML = '<div class="card onb"><h1>WedPilot</h1><p>' + WP.t('Sign in to claude.ai to open your wedding planning workspace. Your data is stored securely and only people you share WedPilot with can see it.', 'Log in to WordPress with an account that has WedPilot access to open your wedding planning workspace.') + '</p></div>';
      return;
    }
    if (!WP.allLoaded()) {
      view.innerHTML = '<div class="loading-screen"><div class="spinner"></div><p>' + (S.offline ? 'Still connecting to your workspace. Your data will appear as soon as it loads.' : 'Loading your workspace…') + '</p></div>';
      return;
    }
    if (!S.org) { onboarding(); return; }
    var r = WP.route();
    if (!WP.can('workspace') && r.name !== 'portal') {
      var ws = WP.visibleWeddings();
      if (ws.length) { location.replace('#portal-' + ws[0].id); return; }
      view.innerHTML = '<div class="card onb"><h1>Welcome</h1><p>Your planner has not shared a wedding with you yet. Ask them to add you to your wedding’s team in WedPilot.</p></div>';
      return;
    }
    var fn = WP.views[r.name] || WP.views.dashboard;
    try { fn(view, r); }
    catch (e) {
      console.error(e);
      view.innerHTML = '<div class="card"><h2>Something went wrong</h2><p class="mute">' + esc(e.message) + '</p><button class="btn" onclick="location.hash=\'dashboard\'">Back to dashboard</button></div>';
    }
    if (WP.topModal() && WP.topModal().refresh) WP.topModal().refresh();
    renderBell();
  }
  WP.render = render;
  WP.onChange(render);
  addEventListener('hashchange', function () {
    document.body.classList.remove('nav-open');
    window.scrollTo(0, 0);
    render();
  });
  document.getElementById('menuBtn').onclick = function () { document.body.classList.toggle('nav-open'); };
  document.getElementById('scrim').onclick = function () { document.body.classList.remove('nav-open'); };

  /* ---------- onboarding / organization setup ---------- */
  function onboarding() {
    if (S.readOnly) {
      view.innerHTML = '<div class="card onb"><h1>WedPilot</h1><p>This workspace has not been set up yet. Ask its owner to finish organization setup.</p></div>';
      return;
    }
    if (view.querySelector('#onbForm')) return;
    view.innerHTML = '<div class="card onb"><h1>Welcome to WedPilot</h1><p class="mute">Set up your wedding planning company. You can change all of this later in Settings.</p>' +
      '<form id="onbForm" class="grid-form" style="margin-top:18px" novalidate>' +
      '<label class="f req wide"><span>Company name</span><input id="o_name" name="name" type="text" required placeholder="e.g. Shubh Vivah Weddings"><span class="err-msg" data-err="name"></span></label>' +
      '<label class="f req"><span>Your name</span><input id="o_me" name="me" type="text" required value="' + esc(S.me.name || '') + '"><span class="err-msg" data-err="me"></span></label>' +
      '<label class="f"><span>Currency</span><select id="o_cur" name="currency">' + WP.C.currencies.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span>City</span><input id="o_city" name="city" type="text"></label>' +
      '<label class="f"><span>Phone</span><input id="o_phone" name="phone" type="tel"></label>' +
      '<label class="chk wide"><input type="checkbox" id="o_demo" name="demo" checked> Add sample weddings, vendors and guests so I can try everything</label>' +
      '<div class="wide row"><button class="btn pri" type="submit">Create workspace</button></div></form></div>';
    var form = view.querySelector('#onbForm');
    form.onsubmit = async function (e) {
      e.preventDefault();
      var fields = [{ k: 'name', l: 'Company name', req: 1 }, { k: 'me', l: 'Your name', req: 1 }, { k: 'currency', t: 'select' }, { k: 'city' }, { k: 'phone', t: 'tel', l: 'Phone' }, { k: 'demo', t: 'checkbox' }];
      var v = WP.readForm(form, fields);
      if (!WP.validate(form, fields, v)) return;
      var b = form.querySelector('button[type=submit]'); b.disabled = true; b.textContent = 'Setting up…';
      try {
        var memberId = WP.uid();
        await WP.save('team', memberId, { name: v.me, role: 'Super Admin', userId: S.me.id || null, email: S.me.email || '', active: true }, { silent: true });
        await WP.save('settings', 'org', { name: v.name, currency: v.currency || 'INR', city: v.city, phone: v.phone, plan: 'business', reminders: [7, 3, 1], ownerMemberId: memberId }, { label: 'Organization setup' });
        if (v.demo) await WP.loadDemo(memberId);
        location.hash = 'dashboard';
        WP.toast('Your workspace is ready', 'ok');
      } catch (err) {
        WP.toast(err.message, 'bad'); b.disabled = false; b.textContent = 'Create workspace';
      }
    };
  }

  /* ---------- global search ---------- */
  var gs = document.getElementById('gsearch'), gr = document.getElementById('gresults');
  gs.addEventListener('input', function () {
    var q = gs.value.trim().toLowerCase();
    if (q.length < 2) { gr.hidden = true; return; }
    var hit = function (o, keys) { return keys.some(function (k) { return String(o[k] || '').toLowerCase().indexOf(q) >= 0; }); };
    var groups = [];
    var add = function (label, items, f) { if (items.length) groups.push('<div class="grp">' + label + '</div>' + items.slice(0, 6).map(f).join('')); };
    var wIds = WP.visibleWeddingIds();
    add('Weddings', WP.visibleWeddings().filter(function (w) { return hit(w, ['name', 'bride', 'groom', 'venue', 'city']); }), function (w) {
      return '<a href="#w-' + w.id + '"><div><b>' + esc(WP.weddingTitle(w)) + '</b><div class="small mute">' + esc(WP.fmtDate(w.date)) + ' · ' + esc(w.city || '') + '</div></div></a>';
    });
    add('Tasks', WP.inScope(S.data.tasks).filter(function (t) { return hit(t, ['title', 'description', 'category']); }), function (t) {
      return '<a href="#w-' + t.weddingId + '-tasks" data-task="' + esc(t.id) + '"><div><b>' + esc(t.title) + '</b><div class="small mute">' + esc(WP.weddingTitle(WP.get('weddings', t.weddingId))) + ' · ' + esc(t.status) + '</div></div></a>';
    });
    add('Events', WP.inScope(S.data.events).filter(function (e) { return hit(e, ['name', 'venue', 'theme']); }), function (e) {
      return '<a href="#w-' + e.weddingId + '-events"><div><b>' + esc(e.name) + '</b><div class="small mute">' + esc(WP.fmtDate(e.date)) + ' · ' + esc(WP.weddingTitle(WP.get('weddings', e.weddingId))) + '</div></div></a>';
    });
    if (WP.can('vendors') || WP.can('workspace')) add('Vendors', S.data.vendors.filter(function (v) { return hit(v, ['name', 'company', 'contact', 'category', 'services', 'phone']); }), function (v) {
      return '<a href="#vendors" data-vendor="' + esc(v.id) + '"><div><b>' + esc(v.name) + '</b><div class="small mute">' + esc(v.category || '') + ' · ' + esc(v.phone || '') + '</div></div></a>';
    });
    add('Guests', WP.inScope(S.data.guests).filter(function (g) { return hit(g, ['name', 'phone', 'email', 'group']); }), function (g) {
      return '<a href="#w-' + g.weddingId + '-guests"><div><b>' + esc(g.name) + '</b><div class="small mute">' + esc(g.group || '') + ' · ' + esc(g.rsvp || '') + '</div></div></a>';
    });
    add('Documents', WP.inScope(S.data.documents).filter(function (d) { return hit(d, ['name', 'folder']); }), function (d) {
      return '<a href="#w-' + d.weddingId + '-documents"><div><b>' + esc(d.name) + '</b><div class="small mute">' + esc(d.folder || '') + '</div></div></a>';
    });
    add('Team', S.data.team.filter(function (m) { return hit(m, ['name', 'email', 'role']); }), function (m) {
      return '<a href="#team"><div><b>' + esc(m.name) + '</b><div class="small mute">' + esc(m.role || '') + '</div></div></a>';
    });
    gr.innerHTML = groups.join('') || '<div class="empty">No results for “' + esc(gs.value) + '”</div>';
    gr.hidden = false;
  });
  gr.addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a) return;
    gr.hidden = true; gs.value = '';
    if (a.dataset.task) setTimeout(function () { WP.openTask(a.dataset.task); }, 50);
    if (a.dataset.vendor) setTimeout(function () { WP.openVendor(a.dataset.vendor); }, 50);
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.search')) gr.hidden = true;
    if (!e.target.closest('#bellPop') && !e.target.closest('#bellBtn')) document.getElementById('bellPop').hidden = true;
  });
  gs.addEventListener('keydown', function (e) { if (e.key === 'Escape') { gr.hidden = true; gs.blur(); } });

  /* ---------- notifications (computed live from your data) ---------- */
  WP.notifications = function () {
    var out = [], today = WP.today(), m = WP.myMember();
    var dayTs = WP.parse(today).getTime();
    var reminders = (S.org && S.org.reminders) || [7, 3, 1];
    var admin = WP.can('allWeddings');
    var mine = function (t) { return m && (t.assignees || []).indexOf(m.id) >= 0; };
    var tasks = WP.inScope(S.data.tasks).filter(function (t) { return admin || mine(t); });
    var wname = function (id) { return WP.weddingTitle(WP.get('weddings', id)); };
    if (m) S.data.tasks.forEach(function (t) {
      if (mine(t) && t.createdBy && t.createdBy !== S.me.id && t.createdAt > Date.now() - 7 * 864e5)
        out.push({ ts: t.createdAt, kind: 'New task assigned', text: t.title, sub: wname(t.weddingId), task: t.id });
    });
    tasks.forEach(function (t) {
      if (!WP.isOpen(t)) return;
      if (WP.isOverdue(t)) out.push({ ts: dayTs, kind: 'Overdue task', tone: 'bad', text: t.title, sub: 'Was due ' + WP.fmtShort(t.due) + ' · ' + wname(t.weddingId), task: t.id });
      else if (t.due) {
        var d = WP.daysBetween(today, t.due);
        if (d === 0) out.push({ ts: dayTs, kind: 'Due today', tone: 'warn', text: t.title, sub: wname(t.weddingId), task: t.id });
        else if (reminders.indexOf(d) >= 0) out.push({ ts: dayTs, kind: 'Due in ' + d + ' day' + (d > 1 ? 's' : ''), text: t.title, sub: wname(t.weddingId), task: t.id });
      }
      if (t.remindOn && t.remindOn === today) out.push({ ts: dayTs, kind: 'Reminder', tone: 'warn', text: t.title, sub: wname(t.weddingId), task: t.id });
      (t.comments || []).forEach(function (c) {
        if (c.by !== S.me.id && c.at > Date.now() - 3 * 864e5) out.push({ ts: c.at, kind: 'New comment', text: t.title, sub: WP.userName(c.by) + ': ' + String(c.text).slice(0, 60), task: t.id });
      });
    });
    WP.inScope(S.data.tasks).forEach(function (t) {
      if (t.status === 'Completed' && t.completedAt > Date.now() - 2 * 864e5 && t.completedBy !== S.me.id && (admin || mine(t)))
        out.push({ ts: t.completedAt, kind: 'Task completed', tone: 'ok', text: t.title, sub: wname(t.weddingId), task: t.id });
    });
    if (WP.can('finance')) WP.inScope(S.data.bookings).forEach(function (b) {
      if (b.status === 'Cancelled' || !b.dueDate || WP.bookingRemaining(b) <= 0) return;
      var d = WP.daysBetween(today, b.dueDate);
      if (d <= 7) {
        var v = WP.get('vendors', b.vendorId);
        out.push({ ts: dayTs, kind: d < 0 ? 'Vendor payment overdue' : 'Vendor payment due', tone: d < 0 ? 'bad' : 'warn', text: (v ? v.name : 'Vendor') + ' · ' + WP.money(WP.bookingRemaining(b)), sub: WP.countdown(b.dueDate) + ' · ' + wname(b.weddingId), href: '#w-' + b.weddingId + '-vendors' });
      }
    });
    WP.inScope(S.data.events).forEach(function (e) {
      var d = WP.daysBetween(today, e.date);
      if (d != null && d >= 0 && d <= 7) out.push({ ts: dayTs, kind: 'Event approaching', tone: 'info', text: e.name, sub: WP.countdown(e.date) + ' · ' + wname(e.weddingId), href: '#w-' + e.weddingId + '-events' });
    });
    WP.inScope(S.data.approvals).forEach(function (a) {
      if (a.status === 'Pending') out.push({ ts: a.createdAt || dayTs, kind: 'Client approval pending', tone: 'warn', text: a.title, sub: wname(a.weddingId), href: '#w-' + a.weddingId + '-portal' });
      else if (a.respondedAt > Date.now() - 3 * 864e5) out.push({ ts: a.respondedAt, kind: 'Client ' + a.status.toLowerCase(), tone: a.status === 'Approved' ? 'ok' : 'bad', text: a.title, sub: wname(a.weddingId), href: '#w-' + a.weddingId + '-portal' });
    });
    return out.sort(function (a, b) { return b.ts - a.ts; });
  };
  function renderBell() {
    if (!S.org || !WP.can('workspace')) { document.getElementById('bellBtn').hidden = true; return; }
    document.getElementById('bellBtn').hidden = false;
    var list = WP.notifications(), seen = S.userState.notifSeen || 0;
    var unread = list.filter(function (n) { return n.ts > seen; }).length;
    var b = document.getElementById('bellCount');
    b.hidden = !unread; b.textContent = unread > 99 ? '99+' : unread;
    var pop = document.getElementById('bellPop');
    if (!pop.hidden) paintBell(list, seen);
  }
  function paintBell(list, seen) {
    var pop = document.getElementById('bellPop');
    pop.innerHTML = '<div class="hd" style="padding:12px 14px 6px"><h3>Notifications</h3><button class="btn sm ghost" id="markRead">Mark all read</button></div>' +
      (list.length ? list.slice(0, 40).map(function (n, i) {
        return '<button class="it" data-n="' + i + '"><span class="dot" style="margin-top:7px;background:' + (n.ts > seen ? 'var(--pri)' : 'transparent') + '"></span><div><div>' + WP.pill(n.kind, n.tone || '') + '</div><b style="font-size:14px">' + esc(n.text) + '</b><div class="small mute">' + esc(n.sub || '') + '</div></div></button>';
      }).join('') : '<div class="empty">You are all caught up.</div>');
    pop.querySelector('#markRead').onclick = function () { WP.saveUserState({ notifSeen: Date.now() }); };
    pop.querySelectorAll('[data-n]').forEach(function (el) {
      el.onclick = function () {
        var n = list[+el.dataset.n]; pop.hidden = true;
        if (n.task) WP.openTask(n.task); else if (n.href) location.hash = n.href.slice(1);
      };
    });
  }
  document.getElementById('bellBtn').onclick = function () {
    var pop = document.getElementById('bellPop');
    pop.hidden = !pop.hidden;
    if (!pop.hidden) paintBell(WP.notifications(), S.userState.notifSeen || 0);
  };

  /* ---------- settings ---------- */
  WP.views.settings = function (root) {
    var o = S.org || {};
    var plan = WP.C.plans.find(function (p) { return p.id === o.plan; }) || WP.C.plans[3];
    var canSet = WP.can('settings');
    var counts = WP.COLS.filter(function (c) { return c !== 'settings'; }).map(function (c) { return [c, S.data[c].length]; });
    var demoCount = WP.COLS.reduce(function (s, c) { return s + S.data[c].filter(function (x) { return x.demo; }).length; }, 0);
    WP.paint(root,
      '<div class="page-hd"><div><h1>Settings</h1><p>Organization profile, plan, reminders and data.</p></div></div>' +
      (!canSet ? '<div class="notice">Only Super Admins and Business Admins can change organization settings.</div>' : '') +
      '<div class="grid g2">' +
      '<div class="card"><div class="hd"><h2>Organization</h2>' + (canSet ? '<button class="btn sm" id="editOrg">Edit</button>' : '') + '</div><dl class="kv">' +
      '<dt>Name</dt><dd>' + esc(o.name) + '</dd><dt>Currency</dt><dd>' + esc(o.currency || 'INR') + '</dd><dt>City</dt><dd>' + esc(o.city || '—') + '</dd><dt>Phone</dt><dd>' + esc(o.phone || '—') + '</dd><dt>Email</dt><dd>' + esc(o.email || '—') + '</dd></dl></div>' +
      '<div class="card"><div class="hd"><h2>Reminders</h2>' + (canSet ? '<button class="btn sm" id="editRem">Edit</button>' : '') + '</div><p class="mute small" style="margin-top:0">In-app notifications fire on these days before a task is due. Each task can also have its own custom reminder date.</p><div class="chips">' +
      ((o.reminders || [7, 3, 1]).map(function (d) { return '<span class="pill pri">' + d + ' day' + (d > 1 ? 's' : '') + ' before</span>'; }).join('')) + '</div>' +
      '<p class="small mute">Email and WhatsApp delivery go through official provider APIs (for example an email service and the WhatsApp Business Cloud API) and need a server. They are part of the Next.js + Supabase build, where a background job sends the same notifications listed in the bell.</p></div>' +
      '</div>' +
      '<div class="card" style="margin-top:16px"><div class="hd"><h2>Subscription plan</h2><span class="mute small">Billing is not connected yet. Choosing a plan sets the limits below.</span></div><div class="grid g4">' +
      WP.C.plans.map(function (p) {
        return '<div class="plan ' + (p.id === plan.id ? 'on' : '') + '"><b>' + esc(p.name) + '</b><div class="pr">' + (p.price ? WP.money(p.price, 'INR') + '<span class="small mute">/mo</span>' : 'Free') + '</div><div class="small mute">' +
          (p.weddings === Infinity ? 'Unlimited' : p.weddings) + ' active weddings<br>' + (p.members === Infinity ? 'Unlimited' : p.members) + ' team members<br>' + p.storage + ' storage</div>' +
          (canSet && p.id !== plan.id ? '<button class="btn sm" data-plan="' + p.id + '">Switch</button>' : p.id === plan.id ? '<span class="pill ok">Current</span>' : '') + '</div>';
      }).join('') + '</div></div>' +
      '<div class="grid g2" style="margin-top:16px">' +
      '<div class="card"><h2>Sample data</h2><p class="mute small">Sample weddings, vendors, guests and tasks let you try every feature. They are marked as samples and can be removed in one click without touching your real data.</p><div class="row">' +
      (canSet ? '<button class="btn" id="loadDemo">Add sample data</button><button class="btn danger" id="clearDemo"' + (demoCount ? '' : ' disabled') + '>Remove sample data (' + demoCount + ')</button>' : '') + '</div></div>' +
      '<div class="card"><h2>Data in this workspace</h2><div class="chips">' + counts.map(function (c) { return '<span class="pill">' + esc(c[0]) + ': ' + c[1] + '</span>'; }).join('') + '</div>' +
      '<p class="small mute">Everything is stored in WedPilot’s shared database and syncs live to everyone on your team. ' + WP.t('Access follows the sharing settings of this app on claude.ai.', 'Access follows WordPress user roles: WedPilot Team for staff, WedPilot Client for couples.') + '</p></div></div>',
      function (r) {
        var eo = r.querySelector('#editOrg');
        if (eo) eo.onclick = function () {
          WP.openForm({ title: 'Organization', values: o, fields: [{ k: 'name', l: 'Company name', req: 1 }, { k: 'currency', l: 'Currency', t: 'select', o: WP.C.currencies, blank: false }, { k: 'city', l: 'City' }, { k: 'phone', l: 'Phone', t: 'tel' }, { k: 'email', l: 'Email', t: 'email' }, { k: 'address', l: 'Address', t: 'textarea', wide: 1 }],
            onSave: function (v) { return WP.save('settings', 'org', v, { label: 'Organization settings' }); } });
        };
        var er = r.querySelector('#editRem');
        if (er) er.onclick = function () {
          WP.openForm({ title: 'Reminder days', values: { days: (o.reminders || [7, 3, 1]).join(', ') }, fields: [{ k: 'days', l: 'Days before due date (comma separated)', req: 1, wide: 1, ph: '7, 3, 1' }],
            validate: function (v) { return v.days.split(',').every(function (x) { return /^\s*\d+\s*$/.test(x); }) ? null : { days: 'Use whole numbers separated by commas' }; },
            onSave: function (v) { return WP.save('settings', 'org', { reminders: v.days.split(',').map(function (x) { return parseInt(x, 10); }).filter(function (x) { return x > 0; }) }, { label: 'Reminder settings' }); } });
        };
        r.querySelectorAll('[data-plan]').forEach(function (b) {
          b.onclick = async function () {
            var p = WP.C.plans.find(function (x) { return x.id === b.dataset.plan; });
            var active = S.data.weddings.filter(function (w) { return w.status !== 'Completed' && w.status !== 'Cancelled'; }).length;
            if (active > p.weddings) { WP.toast('You have ' + active + ' active weddings; the ' + p.name + ' plan allows ' + p.weddings + '.', 'bad'); return; }
            try { await WP.save('settings', 'org', { plan: p.id }, { label: 'Plan changed to ' + p.name }); WP.toast('Plan set to ' + p.name, 'ok'); } catch (e) { WP.toast(e.message, 'bad'); }
          };
        });
        var ld = r.querySelector('#loadDemo');
        if (ld) ld.onclick = async function () { ld.disabled = true; try { await WP.loadDemo(); WP.toast('Sample data added', 'ok'); } catch (e) { WP.toast(e.message, 'bad'); } ld.disabled = false; };
        var cd = r.querySelector('#clearDemo');
        if (cd) cd.onclick = async function () {
          if (!(await WP.confirm('Remove sample data?', 'This deletes the ' + demoCount + ' sample records. Your own data stays.', 'Remove'))) return;
          cd.disabled = true;
          var jobs = [];
          WP.COLS.forEach(function (c) { S.data[c].forEach(function (x) { if (x.demo) jobs.push([c, x.id]); }); });
          await runBatched(jobs, function (j) { return WP.remove(j[0], j[1], { silent: true }); }, 'Removing');
          WP.toast('Sample data removed', 'ok');
        };
      });
  };
  WP.planLimit = function () {
    var p = WP.C.plans.find(function (x) { return x.id === (S.org && S.org.plan); }) || WP.C.plans[3];
    return p;
  };

  async function runBatched(jobs, fn, label) {
    var done = 0, n = 8, fails = 0;
    for (var i = 0; i < jobs.length; i += n) {
      await Promise.all(jobs.slice(i, i + n).map(function (j) { return fn(j).catch(function () { fails++; }); }));
      done = Math.min(jobs.length, i + n);
      if (jobs.length > n) WP.toast(label + '… ' + done + ' of ' + jobs.length, null, 'batch');
      await new Promise(function (r) { setTimeout(r, 120); });
    }
    if (fails) WP.toast(fails + ' items could not be saved. Try again.', 'bad');
  }
  WP.runBatched = runBatched;

  /* ---------- sample data (written only when the user asks) ---------- */
  WP.loadDemo = async function (meMemberId) {
    var T = WP.today(), D = function (n) { return WP.addDays(T, n); };
    var jobs = [];
    var put = function (col, body) { var id = WP.uid() + Math.random().toString(36).slice(2, 5); body.demo = true; jobs.push([col, id, body]); return id; };
    var me = meMemberId || (WP.myMember() && WP.myMember().id);
    var team = [
      ['Neha Kapoor', 'Wedding Planner'], ['Vikram Shah', 'Project Manager'], ['Ritu Malhotra', 'Event Coordinator'],
      ['Aman Verma', 'Team Member'], ['Sana Qureshi', 'Team Member'], ['Karan Mehta', 'Event Coordinator']
    ].map(function (t) { return put('team', { name: t[0], role: t[1], email: t[0].split(' ')[0].toLowerCase() + '@example.com', phone: '+91 98' + Math.floor(10000000 + Math.random() * 89999999), active: true }); });
    var tm = me ? [me].concat(team) : team;
    var vendorsSpec = [
      ['The Leela Palace Lawns', 'Venue', 'Banquet & lawns', 'Rajesh Nair'], ['Petals & Drapes', 'Decorator', 'Stage, mandap, floral', 'Sunita Rao'], ['Royal Rasoi Caterers', 'Caterer', 'North & South Indian buffet', 'Harish Gupta'],
      ['Frame Story Studio', 'Photographer', 'Candid & traditional', 'Ishaan Bose'], ['Reel Moments Films', 'Videographer', 'Cinematic films, drone', 'Farhan Ali'], ['Glam by Tanya', 'Makeup Artist', 'Bridal HD makeup', 'Tanya Arora'],
      ['DJ Sonic Beats', 'DJ', 'Sangeet & reception DJ', 'Rohit D’Souza'], ['Luxe Wheels', 'Transportation', 'Vintage cars, coaches', 'Manpreet Singh'], ['Hotel Grand Regency', 'Hotel', 'Guest rooms block', 'Anita Pillai'],
      ['InkWell Invites', 'Invitation Designer', 'Printed & e-invites', 'Pooja Jain'], ['Bloom Florists', 'Florist', 'Fresh flowers', 'Leela Menon'], ['Bright Lights Sound Co', 'Lighting & Sound', 'Truss, lights, PA', 'Deepak Yadav']
    ];
    var vendors = vendorsSpec.map(function (v, i) {
      return put('vendors', { name: v[0], company: v[0] + ' Pvt Ltd', contact: v[3], phone: '+91 99' + (20000000 + i * 1234567), email: 'hello@' + v[0].toLowerCase().replace(/[^a-z]/g, '').slice(0, 14) + '.example', category: v[1], services: v[2], pricing: 'On request', paymentTerms: '30% advance, balance 7 days before event', address: 'Mumbai', rating: 4 + (i % 2) });
    });
    var weddings = [
      { name: 'Ananya & Rohan', bride: 'Ananya Iyer', groom: 'Rohan Desai', date: D(52), end: D(54), venue: 'The Leela Palace Lawns', city: 'Mumbai', budget: 4500000, guests: 450, theme: 'Royal Ivory & Gold', status: 'In Progress', mi: [0, 1, 2, 3], prog: 0.55 },
      { name: 'Priya & Arjun', bride: 'Priya Sharma', groom: 'Arjun Khanna', date: D(190), end: D(191), venue: 'Umaid Heritage Fort', city: 'Udaipur', budget: 8000000, guests: 300, theme: 'Rajasthani Pastel', status: 'Planning', mi: [0, 2, 4, 5], prog: 0.15 },
      { name: 'Meera & Kabir', bride: 'Meera Joshi', groom: 'Kabir Malik', date: D(-24), end: D(-23), venue: 'Sea Breeze Resort', city: 'Goa', budget: 3000000, guests: 220, theme: 'Beach Boho', status: 'Completed', mi: [1, 3, 4], prog: 1 }
    ];
    weddings.forEach(function (w, wi) {
      var ids = w.mi.map(function (i) { return tm[i]; }).filter(Boolean);
      var wid = put('weddings', {
        name: w.name, bride: w.bride, groom: w.groom, brideContact: '+91 98200 1' + wi + '234', groomContact: '+91 98200 5' + wi + '678', familyContacts: 'Bride’s father: +91 98111 0' + wi + '111\nGroom’s mother: +91 98222 0' + wi + '222',
        date: w.date, endDate: w.end, venue: w.venue, city: w.city, budget: w.budget, guestCount: w.guests, theme: w.theme, plannerId: tm[0], status: w.status,
        instructions: 'Vegetarian menu only for the main ceremony. Grandparents need step-free seating.', memberIds: ids,
        catBudgets: { Venue: w.budget * 0.25, Decoration: w.budget * 0.15, Catering: w.budget * 0.25, Photography: w.budget * 0.07, Videography: w.budget * 0.05, Makeup: w.budget * 0.03, Clothing: w.budget * 0.06, Entertainment: w.budget * 0.04, Accommodation: w.budget * 0.05, Transportation: w.budget * 0.02, Invitations: w.budget * 0.01, Gifts: w.budget * 0.01, Miscellaneous: w.budget * 0.01 },
        portal: { showBudget: wi === 0, showVendors: true }
      });
      w.id = wid;
      var fnNames = wi === 2 ? ['Haldi', 'Wedding Ceremony', 'Reception'] : ['Mehendi', 'Haldi', 'Sangeet', 'Wedding Ceremony', 'Reception'];
      var evIds = {};
      fnNames.forEach(function (fn, k) {
        var dd = k < fnNames.length - 2 ? WP.addDays(w.date, -(fnNames.length - 2 - k)) : (k === fnNames.length - 1 ? w.end : w.date);
        evIds[fn] = put('events', { weddingId: wid, name: fn, date: dd, start: fn === 'Wedding Ceremony' ? '18:00' : fn === 'Haldi' ? '10:00' : '19:00', end: fn === 'Haldi' ? '13:00' : '23:30', venue: w.venue, address: w.city, expectedGuests: Math.round(w.guests * (fn === 'Reception' || fn === 'Wedding Ceremony' ? 1 : 0.5)), budget: Math.round(w.budget * 0.08), theme: fn === 'Haldi' ? 'Marigold yellow' : fn === 'Mehendi' ? 'Green & pink boho' : w.theme, dressCode: fn === 'Sangeet' ? 'Indo-western glam' : 'Traditional', coordinatorId: ids[k % ids.length], description: fn + ' for ' + w.name + '.' });
      });
      // tasks from the complete template
      var tpl = WP.SYSTEM_TEMPLATES[0].tasks;
      tpl.forEach(function (t, k) {
        var due = WP.addDays(w.date, WP.phaseOffset(t.phase));
        var status;
        if (w.prog === 1) status = 'Completed';
        else if (due < T) status = k % 9 === 0 ? 'In Progress' : 'Completed';
        else if (WP.daysBetween(T, due) < 40) status = ['In Progress', 'Not Started', 'Pending Approval'][k % 3];
        else status = 'Not Started';
        if (w.prog < 0.5 && due < T && k % 4 === 0) status = 'In Progress';
        var evId = /Wedding day/.test(WP.phaseName(t.phase)) ? evIds['Wedding Ceremony'] : (/[Mm]akeup|[Bb]ridal/.test(t.title) ? evIds['Wedding Ceremony'] : null);
        var subs = k % 5 === 0 ? [{ id: 's1', title: 'Collect 3 quotes', done: status !== 'Not Started' }, { id: 's2', title: 'Share options with client', done: status === 'Completed' }, { id: 's3', title: 'Confirm and pay advance', done: status === 'Completed' }] : [];
        put('tasks', { weddingId: wid, eventId: evId || null, title: t.title, description: '', category: t.category, priority: t.priority, status: status, assignees: [ids[k % ids.length]], start: WP.addDays(due, -14), due: due, subtasks: subs, comments: k % 11 === 0 ? [{ id: 'c1', text: 'Client prefers options under budget. Shortlisting today.', by: null, byName: 'Neha Kapoor', at: Date.now() - 864e5 }] : [], recurrence: 'None', phase: t.phase, clientVisible: k % 4 === 0, completedAt: status === 'Completed' ? Date.now() - (k % 20) * 864e5 : null });
      });
      // vendor bookings + payments
      [0, 1, 2, 3, 4, 5, 6, 7].forEach(function (vi, k) {
        if (wi === 1 && k > 4) return;
        var amt = Math.round(w.budget * [0.22, 0.14, 0.22, 0.06, 0.05, 0.025, 0.03, 0.015][k] / 1000) * 1000;
        var adv = Math.round(amt * 0.3 / 1000) * 1000;
        var bid = put('bookings', { vendorId: vendors[vi], weddingId: wid, eventId: k === 6 ? evIds['Sangeet'] || null : null, amount: amt, advance: adv, dueDate: wi === 2 ? D(-30) : WP.addDays(w.date, k < 3 ? -20 : -7), status: wi === 2 ? 'Completed' : k < 5 ? 'Confirmed' : 'Booked', notes: '' });
        if (wi === 2) put('payments', { bookingId: bid, weddingId: wid, vendorId: vendors[vi], amount: amt - adv, date: D(-20), method: 'Bank Transfer', note: 'Final settlement' });
        else if (k < 3 && wi === 0) put('payments', { bookingId: bid, weddingId: wid, vendorId: vendors[vi], amount: Math.round(amt * 0.3 / 1000) * 1000, date: D(-10 - k), method: 'UPI', note: 'Second instalment' });
      });
      // expenses
      [['Bridal lehenga', 'Clothing', 0.04], ['Groom sherwani', 'Clothing', 0.015], ['Return gifts & hampers', 'Gifts', 0.012], ['Mandap flowers (extra)', 'Decoration', 0.01], ['Pandit dakshina', 'Miscellaneous', 0.003]].forEach(function (e, k) {
        var est = Math.round(w.budget * e[2]);
        var act = wi === 1 ? 0 : Math.round(est * (k % 2 ? 1.08 : 0.95));
        put('expenses', { weddingId: wid, item: e[0], category: e[1], estimated: est, actual: act, paid: wi === 2 ? act : Math.round(act * 0.5), dueDate: WP.addDays(w.date, -10), notes: '' });
      });
      // guests
      var fams = ['Iyer family', 'Desai family', 'College friends', 'Office colleagues', 'Sharma family', 'Neighbours'];
      var first = ['Aarav', 'Diya', 'Kabir', 'Isha', 'Vihaan', 'Saanvi', 'Arjun', 'Myra', 'Reyansh', 'Anika', 'Advait', 'Kiara', 'Dhruv', 'Tara', 'Laksh', 'Zoya'];
      if (wi < 2) first.forEach(function (fnm, k) {
        put('guests', { weddingId: wid, name: fnm + ' ' + ['Iyer', 'Desai', 'Mehra', 'Rao', 'Sharma', 'Kapoor'][k % 6], phone: '+91 97' + (30000000 + k * 76543), email: fnm.toLowerCase() + '@example.com', group: fams[k % fams.length], members: 1 + (k % 4), invitation: k % 5 === 0 ? 'Not Sent' : 'Sent', rsvp: ['Confirmed', 'Pending', 'Confirmed', 'Declined', 'Maybe', 'Confirmed'][k % 6], accommodation: k % 3 === 0, transport: k % 4 === 0, special: k % 7 === 0 ? 'Wheelchair access' : k % 5 === 0 ? 'Jain food' : '', table: 'T' + (1 + k % 8) });
      });
      // run sheet for wedding day
      if (wi === 0) [['07:00', 'Venue setup', 'Venue manager'], ['09:00', 'Decoration ready', 'Decorator'], ['10:00', 'Makeup starts', 'Makeup artist'], ['12:00', 'Guest arrival', 'Hospitality team'], ['14:00', 'Lunch', 'Catering team'], ['17:00', 'Baraat', 'Event coordinator'], ['19:00', 'Wedding ceremony', 'Main coordinator'], ['21:00', 'Dinner service', 'Catering team'], ['23:00', 'Vidaai', 'Main coordinator']].forEach(function (r, k) {
        put('timeline', { weddingId: wid, eventId: evIds['Wedding Ceremony'], time: r[0], activity: r[1], responsible: r[2], ownerId: ids[k % ids.length], status: 'Pending', order: k, notes: '' });
      });
      put('notes', { weddingId: wid, title: 'First client meeting', body: 'Couple wants a ' + w.theme.toLowerCase() + ' look. Keep the sangeet playlist family-friendly. Bride’s grandmother arrives two days early.', internal: true, pinned: true });
      put('notes', { weddingId: wid, title: 'Update for the family', body: 'Venue, caterer and photographer are confirmed. Invitation design drafts arrive next week.', internal: false, pinned: false });
      if (wi < 2) {
        put('approvals', { weddingId: wid, title: 'Mandap decor concept', details: 'Concept A uses fresh marigold and ivory drapes; budget ' + WP.money(w.budget * 0.05) + '. Please approve or share changes.', status: 'Pending' });
        put('approvals', { weddingId: wid, title: 'Reception menu', details: '3 starters, 2 mains, live chaat counter, kulfi bar.', status: wi === 0 ? 'Approved' : 'Pending', response: wi === 0 ? 'Looks perfect!' : '', respondedAt: wi === 0 ? Date.now() - 2 * 864e5 : null });
      }
    });
    await runBatched(jobs, function (j) { return WP.save(j[0], j[1], j[2], { silent: true }); }, 'Adding sample data');
    WP.log('created', 'settings', 'org', 'Sample data (' + jobs.length + ' records)', null);
  };

  /* ---------- boot ---------- */
  render();
  WP.init().catch(function (e) { console.error(e); S.ready = true; S.noDb = true; render(); });
})();
