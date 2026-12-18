/* WedPilot – main dashboard */
(function () {
  var S = WP.S;

  WP.rangeOf = function (st) {
    var T = WP.today(), d = new Date();
    if (st.range === 'today') return { from: T, to: T, label: 'Today' };
    if (st.range === 'week') {
      var dow = (d.getDay() + 6) % 7;
      var from = WP.addDays(T, -dow);
      return { from: from, to: WP.addDays(from, 6), label: 'This week' };
    }
    if (st.range === 'custom' && st.from && st.to) return { from: st.from, to: st.to, label: WP.fmtShort(st.from) + ' – ' + WP.fmtShort(st.to) };
    var f = WP.ymd(new Date(d.getFullYear(), d.getMonth(), 1)), t = WP.ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    return { from: f, to: t, label: 'This month' };
  };
  var inR = function (s, r) { return s && s >= r.from && s <= r.to; };

  function donut(parts, size) {
    var total = WP.sum(parts, 'v'), r = 40, c = 2 * Math.PI * r, off = 0;
    var segs = total ? parts.map(function (p) {
      var len = c * p.v / total, s = '<circle cx="50" cy="50" r="' + r + '" fill="none" stroke="' + p.c + '" stroke-width="14" stroke-dasharray="' + len + ' ' + (c - len) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 50 50)"/>';
      off += len; return s;
    }).join('') : '<circle cx="50" cy="50" r="' + r + '" fill="none" stroke="var(--soft)" stroke-width="14"/>';
    return '<svg viewBox="0 0 100 100" width="' + size + '" height="' + size + '" role="img" aria-label="Donut chart">' + segs + '<text x="50" y="48" text-anchor="middle" font-size="16" font-weight="800" fill="currentColor">' + total + '</text><text x="50" y="62" text-anchor="middle" font-size="8" fill="currentColor" opacity=".6">tasks</text></svg>';
  }

  WP.views.dashboard = function (root) {
    var st = WP.ui.dash, R = WP.rangeOf(st), T = WP.today();
    var ws = WP.visibleWeddings();
    var tasks = WP.inScope(S.data.tasks);
    var events = WP.inScope(S.data.events);
    var open = tasks.filter(WP.isOpen), overdue = tasks.filter(WP.isOverdue), done = tasks.filter(WP.isDone);
    var upcomingW = ws.filter(WP.weddingIsUpcoming).sort(WP.by('date'));
    var stats = [
      ['Total weddings', ws.length, 'rings', '#weddings'],
      ['Upcoming weddings', upcomingW.length, 'calendar', '#weddings'],
      ['Active weddings', ws.filter(WP.weddingIsActive).length, 'star', '#weddings'],
      ['Completed weddings', ws.filter(function (w) { return w.status === 'Completed'; }).length, 'check', '#weddings', 'ok'],
      ['Pending tasks', open.length, 'tasks', '#tasks'],
      ['Overdue tasks', overdue.length, 'alert', '#tasks', overdue.length ? 'bad' : ''],
      ['Completed tasks', done.length, 'check', '#tasks', 'ok'],
      ['Total vendors', S.data.vendors.length, 'vendors', '#vendors']
    ];
    var todayTasks = open.filter(function (t) { return t.due === T; });
    var deadlines = open.filter(function (t) { return t.due >= T && inR(t.due, { from: R.from < T ? T : R.from, to: R.to }); }).sort(WP.by('due'));
    var rangeEvents = events.filter(function (e) { return e.date >= T && inR(e.date, R); }).sort(WP.by('date'));
    var nextEvents = rangeEvents.length ? rangeEvents : events.filter(function (e) { return e.date >= T; }).sort(WP.by('date')).slice(0, 6);
    var pendingPay = WP.can('finance') ? WP.inScope(S.data.bookings).filter(function (b) { return b.status !== 'Cancelled' && WP.bookingRemaining(b) > 0; }).sort(WP.by('dueDate')) : [];
    var acts = WP.inScope(S.data.activity).slice().sort(WP.by('at', 'desc')).slice(0, 12);
    var rTasks = tasks.filter(function (t) { return inR(t.due, R); });
    var rDone = rTasks.filter(WP.isDone).length, rOver = rTasks.filter(WP.isOverdue).length, rOpen = rTasks.filter(WP.isOpen).length - rOver;

    // monthly bookings: weddings by wedding month, 12 months starting 2 months back
    var months = [], now = new Date();
    for (var i = -2; i < 10; i++) { var md = new Date(now.getFullYear(), now.getMonth() + i, 1); months.push({ k: WP.ymd(md).slice(0, 7), l: md.toLocaleDateString('en-IN', { month: 'short' }), n: 0 }); }
    ws.forEach(function (w) { var m = months.find(function (x) { return x.k === WP.monthKey(w.date); }); if (m) m.n++; });
    var maxM = Math.max(1, Math.max.apply(null, months.map(function (m) { return m.n; })));

    // team performance in range
    var perf = S.data.team.filter(function (m) { return m.role !== 'Client' && m.role !== 'Vendor'; }).map(function (m) {
      var mine = rTasks.filter(function (t) { return (t.assignees || []).indexOf(m.id) >= 0; });
      return { m: m, total: mine.length, done: mine.filter(WP.isDone).length, late: mine.filter(WP.isOverdue).length };
    }).filter(function (x) { return x.total; }).sort(function (a, b) { return b.done - a.done; }).slice(0, 8);
    var maxP = Math.max(1, Math.max.apply(null, perf.map(function (p) { return p.total; }).concat([1])));

    var budgetWs = ws.filter(function (w) { return w.status !== 'Cancelled' && WP.num(w.budget) > 0; }).sort(WP.by('date')).slice(0, 6);
    var maxB = Math.max(1, Math.max.apply(null, budgetWs.map(function (w) { return Math.max(WP.num(w.budget), WP.finance(w.id).actual); }).concat([1])));

    var taskLi = function (t) {
      var w = WP.get('weddings', t.weddingId);
      return '<a class="li" href="javascript:void 0" data-task="' + esc(t.id) + '"><span class="dot" style="background:' + (WP.isOverdue(t) ? 'var(--bad)' : t.priority === 'Urgent' ? 'var(--pri)' : 'var(--line)') + '"></span><div class="grow"><div class="t">' + esc(t.title) + '</div><div class="s">' + esc(WP.weddingTitle(w)) + ' · ' + esc(t.due ? WP.fmtShort(t.due) : 'No date') + '</div></div>' + WP.avatars(t.assignees) + '</a>';
    };
    var card = function (title, body, link) { return '<div class="card"><div class="hd"><h2>' + esc(title) + '</h2>' + (link || '') + '</div>' + body + '</div>'; };
    var greeting = (function () { var h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; })();

    WP.paint(root,
      '<div class="page-hd"><div><h1>' + greeting + (WP.myName() !== 'Someone' ? ', ' + esc(WP.myName().split(' ')[0]) : '') + '</h1><p>' + esc(new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + ' · ' + esc((S.org && S.org.name) || '') + '</p></div>' +
      '<div class="row"><div class="seg" id="rangeSeg">' + [['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['custom', 'Custom']].map(function (x) { return '<button data-r="' + x[0] + '" class="' + (st.range === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (st.range === 'custom' ? '<input type="date" id="dFrom" value="' + esc(st.from || '') + '" style="width:auto"><input type="date" id="dTo" value="' + esc(st.to || '') + '" style="width:auto">' : '') +
      (WP.can('createWeddings') ? '<button class="btn pri" id="newW">' + WP.icon('plus') + 'New wedding</button>' : '') + '</div></div>' +
      (S.data.weddings.length === 0 ? '<div class="card" style="margin-bottom:16px">' + WP.empty('Create your first wedding', 'Each wedding gets its own workspace with tasks, events, vendors, budget, guests and documents.', WP.can('createWeddings') ? '<button class="btn pri" id="newW2">New wedding</button> <a class="btn" href="#settings">Or add sample data</a>' : '') + '</div>' : '') +
      '<div class="grid g4" style="margin-bottom:16px">' + stats.map(function (s, i) {
        return '<a class="card stat ' + (i === 0 ? 'accent' : (s[4] || '')) + '" href="' + s[3] + '" style="text-decoration:none"><span class="ic">' + WP.icon(s[2]) + '</span><span class="v">' + s[1] + '</span><span class="l">' + esc(s[0]) + '</span></a>';
      }).join('') + '</div>' +
      '<div class="grid g3">' +
      card('Upcoming weddings', upcomingW.length ? '<div class="list">' + upcomingW.slice(0, 5).map(function (w) {
        return '<a class="li" href="#w-' + w.id + '"><div class="grow"><div class="t">' + esc(WP.weddingTitle(w)) + '</div><div class="s">' + esc(WP.fmtDate(w.date)) + ' · ' + esc(w.city || '') + '</div>' + WP.progress(WP.weddingProgress(w.id)) + '</div><span class="pill pri">' + esc(WP.countdown(w.date)) + '</span></a>';
      }).join('') + '</div>' : WP.empty('No upcoming weddings', ''), '<a class="btn sm ghost" href="#weddings">All</a>') +
      card('Today’s tasks', todayTasks.length ? '<div class="list">' + todayTasks.slice(0, 7).map(taskLi).join('') + '</div>' : WP.empty('Nothing due today', 'Enjoy the calm.'), '<span class="pill">' + todayTasks.length + '</span>') +
      card('Overdue tasks', overdue.length ? '<div class="list">' + overdue.sort(WP.by('due')).slice(0, 7).map(taskLi).join('') + '</div>' : WP.empty('No overdue tasks', 'Everything is on schedule.'), '<span class="pill ' + (overdue.length ? 'bad' : 'ok') + '">' + overdue.length + '</span>') +
      '</div>' +
      '<div class="grid g2" style="margin-top:16px">' +
      card('Tasks completed vs pending · ' + R.label, '<div class="donut-wrap">' + donut([{ v: rDone, c: '#22A06B' }, { v: rOpen, c: '#F3724C' }, { v: rOver, c: '#DC4545' }], 150) +
        '<div class="stack-v" style="gap:8px"><div><span class="dot" style="background:#22A06B"></span> Completed <b>' + rDone + '</b></div><div><span class="dot" style="background:#F3724C"></span> Pending <b>' + rOpen + '</b></div><div><span class="dot" style="background:#DC4545"></span> Overdue <b>' + rOver + '</b></div><div class="small mute">Tasks due in the selected period.</div></div></div>') +
      (WP.can('finance') ? card('Wedding budget overview', budgetWs.length ? '<div class="chart-bars">' + budgetWs.map(function (w) {
        var f = WP.finance(w.id);
        return '<div class="cb-row"><span class="nm" title="' + esc(WP.weddingTitle(w)) + '">' + esc(WP.weddingTitle(w)) + '</span><div class="bars"><i style="width:' + (WP.num(w.budget) / maxB * 100) + '%;background:var(--sec)"></i><i style="width:' + (f.actual / maxB * 100) + '%;background:' + (f.actual > f.total ? 'var(--bad)' : 'var(--pri)') + '"></i></div><span class="small"><b>' + f.used + '%</b></span></div>';
      }).join('') + '</div><div class="legend"><span><span class="dot" style="background:var(--sec)"></span>Budget</span><span><span class="dot" style="background:var(--pri)"></span>Committed spend</span></div>' : WP.empty('No budgets yet', 'Add a budget to a wedding to see it here.')) : '') +
      card('Monthly wedding bookings', '<div class="vbars">' + months.map(function (m) { return '<div class="vb"><b>' + (m.n || '') + '</b><i style="height:' + (m.n / maxM * 120) + 'px"></i>' + esc(m.l) + '</div>'; }).join('') + '</div><div class="small mute">Weddings by wedding month.</div>') +
      card('Team performance · ' + R.label, perf.length ? '<div class="chart-bars">' + perf.map(function (p) {
        return '<div class="cb-row"><span class="nm">' + esc(p.m.name) + '</span><div class="bars"><i style="width:' + (p.total / maxP * 100) + '%;background:var(--soft)"><i style="display:block;height:100%;width:' + WP.pct(p.done, p.total) + '%;background:var(--ok);border-radius:5px"></i></i></div><span class="small"><b>' + p.done + '</b>/' + p.total + (p.late ? ' <span style="color:var(--bad)">· ' + p.late + ' late</span>' : '') + '</span></div>';
      }).join('') + '</div><div class="legend"><span><span class="dot" style="background:var(--ok)"></span>Completed of assigned tasks due in period</span></div>' : WP.empty('No assigned tasks in this period', '')) +
      '</div>' +
      '<div class="grid g3" style="margin-top:16px">' +
      card('Wedding planning progress', ws.filter(function (w) { return w.status !== 'Cancelled'; }).length ? '<div class="list">' + ws.filter(function (w) { return w.status !== 'Cancelled'; }).sort(WP.by('date')).slice(0, 8).map(function (w) {
        var p = WP.weddingProgress(w.id), ts = WP.weddingTasks(w.id);
        return '<a class="li" href="#w-' + w.id + '-tasks"><div class="grow"><div class="t">' + esc(WP.weddingTitle(w)) + ' <span class="s">· ' + ts.filter(WP.isDone).length + '/' + ts.filter(function (t) { return t.status !== 'Cancelled'; }).length + ' tasks</span></div>' + WP.progress(p) + '</div></a>';
      }).join('') + '</div>' : WP.empty('No weddings yet', '')) +
      card('Upcoming events' + (rangeEvents.length ? ' · ' + R.label : ''), nextEvents.length ? '<div class="list">' + nextEvents.slice(0, 7).map(function (e) {
        return '<a class="li" href="#w-' + e.weddingId + '-events"><div style="text-align:center;min-width:44px"><div style="font-size:20px;font-weight:800;line-height:1">' + esc(WP.parse(e.date).getDate()) + '</div><div class="s">' + esc(WP.parse(e.date).toLocaleDateString('en-IN', { month: 'short' })) + '</div></div><div class="grow"><div class="t">' + esc(e.name) + '</div><div class="s">' + esc(WP.weddingTitle(WP.get('weddings', e.weddingId))) + (e.start ? ' · ' + esc(WP.fmtTime(e.start)) : '') + '</div></div></a>';
      }).join('') + '</div>' : WP.empty('No upcoming events', '')) +
      card('Upcoming deadlines · ' + R.label, deadlines.length ? '<div class="list">' + deadlines.slice(0, 7).map(taskLi).join('') + '</div>' : WP.empty('No deadlines in this period', '')) +
      (WP.can('finance') ? card('Pending vendor payments', pendingPay.length ? '<div class="list">' + pendingPay.slice(0, 6).map(function (b) {
        var v = WP.get('vendors', b.vendorId), late = b.dueDate && b.dueDate < T;
        return '<a class="li" href="#w-' + b.weddingId + '-vendors"><div class="grow"><div class="t">' + esc(v ? v.name : 'Vendor') + '</div><div class="s">' + esc(WP.weddingTitle(WP.get('weddings', b.weddingId))) + (b.dueDate ? ' · due ' + esc(WP.fmtShort(b.dueDate)) : '') + '</div></div><b style="color:' + (late ? 'var(--bad)' : 'inherit') + '">' + esc(WP.moneyShort(WP.bookingRemaining(b))) + '</b></a>';
      }).join('') + '</div><div class="small mute" style="margin-top:8px">Outstanding total: <b>' + esc(WP.money(WP.sum(pendingPay, WP.bookingRemaining))) + '</b></div>' : WP.empty('No pending payments', '')) : '') +
      card('Recent activity', acts.length ? '<div class="list">' + acts.map(function (a) {
        return '<div class="li">' + WP.avatar(a.byName || WP.userName(a.by)) + '<div class="grow"><div class="small"><b>' + esc(a.byName || WP.userName(a.by)) + '</b> ' + esc(a.action) + ' ' + esc(a.entity) + ' <b>' + esc(a.label) + '</b></div><div class="s">' + esc(WP.ago(a.at)) + '</div></div></div>';
      }).join('') + '</div>' : WP.empty('No activity yet', '')) +
      '</div>',
      function (r) {
        r.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { st.range = b.dataset.r; if (st.range === 'custom' && !st.from) { st.from = WP.today(); st.to = WP.addDays(WP.today(), 30); } WP.render(); }; });
        var f = r.querySelector('#dFrom'), t = r.querySelector('#dTo');
        if (f) f.onchange = function () { st.from = f.value; if (st.to && st.to < st.from) st.to = st.from; WP.render(); };
        if (t) t.onchange = function () { st.to = t.value; if (st.from && st.to < st.from) st.from = st.to; WP.render(); };
        r.querySelectorAll('#newW,#newW2').forEach(function (b) { b.onclick = function () { WP.weddingForm(); }; });
        r.querySelectorAll('[data-task]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); WP.openTask(a.dataset.task); }; });
      });
  };
})();
