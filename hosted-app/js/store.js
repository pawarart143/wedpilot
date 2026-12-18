/* WedPilot – data layer: shared database, live subscriptions, CRUD, activity log, roles */
(function () {
  var S = WP.S = {
    db: null, user: null, assets: null, downloads: null,
    me: { id: null, name: '' },
    isOwner: false, canEdit: false, canWrite: null,
    org: null,
    data: {}, loaded: {}, errors: {},
    userState: {},
    ready: false, offline: false, readOnly: false
  };
  WP.COLS = ['settings', 'weddings', 'tasks', 'events', 'timeline', 'vendors', 'bookings', 'payments', 'expenses', 'guests', 'team', 'documents', 'notes', 'templates', 'activity', 'approvals', 'messages'];
  WP.COLS.forEach(function (c) { S.data[c] = []; });

  var listeners = [];
  WP.onChange = function (fn) { listeners.push(fn); };
  var pend = null;
  function changed() {
    if (pend) return;
    pend = requestAnimationFrame(function () { pend = null; listeners.forEach(function (f) { f(); }); });
  }
  WP.changed = changed;

  WP.init = async function () {
    var loadTimer = setTimeout(function () { S.offline = true; changed(); }, 10000);
    try { S.user = await claude.use('user'); } catch (e) { S.user = null; }
    try { S.db = await claude.use('db'); } catch (e) { S.db = null; }
    if (!S.db) { clearTimeout(loadTimer); S.ready = true; S.noDb = true; changed(); return; }
    try { S.assets = await claude.use('assets'); } catch (e) { S.assets = null; }
    try { S.downloads = await claude.use('downloads'); } catch (e) { S.downloads = null; }
    if (S.user) {
      try { S.isOwner = !!(await S.user.isOwner()); } catch (e) {}
      try { S.canEdit = !!(await S.user.canEdit()); } catch (e) {}
      try { S.canWrite = await S.user.can('data.write'); } catch (e) { S.canWrite = null; }
      try {
        var me = await S.user.me();
        var id = await S.user.id();
        S.me = { id: id || (me && me.id) || null, name: (me && me.name) || '', email: (me && me.email) || '' };
      } catch (e) {}
    }
    if (S.canWrite === false) S.readOnly = true;

    var pendingFirst = WP.COLS.length;
    WP.COLS.forEach(function (c) {
      S.db.collection(c).onSnapshot(function (snap) {
        S.data[c] = snap.docs.map(function (d) { var o = Object.assign({}, d.data()); o.id = d.id; return o; });
        if (!snap.metadata.fromCache && !S.loaded[c]) {
          S.loaded[c] = true;
          if (--pendingFirst === 0) { clearTimeout(loadTimer); S.offline = false; }
        }
        if (c === 'settings') { S.org = S.data.settings.find(function (x) { return x.id === 'org'; }) || null; }
        changed();
      }, function (err) {
        S.errors[c] = err; S.loaded[c] = true; changed();
      });
    });
    if (S.me.id) {
      try {
        S.db.doc('data/users/' + S.me.id + '/state').onSnapshot(function (snap) {
          S.userState = snap.exists ? Object.assign({}, snap.data()) : {};
          changed();
        }, function () {});
      } catch (e) {}
    }
    S.ready = true;
    changed();
  };

  WP.allLoaded = function () { return WP.COLS.every(function (c) { return S.loaded[c]; }); };

  /* ---------- lookups ---------- */
  WP.get = function (col, id) { return id ? S.data[col].find(function (x) { return x.id === id; }) : null; };
  WP.where = function (col, k, v) { return S.data[col].filter(function (x) { return x[k] === v; }); };

  /* ---------- writes (one at a time per document) ---------- */
  var chains = {};
  function queued(path, fn) {
    var p = (chains[path] || Promise.resolve()).catch(function () {}).then(fn);
    chains[path] = p;
    return p;
  }
  function explain(e) {
    var code = e && e.code;
    if (code === 'invalid_argument') return 'You do not have permission to change this data, or the input was invalid.';
    if (code === 'quota_exceeded') return 'Storage is full. Delete old items and try again.';
    if (code === 'resource_exhausted') return 'Too many changes at once. Please wait a moment and try again.';
    if (code === 'revoked' || code === 'not_granted') return 'The connection to your workspace was lost. Reload the page.';
    return (e && e.message) || 'Something went wrong while saving.';
  }
  WP.explain = explain;

  WP.save = async function (col, id, data, opts) {
    opts = opts || {};
    if (!S.db) throw new Error('Not connected');
    var isNew = !id;
    id = id || WP.uid();
    var old = WP.get(col, id) || {};
    var body = Object.assign({}, old, data);
    delete body.id;
    if (isNew || !old.createdAt) { body.createdAt = body.createdAt || Date.now(); body.createdBy = body.createdBy || S.me.id || null; }
    body.updatedAt = Date.now(); body.updatedBy = S.me.id || null;
    Object.keys(body).forEach(function (k) { if (body[k] === undefined) delete body[k]; });
    var ref = S.db.collection(col).doc(id);
    try {
      await queued(col + '/' + id, function () { return ref.set(body); });
    } catch (e) {
      if (e && e.code === 'unavailable') {
        await new Promise(function (r) { setTimeout(r, 400 + Math.random() * 600); });
        await queued(col + '/' + id, function () { return ref.set(body); });
      } else {
        if (e && e.code === 'invalid_argument' && !WP.isWP) S.readOnly = true; // WordPress refuses single actions by role; the rest of the app stays usable
        throw new Error(explain(e));
      }
    }
    if (!opts.silent) WP.log(isNew ? 'created' : 'updated', col, id, opts.label || body.title || body.name || body.activity || body.item || '', body.weddingId || (col === 'weddings' ? id : null));
    return id;
  };

  WP.remove = async function (col, id, opts) {
    opts = opts || {};
    var old = WP.get(col, id) || {};
    try {
      await queued(col + '/' + id, function () { return S.db.collection(col).doc(id).delete(); });
    } catch (e) { throw new Error(explain(e)); }
    if (!opts.silent) WP.log('deleted', col, id, opts.label || old.title || old.name || old.activity || old.item || '', old.weddingId || (col === 'weddings' ? id : null));
  };

  WP.saveUserState = async function (patch) {
    if (!S.me.id || !S.db) return;
    var body = Object.assign({}, S.userState, patch);
    S.userState = body;
    try { await queued('userstate', function () { return S.db.doc('data/users/' + S.me.id + '/state').set(body); }); } catch (e) {}
  };

  /* ---------- activity log (pruned so it never grows without limit) ---------- */
  var ENT = { weddings: 'wedding', tasks: 'task', events: 'event', timeline: 'run-sheet item', vendors: 'vendor', bookings: 'vendor booking', payments: 'payment', expenses: 'expense', guests: 'guest', team: 'team member', documents: 'document', notes: 'note', templates: 'template', approvals: 'approval request', messages: 'message', settings: 'settings' };
  WP.log = function (action, col, id, label, weddingId) {
    if (!S.db || col === 'activity' || S.readOnly) return;
    var doc = { action: action, entity: ENT[col] || col, col: col, refId: id, label: String(label || '').slice(0, 140), weddingId: weddingId || null, by: S.me.id || null, byName: WP.myName(), at: Date.now() };
    S.db.collection('activity').doc(WP.uid()).set(doc).catch(function () {});
    var all = S.data.activity;
    if (all.length > 600) {
      all.slice().sort(WP.by('at')).slice(0, all.length - 500).forEach(function (a) {
        S.db.collection('activity').doc(a.id).delete().catch(function () {});
      });
    }
  };

  /* ---------- identity & roles ---------- */
  WP.myMember = function () {
    if (!S.me.id) return null;
    return S.data.team.find(function (m) { return m.userId === S.me.id; }) || null;
  };
  WP.myName = function () {
    var m = WP.myMember();
    return (m && m.name) || S.me.name || 'Someone';
  };
  WP.myRole = function () {
    var m = WP.myMember();
    if (m && m.role) return m.role;
    if (S.isOwner) return 'Super Admin';
    if (S.canEdit) return 'Business Admin';
    if (S.readOnly) return 'Client';
    return 'Team Member';
  };
  WP.ROLE_PERMS = {
    'Super Admin':       { allWeddings: 1, createWeddings: 1, deleteWeddings: 1, finance: 1, vendors: 1, team: 1, templates: 1, reports: 1, settings: 1, workspace: 1 },
    'Business Admin':    { allWeddings: 1, createWeddings: 1, deleteWeddings: 1, finance: 1, vendors: 1, team: 1, templates: 1, reports: 1, settings: 1, workspace: 1 },
    'Wedding Planner':   { allWeddings: 1, createWeddings: 1, deleteWeddings: 1, finance: 1, vendors: 1, team: 0, templates: 1, reports: 1, settings: 0, workspace: 1 },
    'Project Manager':   { allWeddings: 0, createWeddings: 0, deleteWeddings: 0, finance: 1, vendors: 1, team: 0, templates: 1, reports: 1, settings: 0, workspace: 1 },
    'Event Coordinator': { allWeddings: 0, createWeddings: 0, deleteWeddings: 0, finance: 0, vendors: 0, team: 0, templates: 0, reports: 0, settings: 0, workspace: 1 },
    'Team Member':       { allWeddings: 0, createWeddings: 0, deleteWeddings: 0, finance: 0, vendors: 0, team: 0, templates: 0, reports: 0, settings: 0, workspace: 1 },
    'Vendor':            { allWeddings: 0, createWeddings: 0, deleteWeddings: 0, finance: 0, vendors: 0, team: 0, templates: 0, reports: 0, settings: 0, workspace: 0 },
    'Client':            { allWeddings: 0, createWeddings: 0, deleteWeddings: 0, finance: 0, vendors: 0, team: 0, templates: 0, reports: 0, settings: 0, workspace: 0 }
  };
  WP.PERM_LABELS = { allWeddings: 'See all weddings', createWeddings: 'Create weddings', deleteWeddings: 'Delete weddings', finance: 'Budgets & payments', vendors: 'Manage vendors', team: 'Manage team & roles', templates: 'Edit templates', reports: 'Reports', settings: 'Organization settings', workspace: 'Internal workspace' };
  WP.can = function (p) {
    if (S.readOnly && p !== 'view') return false;
    var r = WP.ROLE_PERMS[WP.myRole()] || {};
    return !!r[p];
  };
  WP.visibleWeddings = function () {
    var all = S.data.weddings;
    if (WP.can('allWeddings')) return all;
    var m = WP.myMember();
    if (!m) return S.readOnly ? all : [];
    return all.filter(function (w) { return (w.memberIds || []).indexOf(m.id) >= 0; });
  };
  WP.visibleWeddingIds = function () {
    var o = {}; WP.visibleWeddings().forEach(function (w) { o[w.id] = 1; }); return o;
  };
  WP.inScope = function (arr) {
    var ids = WP.visibleWeddingIds();
    return arr.filter(function (x) { return !x.weddingId || ids[x.weddingId]; });
  };
  WP.memberName = function (id) {
    var m = WP.get('team', id);
    return m ? m.name : '';
  };
  WP.userName = function (uid) {
    if (!uid) return 'Someone';
    var m = S.data.team.find(function (t) { return t.userId === uid; });
    if (m) return m.name;
    if (uid === S.me.id) return S.me.name || 'You';
    return 'A teammate';
  };

  /* ---------- derived values ---------- */
  WP.isDone = function (t) { return t.status === 'Completed'; };
  WP.isOpen = function (t) { return t.status !== 'Completed' && t.status !== 'Cancelled'; };
  WP.isOverdue = function (t) { return WP.isOpen(t) && t.due && t.due < WP.today(); };
  WP.taskPct = function (t) {
    if (t.status === 'Completed') return 100;
    var subs = t.subtasks || [];
    if (subs.length) return WP.pct(subs.filter(function (s) { return s.done; }).length, subs.length);
    return WP.num(t.progress);
  };
  WP.weddingTasks = function (wid) { return S.data.tasks.filter(function (t) { return t.weddingId === wid; }); };
  WP.weddingProgress = function (wid) {
    var ts = WP.weddingTasks(wid).filter(function (t) { return t.status !== 'Cancelled'; });
    if (!ts.length) return 0;
    return Math.round(WP.sum(ts, WP.taskPct) / ts.length);
  };
  WP.bookingPaid = function (b) {
    return WP.num(b.advance) + WP.sum(S.data.payments.filter(function (p) { return p.bookingId === b.id; }), 'amount');
  };
  WP.bookingRemaining = function (b) { return Math.max(0, WP.num(b.amount) - WP.bookingPaid(b)); };
  WP.vendorBudgetCat = function (vendorId) {
    var v = WP.get('vendors', vendorId);
    return (v && WP.C.vendorToBudget[v.category]) || 'Miscellaneous';
  };
  WP.finance = function (wid) {
    var w = WP.get('weddings', wid) || {};
    var bookings = S.data.bookings.filter(function (b) { return b.weddingId === wid && b.status !== 'Cancelled'; });
    var expenses = S.data.expenses.filter(function (e) { return e.weddingId === wid; });
    var cats = {};
    WP.C.budgetCategory.forEach(function (c) { cats[c] = { cat: c, budget: WP.num((w.catBudgets || {})[c]), estimated: 0, actual: 0, paid: 0 }; });
    bookings.forEach(function (b) {
      var c = cats[WP.vendorBudgetCat(b.vendorId)];
      c.estimated += WP.num(b.amount); c.actual += WP.num(b.amount); c.paid += WP.bookingPaid(b);
    });
    expenses.forEach(function (e) {
      var c = cats[e.category] || cats.Miscellaneous;
      c.estimated += WP.num(e.estimated); c.actual += WP.num(e.actual); c.paid += WP.num(e.paid);
    });
    var list = WP.C.budgetCategory.map(function (c) { return cats[c]; });
    var total = WP.num(w.budget);
    var actual = WP.sum(list, 'actual'), paid = WP.sum(list, 'paid'), est = WP.sum(list, 'estimated');
    return { total: total, estimated: est, actual: actual, paid: paid, outstanding: Math.max(0, actual - paid), remaining: total - actual, used: WP.pct(actual, total), cats: list, bookings: bookings, expenses: expenses };
  };
  WP.weddingTitle = function (w) {
    if (!w) return '';
    return w.name || ((w.bride || '') + (w.groom ? ' & ' + w.groom : ''));
  };
  WP.weddingIsActive = function (w) { return w.status === 'Planning' || w.status === 'In Progress'; };
  WP.weddingIsUpcoming = function (w) { return w.date && w.date >= WP.today() && w.status !== 'Completed' && w.status !== 'Cancelled'; };
})();
