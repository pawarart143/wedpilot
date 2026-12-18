/* WedPilot – wedding projects, workspace, events, run sheet, notes, activity, client portal */
(function () {
  var S = WP.S;
  WP.ui.weddings = { q: '', status: '', view: 'cards' };
  WP.ui.runsheet = {};

  /* ---------- wedding form ---------- */
  WP.weddingFields = function (isNew) {
    var f = [
      { t: 'section', l: 'Couple' },
      { k: 'name', l: 'Wedding project name', req: 1, ph: 'e.g. Ananya & Rohan', max: 120 },
      { k: 'bride', l: 'Bride name', req: 1 }, { k: 'groom', l: 'Groom name', req: 1 },
      { k: 'brideContact', l: 'Bride contact number', t: 'tel' }, { k: 'groomContact', l: 'Groom contact number', t: 'tel' },
      { k: 'familyContacts', l: 'Family contact details', t: 'textarea', wide: 1, ph: 'Name, relation, phone – one per line' },
      { t: 'section', l: 'Wedding details' },
      { k: 'date', l: 'Wedding date', t: 'date', req: 1 }, { k: 'endDate', l: 'Wedding end date', t: 'date' },
      { k: 'venue', l: 'Wedding venue' }, { k: 'city', l: 'Wedding city' },
      { k: 'budget', l: 'Wedding budget', t: 'money' }, { k: 'guestCount', l: 'Number of guests', t: 'number' },
      { k: 'theme', l: 'Wedding theme' },
      { k: 'plannerId', l: 'Wedding planner', t: 'select', o: WP.opt.team },
      { k: 'status', l: 'Project status', t: 'select', o: WP.C.weddingStatus, blank: false, def: 'Planning' },
      { k: 'memberIds', l: 'Team assigned to this wedding', t: 'multi', o: WP.opt.team, none: 'Add team members first under Team & roles' },
      { k: 'instructions', l: 'Special instructions', t: 'textarea', wide: 1 }
    ];
    if (isNew) f.push(
      { t: 'section', l: 'Kick-start' },
      { k: 'template', l: 'Checklist template', t: 'select', blank: 'No template', o: function () { return WP.allTemplates().map(function (t) { return { v: t.id, l: t.name + ' (' + t.tasks.length + ' tasks)' }; }); }, def: 'sys-complete' },
      { k: 'functions', l: 'Add events & functions', t: 'multi', o: WP.C.functions.map(function (x) { return { v: x, l: x }; }) }
    );
    return f;
  };
  WP.weddingForm = function (w) {
    var isNew = !w;
    if (isNew && !WP.can('createWeddings')) { WP.toast('Your role cannot create weddings.', 'bad'); return; }
    if (isNew) {
      var p = WP.planLimit(), active = S.data.weddings.filter(function (x) { return x.status !== 'Completed' && x.status !== 'Cancelled'; }).length;
      if (active >= p.weddings) { WP.toast('The ' + p.name + ' plan allows ' + p.weddings + ' active weddings. Upgrade in Settings.', 'bad'); return; }
    }
    var me = WP.myMember();
    WP.openForm({
      title: isNew ? 'New wedding project' : 'Edit wedding', size: 'lg',
      values: w || { status: 'Planning', plannerId: me ? me.id : '', memberIds: me ? [me.id] : [], template: 'sys-complete', functions: ['Mehendi', 'Haldi', 'Sangeet', 'Wedding Ceremony', 'Reception'] },
      fields: WP.weddingFields(isNew),
      validate: function (v) { if (v.endDate && v.date && v.endDate < v.date) return { endDate: 'End date must be on or after the wedding date' }; },
      success: isNew ? 'Wedding created' : 'Wedding updated',
      onSave: async function (v) {
        var tpl = v.template, fns = v.functions || [];
        delete v.template; delete v.functions;
        if (!v.name) v.name = v.bride + ' & ' + v.groom;
        var id = await WP.save('weddings', w && w.id, v);
        if (isNew) {
          if (fns.length) await WP.runBatched(fns.map(function (fn, i) { return fn; }), function (fn) {
            return WP.save('events', null, { weddingId: id, name: fn, date: fn === 'Reception' && v.endDate ? v.endDate : v.date, venue: v.venue || '', address: v.city || '', expectedGuests: v.guestCount || '' }, { silent: true });
          }, 'Adding events');
          var t = WP.allTemplates().find(function (x) { return x.id === tpl; });
          if (t) await WP.applyTemplate(id, t);
          location.hash = 'w-' + id;
        }
      }
    });
  };
  WP.applyTemplate = async function (wid, tpl) {
    var w = WP.get('weddings', wid) || {};
    var base = w.date || WP.today();
    var assignee = (w.memberIds || [])[0] || w.plannerId || null;
    await WP.runBatched(tpl.tasks, function (t) {
      var due = WP.addDays(base, t.offset != null && t.offset !== '' ? WP.num(t.offset) : WP.phaseOffset(t.phase));
      return WP.save('tasks', null, { weddingId: wid, title: t.title, description: t.description || '', category: t.category || 'Other', priority: t.priority || 'Medium', status: 'Not Started', due: due, start: WP.addDays(due, -14), assignees: assignee ? [assignee] : [], subtasks: [], comments: [], attachments: [], recurrence: 'None', phase: t.phase || '' }, { silent: true });
    }, 'Adding checklist');
    WP.log('created', 'tasks', '', tpl.tasks.length + ' tasks from “' + tpl.name + '”', wid);
  };
  WP.deleteWedding = async function (w) {
    var ok = await WP.confirm('Delete “' + WP.weddingTitle(w) + '”?', 'This deletes the wedding and all of its tasks, events, run sheet, bookings, payments, expenses, guests, notes, documents and approvals. This cannot be undone.', 'Delete wedding');
    if (!ok) return;
    var jobs = [];
    ['tasks', 'events', 'timeline', 'bookings', 'payments', 'expenses', 'guests', 'notes', 'documents', 'approvals', 'messages'].forEach(function (c) {
      S.data[c].forEach(function (x) { if (x.weddingId === w.id) jobs.push([c, x.id]); });
    });
    try {
      await WP.runBatched(jobs, function (j) { return WP.remove(j[0], j[1], { silent: true }); }, 'Deleting');
      await WP.remove('weddings', w.id, { label: WP.weddingTitle(w) });
      location.hash = 'weddings';
      WP.toast('Wedding deleted');
    } catch (e) { WP.toast(e.message, 'bad'); }
  };

  /* ---------- weddings list ---------- */
  WP.views.weddings = function (root) {
    var st = WP.ui.weddings;
    var list = WP.visibleWeddings().filter(function (w) {
      if (st.status && w.status !== st.status) return false;
      if (st.q) { var q = st.q.toLowerCase(); return [w.name, w.bride, w.groom, w.city, w.venue, w.theme].join(' ').toLowerCase().indexOf(q) >= 0; }
      return true;
    }).sort(function (a, b) {
      var au = WP.weddingIsUpcoming(a), bu = WP.weddingIsUpcoming(b);
      if (au !== bu) return au ? -1 : 1;
      return au ? (a.date < b.date ? -1 : 1) : (a.date > b.date ? -1 : 1);
    });
    var cols = [{ l: 'Wedding', k: 'name' }, { l: 'Bride', k: 'bride' }, { l: 'Groom', k: 'groom' }, { l: 'Date', k: 'date' }, { l: 'City', k: 'city' }, { l: 'Venue', k: 'venue' }, { l: 'Guests', k: 'guestCount' }, { l: 'Budget', v: function (w) { return WP.num(w.budget); } }, { l: 'Status', k: 'status' }, { l: 'Progress %', v: function (w) { return WP.weddingProgress(w.id); } }];
    WP.paint(root,
      '<div class="page-hd"><div><h1>Weddings</h1><p>' + list.length + ' of ' + WP.visibleWeddings().length + ' wedding projects</p></div><div class="row">' + WP.exportButtons() + (WP.can('createWeddings') ? '<button class="btn pri" id="newW">' + WP.icon('plus') + 'New wedding</button>' : '') + '</div></div>' +
      '<div class="filters"><input type="search" id="wq" data-live="1" placeholder="Search by couple, city, venue…" value="' + esc(st.q) + '"><select id="wst"><option value="">All statuses</option>' + WP.C.weddingStatus.map(function (s) { return '<option' + (st.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
      '<div class="seg"><button data-v="cards" class="' + (st.view === 'cards' ? 'on' : '') + '">Cards</button><button data-v="table" class="' + (st.view === 'table' ? 'on' : '') + '">Table</button></div></div>' +
      (!list.length ? '<div class="card">' + WP.empty(st.q || st.status ? 'No weddings match' : 'No weddings yet', st.q || st.status ? 'Try another search or filter.' : 'Create a wedding to get its own workspace.', WP.can('createWeddings') && !st.q ? '<button class="btn pri" id="newW2">New wedding</button>' : '') + '</div>' :
        st.view === 'cards' ? '<div class="grid g3">' + list.map(function (w) {
          var p = WP.weddingProgress(w.id), ts = WP.weddingTasks(w.id), od = ts.filter(WP.isOverdue).length;
          return '<a class="card wcard" href="#w-' + w.id + '"><div class="hd"><span class="cd">' + esc(WP.countdown(w.date)) + '</span>' + WP.pill(w.status) + '</div><div><div class="nm">' + esc(WP.weddingTitle(w)) + '</div><div class="small mute">' + esc(WP.fmtDate(w.date)) + (w.endDate && w.endDate !== w.date ? ' – ' + esc(WP.fmtDate(w.endDate)) : '') + '</div><div class="small mute">' + esc([w.venue, w.city].filter(Boolean).join(', ')) + '</div></div>' + WP.progress(p) +
            '<div class="hd small"><span>' + ts.filter(WP.isDone).length + '/' + ts.filter(function (t) { return t.status !== 'Cancelled'; }).length + ' tasks' + (od ? ' · <b style="color:var(--bad)">' + od + ' overdue</b>' : '') + '</span>' + WP.avatars(w.memberIds) + '</div></a>';
        }).join('') + '</div>' :
          '<div class="tbl-wrap"><table class="stack"><thead><tr><th>Wedding</th><th>Date</th><th>Venue</th><th class="num">Guests</th>' + (WP.can('finance') ? '<th class="num">Budget</th>' : '') + '<th>Status</th><th style="min-width:140px">Progress</th></tr></thead><tbody>' + list.map(function (w) {
            return '<tr class="click" data-w="' + w.id + '"><td><b>' + esc(WP.weddingTitle(w)) + '</b></td><td>' + esc(WP.fmtDate(w.date)) + '</td><td>' + esc([w.venue, w.city].filter(Boolean).join(', ')) + '</td><td class="num">' + esc(w.guestCount || '') + '</td>' + (WP.can('finance') ? '<td class="num">' + esc(w.budget ? WP.moneyShort(w.budget) : '') + '</td>' : '') + '<td>' + WP.pill(w.status) + '</td><td>' + WP.progress(WP.weddingProgress(w.id)) + '</td></tr>';
          }).join('') + '</tbody></table></div>'),
      function (r) {
        r.querySelector('#wq').oninput = function (e) { st.q = e.target.value; WP.render(); };
        r.querySelector('#wst').onchange = function (e) { st.status = e.target.value; WP.render(); };
        r.querySelectorAll('[data-v]').forEach(function (b) { b.onclick = function () { st.view = b.dataset.v; WP.render(); }; });
        r.querySelectorAll('#newW,#newW2').forEach(function (b) { b.onclick = function () { WP.weddingForm(); }; });
        r.querySelectorAll('tr[data-w]').forEach(function (tr) { tr.onclick = function () { location.hash = 'w-' + tr.dataset.w; }; });
        r.querySelector('.page-hd').addEventListener('click', function (e) { if (e.target.closest('[data-exp]')) WP.exportMenu('weddings', 'Wedding projects', (S.org || {}).name, function () { return list; }, cols)(e); });
      });
  };

  /* ---------- wedding workspace ---------- */
  var TABS = [['overview', 'Overview'], ['tasks', 'To-do list'], ['events', 'Events & functions'], ['timeline', 'Run sheet'], ['vendors', 'Vendors', 'vendorsTab'], ['budget', 'Budget & expenses', 'finance'], ['guests', 'Guests'], ['team', 'Team'], ['documents', 'Documents'], ['notes', 'Notes'], ['portal', 'Client portal'], ['activity', 'Activity']];
  WP.views.wedding = function (root, r) {
    var w = WP.get('weddings', r.id);
    if (!w || !WP.visibleWeddingIds()[w.id]) {
      root.innerHTML = '<div class="card">' + WP.empty('Wedding not found', 'It may have been deleted, or you do not have access to it.', '<a class="btn" href="#weddings">Back to weddings</a>') + '</div>';
      return;
    }
    var tabs = TABS.filter(function (t) { return !t[2] || t[2] === 'vendorsTab' || WP.can(t[2]); });
    var tab = tabs.some(function (t) { return t[0] === r.tab; }) ? r.tab : 'overview';
    var p = WP.weddingProgress(w.id);
    var head = '<div class="whero"><div><div class="row" style="gap:8px">' + WP.pill(w.status, 'pri') + '<span class="small" style="opacity:.8">' + esc(WP.countdown(w.date)) + '</span></div><h1>' + esc(WP.weddingTitle(w)) + '</h1>' +
      '<div class="meta"><span>' + WP.icon('calendar', 15) + ' ' + esc(WP.fmtDate(w.date)) + (w.endDate && w.endDate !== w.date ? ' – ' + esc(WP.fmtDate(w.endDate)) : '') + '</span>' + (w.venue || w.city ? '<span>' + esc([w.venue, w.city].filter(Boolean).join(', ')) + '</span>' : '') + (w.guestCount ? '<span>' + esc(w.guestCount) + ' guests</span>' : '') + (w.theme ? '<span>' + esc(w.theme) + '</span>' : '') + '</div>' +
      '<div class="row" style="margin-top:14px"><button class="btn sm" id="editW">Edit details</button><a class="btn sm" href="#portal-' + w.id + '">Client view</a>' + (WP.can('deleteWeddings') ? '<button class="btn sm danger" id="delW">Delete</button>' : '') + '</div></div>' + WP.ring(p, 110, true) + '</div>' +
      '<nav class="tabs">' + tabs.map(function (t) { return '<a href="#w-' + w.id + '-' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + esc(t[1]) + '</a>'; }).join('') + '</nav><div id="wtab"></div>';
    WP.paint(root, head, function (rt) {
      rt.querySelector('#editW').onclick = function () { WP.weddingForm(w); };
      var d = rt.querySelector('#delW'); if (d) d.onclick = function () { WP.deleteWedding(w); };
    });
    var box = root.querySelector('#wtab');
    var fn = {
      overview: overview, tasks: function (b) { WP.taskBoard(b, { weddingId: w.id }); }, events: eventsTab, timeline: runSheet,
      vendors: function (b) { WP.weddingVendors(b, w); }, budget: function (b) { WP.budgetTab(b, w); }, guests: function (b) { WP.guestsTab(b, w); },
      team: teamTab, documents: function (b) { WP.documentsTab(b, w); }, notes: notesTab, portal: portalAdmin, activity: activityTab
    }[tab];
    fn(box, w);
  };

  function overview(b, w) {
    var ts = WP.weddingTasks(w.id), evs = S.data.events.filter(function (e) { return e.weddingId === w.id; }).sort(WP.by('date'));
    var f = WP.finance(w.id), guests = S.data.guests.filter(function (g) { return g.weddingId === w.id; });
    var heads = WP.sum(guests.filter(function (g) { return g.rsvp === 'Confirmed'; }), function (g) { return g.members || 1; });
    var nextTasks = ts.filter(WP.isOpen).sort(WP.by('due')).slice(0, 6);
    var byCat = {};
    ts.forEach(function (t) { if (t.status === 'Cancelled') return; var c = byCat[t.category || 'Other'] = byCat[t.category || 'Other'] || { n: 0, d: 0 }; c.n++; if (WP.isDone(t)) c.d++; });
    var planner = WP.get('team', w.plannerId);
    WP.paint(b,
      '<div class="grid g4" style="margin-bottom:16px">' +
      '<div class="card stat"><span class="v">' + ts.filter(WP.isDone).length + '<span class="mute" style="font-size:16px">/' + ts.filter(function (t) { return t.status !== 'Cancelled'; }).length + '</span></span><span class="l">Tasks completed</span></div>' +
      '<div class="card stat ' + (ts.filter(WP.isOverdue).length ? 'bad' : '') + '"><span class="v">' + ts.filter(WP.isOverdue).length + '</span><span class="l">Overdue tasks</span></div>' +
      '<div class="card stat"><span class="v">' + evs.length + '</span><span class="l">Events & functions</span></div>' +
      '<div class="card stat"><span class="v">' + heads + '<span class="mute" style="font-size:16px">/' + (w.guestCount || WP.sum(guests, function (g) { return g.members || 1; })) + '</span></span><span class="l">Guests confirmed</span></div>' +
      (WP.can('finance') ? '<div class="card stat"><span class="v">' + esc(WP.moneyShort(f.total)) + '</span><span class="l">Total budget</span></div><div class="card stat ' + (f.remaining < 0 ? 'bad' : 'ok') + '"><span class="v">' + esc(WP.moneyShort(f.remaining)) + '</span><span class="l">Remaining budget</span></div><div class="card stat"><span class="v">' + esc(WP.moneyShort(f.outstanding)) + '</span><span class="l">Outstanding payments</span></div><div class="card stat"><span class="v">' + f.used + '%</span><span class="l">Budget used</span></div>' : '') +
      '</div><div class="grid g3">' +
      '<div class="card"><h2>Wedding details</h2><dl class="kv">' +
      [['Bride', w.bride + (w.brideContact ? ' · ' + w.brideContact : '')], ['Groom', w.groom + (w.groomContact ? ' · ' + w.groomContact : '')], ['Family contacts', w.familyContacts], ['Planner', planner && planner.name], ['Venue', w.venue], ['City', w.city], ['Theme', w.theme], ['Status', w.status], ['Special instructions', w.instructions]].map(function (x) {
        return x[1] ? '<dt>' + esc(x[0]) + '</dt><dd style="white-space:pre-line">' + esc(x[1]) + '</dd>' : '';
      }).join('') + '</dl></div>' +
      '<div class="card"><div class="hd"><h2>Next tasks</h2><a class="btn sm ghost" href="#w-' + w.id + '-tasks">All tasks</a></div>' + (nextTasks.length ? '<div class="list">' + nextTasks.map(function (t) {
        return '<a class="li" href="javascript:void 0" data-task="' + t.id + '"><span class="dot" style="background:' + (WP.isOverdue(t) ? 'var(--bad)' : 'var(--pri)') + '"></span><div class="grow"><div class="t">' + esc(t.title) + '</div><div class="s">' + esc(t.due ? WP.fmtShort(t.due) + ' · ' + WP.countdown(t.due) : 'No due date') + '</div></div>' + WP.pill(t.status) + '</a>';
      }).join('') + '</div>' : WP.empty('All caught up', 'No open tasks.')) + '</div>' +
      '<div class="card"><div class="hd"><h2>Events</h2><a class="btn sm ghost" href="#w-' + w.id + '-events">Manage</a></div>' + (evs.length ? '<div class="list">' + evs.map(function (e) {
        return '<div class="li"><div class="grow"><div class="t">' + esc(e.name) + '</div><div class="s">' + esc(WP.fmtDate(e.date)) + (e.start ? ' · ' + esc(WP.fmtTime(e.start)) : '') + (e.venue ? ' · ' + esc(e.venue) : '') + '</div></div></div>';
      }).join('') + '</div>' : WP.empty('No events yet', '')) + '</div>' +
      '<div class="card"><h2>Progress by category</h2><div class="chart-bars">' + (Object.keys(byCat).length ? Object.keys(byCat).sort().map(function (c) {
        var x = byCat[c]; return '<div class="cb-row"><span class="nm">' + esc(c) + '</span><div class="bar ' + (x.d === x.n ? 'ok' : '') + '"><i style="width:' + WP.pct(x.d, x.n) + '%"></i></div><span class="small">' + x.d + '/' + x.n + '</span></div>';
      }).join('') : '<span class="mute">No tasks yet.</span>') + '</div></div>' +
      (WP.can('finance') ? '<div class="card"><div class="hd"><h2>Budget utilization</h2><a class="btn sm ghost" href="#w-' + w.id + '-budget">Details</a></div>' + WP.progress(f.used, f.used > 100 ? 'bad' : f.used > 85 ? 'warn' : '') + '<dl class="kv" style="margin-top:12px"><dt>Total budget</dt><dd>' + esc(WP.money(f.total)) + '</dd><dt>Actual spend</dt><dd>' + esc(WP.money(f.actual)) + '</dd><dt>Paid</dt><dd>' + esc(WP.money(f.paid)) + '</dd><dt>Outstanding</dt><dd>' + esc(WP.money(f.outstanding)) + '</dd><dt>Remaining</dt><dd><b style="color:' + (f.remaining < 0 ? 'var(--bad)' : 'var(--ok)') + '">' + esc(WP.money(f.remaining)) + '</b></dd></dl></div>' : '') +
      '<div class="card"><div class="hd"><h2>Team</h2><a class="btn sm ghost" href="#w-' + w.id + '-team">Manage</a></div><div class="list">' + ((w.memberIds || []).map(function (id) { return WP.get('team', id); }).filter(Boolean).map(function (m) {
        var open = ts.filter(function (t) { return WP.isOpen(t) && (t.assignees || []).indexOf(m.id) >= 0; }).length;
        return '<div class="li">' + WP.avatar(m.name) + '<div class="grow"><div class="t">' + esc(m.name) + '</div><div class="s">' + esc(m.role) + '</div></div><span class="pill">' + open + ' open</span></div>';
      }).join('') || '<span class="mute">Nobody assigned yet.</span>') + '</div></div>' +
      '</div>',
      function (r) { r.querySelectorAll('[data-task]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); WP.openTask(a.dataset.task); }; }); });
  }

  /* ---------- events & functions ---------- */
  WP.eventForm = function (wid, e) {
    WP.openForm({
      title: e ? 'Edit event' : 'New event or function', size: 'lg', values: e || { weddingId: wid },
      fields: [
        { k: 'name', l: 'Event name', req: 1, ph: 'e.g. Sangeet' },
        { k: 'date', l: 'Event date', t: 'date', req: 1 }, { k: 'start', l: 'Start time', t: 'time' }, { k: 'end', l: 'End time', t: 'time' },
        { k: 'venue', l: 'Venue' }, { k: 'address', l: 'Venue address' },
        { k: 'expectedGuests', l: 'Expected guests', t: 'number' }, { k: 'budget', l: 'Event budget', t: 'money' },
        { k: 'theme', l: 'Theme' }, { k: 'dressCode', l: 'Dress code' },
        { k: 'coordinatorId', l: 'Assigned coordinator', t: 'select', o: WP.opt.team },
        { k: 'description', l: 'Event description', t: 'textarea', wide: 1 }
      ],
      onMount: function (m) {
        var i = m.body.querySelector('#f_name'); i.setAttribute('list', 'fnList');
        if (!document.getElementById('fnList')) { var dl = document.createElement('datalist'); dl.id = 'fnList'; dl.innerHTML = WP.C.functions.map(function (f) { return '<option value="' + esc(f) + '">'; }).join(''); document.body.appendChild(dl); }
      },
      validate: function (v) { if (v.start && v.end && v.end <= v.start && v.end > '06:00') return { end: 'End time must be after the start time' }; },
      onSave: function (v) { v.weddingId = wid; return WP.save('events', e && e.id, v); }
    });
  };
  function eventsTab(b, w) {
    var evs = S.data.events.filter(function (e) { return e.weddingId === w.id; }).sort(function (a, c) { return (a.date + (a.start || '')) < (c.date + (c.start || '')) ? -1 : 1; });
    WP.paint(b,
      '<div class="hd" style="margin-bottom:14px"><h2>Events & functions</h2><button class="btn pri" id="addE">' + WP.icon('plus') + 'Add event</button></div>' +
      (evs.length ? '<div class="grid g3">' + evs.map(function (e) {
        var ts = S.data.tasks.filter(function (t) { return t.eventId === e.id; });
        var bk = S.data.bookings.filter(function (x) { return x.eventId === e.id && x.status !== 'Cancelled'; });
        var ex = S.data.expenses.filter(function (x) { return x.eventId === e.id; });
        var spent = WP.sum(bk, 'amount') + WP.sum(ex, 'actual');
        var co = WP.get('team', e.coordinatorId);
        return '<div class="card"><div class="hd"><div><div class="small" style="color:var(--pri);font-weight:700">' + esc(WP.fmtDate(e.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })) + (e.start ? ' · ' + esc(WP.fmtTime(e.start)) + (e.end ? '–' + esc(WP.fmtTime(e.end)) : '') : '') + '</div><h2 class="serif" style="font-size:22px">' + esc(e.name) + '</h2></div>' + '</div>' +
          '<dl class="kv small" style="margin:10px 0">' + [['Venue', [e.venue, e.address].filter(Boolean).join(', ')], ['Guests', e.expectedGuests], ['Theme', e.theme], ['Dress code', e.dressCode], ['Coordinator', co && co.name], ['Description', e.description]].map(function (x) { return x[1] ? '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>' : ''; }).join('') + '</dl>' +
          '<div class="small"><b>Checklist:</b> ' + ts.filter(WP.isDone).length + '/' + ts.length + ' tasks</div>' + WP.progress(ts.length ? WP.pct(ts.filter(WP.isDone).length, ts.length) : 0) +
          (WP.can('finance') && WP.num(e.budget) ? '<div class="small" style="margin-top:8px"><b>Budget:</b> ' + esc(WP.money(spent)) + ' of ' + esc(WP.money(e.budget)) + '</div>' + WP.progress(WP.pct(spent, e.budget), spent > e.budget ? 'bad' : '') : '') +
          '<div class="small mute" style="margin-top:6px">' + bk.length + ' vendors booked · ' + S.data.timeline.filter(function (x) { return x.eventId === e.id; }).length + ' run-sheet items</div>' +
          '<div class="row" style="margin-top:12px"><button class="btn sm" data-open="' + e.id + '">Open</button><button class="btn sm" data-edit="' + e.id + '">Edit</button><button class="btn sm danger" data-del="' + e.id + '">Delete</button></div></div>';
      }).join('') + '</div>' : '<div class="card">' + WP.empty('No events yet', 'Add functions like Mehendi, Haldi, Sangeet and the Wedding Ceremony. Each gets its own tasks, vendors, schedule and budget.', '<button class="btn pri" id="addE2">Add event</button> <button class="btn" id="addStd">Add standard functions</button>') + '</div>'),
      function (r) {
        r.querySelectorAll('#addE,#addE2').forEach(function (x) { x.onclick = function () { WP.eventForm(w.id); }; });
        var std = r.querySelector('#addStd');
        if (std) std.onclick = async function () {
          std.disabled = true;
          await WP.runBatched(WP.C.functions, function (fn) { return WP.save('events', null, { weddingId: w.id, name: fn, date: w.date || WP.today(), venue: w.venue || '' }, { silent: true }); }, 'Adding');
          WP.toast('Standard functions added. Set their dates next.', 'ok');
        };
        r.querySelectorAll('[data-edit]').forEach(function (x) { x.onclick = function () { WP.eventForm(w.id, WP.get('events', x.dataset.edit)); }; });
        r.querySelectorAll('[data-open]').forEach(function (x) { x.onclick = function () { openEvent(x.dataset.open); }; });
        r.querySelectorAll('[data-del]').forEach(function (x) {
          x.onclick = async function () {
            var e = WP.get('events', x.dataset.del);
            if (await WP.del('events', e.id, e.name)) {
              S.data.tasks.filter(function (t) { return t.eventId === e.id; }).forEach(function (t) { WP.save('tasks', t.id, { eventId: null }, { silent: true }); });
            }
          };
        });
      });
  }
  function openEvent(id) {
    var m = WP.modal({ title: 'Event', drawer: true, footer: false });
    m.refresh = function () {
      var e = WP.get('events', id);
      if (!e) { m.close(); return; }
      var ts = S.data.tasks.filter(function (t) { return t.eventId === id; }).sort(WP.by('due'));
      var bk = S.data.bookings.filter(function (x) { return x.eventId === id; });
      var ex = S.data.expenses.filter(function (x) { return x.eventId === id; });
      var rs = S.data.timeline.filter(function (x) { return x.eventId === id; }).sort(WP.by('order'));
      m.el.querySelector('.mh h2').textContent = e.name;
      WP.paint(m.body,
        '<div class="mute" style="margin-bottom:12px">' + esc(WP.fmtDate(e.date)) + (e.start ? ' · ' + esc(WP.fmtTime(e.start)) + (e.end ? ' – ' + esc(WP.fmtTime(e.end)) : '') : '') + (e.venue ? ' · ' + esc(e.venue) : '') + '</div>' +
        '<div class="hd"><h3>Event checklist (' + ts.filter(WP.isDone).length + '/' + ts.length + ')</h3><button class="btn sm" id="evAddT">Add task</button></div><div class="list" style="margin-bottom:16px">' + (ts.map(function (t) {
          return '<label class="sub-li ' + (WP.isDone(t) ? 'done' : '') + '"><input type="checkbox" data-tk="' + t.id + '"' + (WP.isDone(t) ? ' checked' : '') + '><span style="flex:1;cursor:pointer" data-ot="' + t.id + '">' + esc(t.title) + '</span><span class="small mute">' + esc(WP.fmtShort(t.due)) + '</span></label>';
        }).join('') || '<span class="mute small">No tasks linked to this event yet.</span>') + '</div>' +
        '<h3>Vendors</h3><div class="list" style="margin-bottom:16px">' + (bk.map(function (x) { var v = WP.get('vendors', x.vendorId); return '<div class="li"><div class="grow"><div class="t">' + esc(v ? v.name : 'Vendor') + '</div><div class="s">' + esc(v ? v.category : '') + ' · ' + esc(x.status) + '</div></div>' + (WP.can('finance') ? '<b>' + esc(WP.money(x.amount)) + '</b>' : '') + '</div>'; }).join('') || '<span class="mute small">Link a vendor booking to this event in the Vendors tab.</span>') + '</div>' +
        '<h3>Schedule</h3><div class="list" style="margin-bottom:16px">' + (rs.map(function (x) { return '<div class="li"><b style="min-width:72px">' + esc(WP.fmtTime(x.time)) + '</b><div class="grow"><div class="t">' + esc(x.activity) + '</div><div class="s">' + esc(x.responsible || '') + '</div></div>' + WP.pill(x.status) + '</div>'; }).join('') || '<span class="mute small">Add items for this event in the Run sheet tab.</span>') + '</div>' +
        (WP.can('finance') ? '<h3>Budget</h3><dl class="kv"><dt>Event budget</dt><dd>' + esc(WP.money(e.budget)) + '</dd><dt>Vendor bookings</dt><dd>' + esc(WP.money(WP.sum(bk.filter(function (x) { return x.status !== 'Cancelled'; }), 'amount'))) + '</dd><dt>Other expenses</dt><dd>' + esc(WP.money(WP.sum(ex, 'actual'))) + '</dd></dl>' : ''),
        function (r) {
          r.querySelector('#evAddT').onclick = function () { WP.taskForm(null, { weddingId: e.weddingId, eventId: e.id }); };
          r.querySelectorAll('[data-tk]').forEach(function (c) { c.onchange = function () { WP.setTaskStatus(WP.get('tasks', c.dataset.tk), c.checked ? 'Completed' : 'In Progress'); }; });
          r.querySelectorAll('[data-ot]').forEach(function (c) { c.onclick = function (ev) { ev.preventDefault(); WP.openTask(c.dataset.ot); }; });
        });
    };
    m.refresh();
  }

  /* ---------- run sheet ---------- */
  function rsForm(w, item, eventId) {
    WP.openForm({
      title: item ? 'Edit run-sheet item' : 'Add run-sheet item', values: item || { eventId: eventId || '', status: 'Pending' },
      fields: [
        { k: 'time', l: 'Time', t: 'time', req: 1 }, { k: 'activity', l: 'Activity', req: 1 },
        { k: 'responsible', l: 'Responsible person or team', ph: 'e.g. Decorator' }, { k: 'ownerId', l: 'Team owner', t: 'select', o: WP.opt.team },
        { k: 'eventId', l: 'Event', t: 'select', o: function () { return WP.opt.events(w.id); } }, { k: 'status', l: 'Status', t: 'select', o: WP.C.runStatus, blank: false },
        { k: 'notes', l: 'Notes', t: 'textarea', wide: 1 }
      ],
      onSave: function (v) {
        v.weddingId = w.id;
        if (!item) { var same = S.data.timeline.filter(function (x) { return x.weddingId === w.id && (x.eventId || '') === (v.eventId || ''); }); v.order = same.filter(function (x) { return (x.time || '') <= v.time; }).length - 0.5; }
        return WP.save('timeline', item && item.id, v).then(function () { if (!item) return renumber(w.id, v.eventId || ''); });
      }
    });
  }
  async function renumber(wid, eid, ordered) {
    var items = ordered || S.data.timeline.filter(function (x) { return x.weddingId === wid && (x.eventId || '') === eid; }).sort(WP.by('order'));
    for (var i = 0; i < items.length; i++) if (items[i].order !== i) await WP.save('timeline', items[i].id, { order: i }, { silent: true });
  }
  function runSheet(b, w) {
    var st = WP.ui.runsheet[w.id] = WP.ui.runsheet[w.id] || { ev: null };
    var evs = S.data.events.filter(function (e) { return e.weddingId === w.id; }).sort(WP.by('date'));
    if (st.ev == null) { var wc = evs.find(function (e) { return /wedding/i.test(e.name); }) || evs[0]; st.ev = wc ? wc.id : ''; }
    var items = S.data.timeline.filter(function (x) { return x.weddingId === w.id && (x.eventId || '') === st.ev; }).sort(WP.by('order'));
    var ev = WP.get('events', st.ev);
    var title = 'Run sheet · ' + WP.weddingTitle(w) + (ev ? ' · ' + ev.name : '');
    var cols = [{ l: 'Time', v: function (x) { return WP.fmtTime(x.time); } }, { l: 'Activity', k: 'activity' }, { l: 'Responsible', v: function (x) { return [x.responsible, WP.memberName(x.ownerId)].filter(Boolean).join(' · '); } }, { l: 'Status', k: 'status' }, { l: 'Notes', k: 'notes' }];
    var done = items.filter(function (x) { return x.status === 'Done'; }).length;
    WP.paint(b,
      '<div class="hd" style="margin-bottom:14px"><div class="row"><h2>Run sheet</h2><select id="rsEv" style="width:auto">' + evs.map(function (e) { return '<option value="' + e.id + '"' + (e.id === st.ev ? ' selected' : '') + '>' + esc(e.name) + ' · ' + esc(WP.fmtShort(e.date)) + '</option>'; }).join('') + '<option value=""' + (st.ev === '' ? ' selected' : '') + '>Not linked to an event</option></select></div>' +
      '<div class="row">' + WP.exportButtons() + '<button class="btn sm" id="rsCopy">Copy to share</button><button class="btn sm" id="rsSort">Sort by time</button><button class="btn pri" id="rsAdd">' + WP.icon('plus') + 'Add item</button></div></div>' +
      (ev ? '<p class="mute small" style="margin-top:-6px">' + esc(WP.fmtDate(ev.date, { weekday: 'long', day: 'numeric', month: 'long' })) + (ev.venue ? ' · ' + esc(ev.venue) : '') + ' · ' + done + ' of ' + items.length + ' done. Drag rows by the handle to reorder.</p>' : '') +
      (items.length ? '<div class="tbl-wrap" id="rsList">' + items.map(function (x) {
        return '<div class="rs-row" draggable="true" data-id="' + x.id + '"><span class="handle" aria-label="Drag to reorder">⋮⋮</span><span class="tm">' + esc(WP.fmtTime(x.time)) + '</span><div><b>' + esc(x.activity) + '</b>' + (x.notes ? '<div class="small mute">' + esc(x.notes) + '</div>' : '') + '</div><div class="resp small">' + esc(x.responsible || '') + (x.ownerId ? '<div class="mute">' + esc(WP.memberName(x.ownerId)) + '</div>' : '') + '</div>' +
          '<select class="st" data-st="' + x.id + '" style="min-height:34px;font-size:14px">' + WP.C.runStatus.map(function (s) { return '<option' + (x.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select><span class="ac row" style="gap:4px"><button class="btn sm ghost" data-e="' + x.id + '">Edit</button><button class="btn sm ghost danger" data-d="' + x.id + '">Delete</button></span></div>';
      }).join('') + '</div>' : '<div class="card">' + WP.empty('No run-sheet items', 'Build a minute-by-minute schedule for the day: setup, makeup, baraat, ceremony, dinner.', '<button class="btn pri" id="rsAdd2">Add first item</button>') + '</div>'),
      function (r) {
        r.querySelector('#rsEv').onchange = function (e) { st.ev = e.target.value; WP.render(); };
        r.querySelectorAll('#rsAdd,#rsAdd2').forEach(function (x) { x.onclick = function () { rsForm(w, null, st.ev); }; });
        r.querySelector('#rsSort').onclick = async function () { await renumber(w.id, st.ev, items.slice().sort(WP.by('time'))); WP.toast('Sorted by time'); };
        r.querySelector('#rsCopy').onclick = async function () {
          var text = title + '\n' + items.map(function (x) { return WP.fmtTime(x.time) + '  ' + x.activity + (x.responsible ? ' (' + x.responsible + ')' : '') + ' [' + x.status + ']'; }).join('\n');
          try { await navigator.clipboard.writeText(text); WP.toast('Run sheet copied. Paste it into WhatsApp or email.', 'ok'); } catch (e) { WP.toast('Copy was blocked by the browser', 'bad'); }
        };
        r.querySelector('.hd').addEventListener('click', function (e) { if (e.target.closest('[data-exp]')) WP.exportMenu('run-sheet', title, ev ? WP.fmtDate(ev.date) : '', function () { return items; }, cols)(e); });
        r.querySelectorAll('[data-st]').forEach(function (s) { s.onchange = function () { WP.save('timeline', s.dataset.st, { status: s.value }).catch(function (e) { WP.toast(e.message, 'bad'); }); }; });
        r.querySelectorAll('[data-e]').forEach(function (x) { x.onclick = function () { rsForm(w, WP.get('timeline', x.dataset.e)); }; });
        r.querySelectorAll('[data-d]').forEach(function (x) { x.onclick = function () { var it = WP.get('timeline', x.dataset.d); WP.del('timeline', it.id, it.activity); }; });
        var dragId = null;
        r.querySelectorAll('.rs-row').forEach(function (row) {
          row.addEventListener('dragstart', function (e) { dragId = row.dataset.id; WP.dragging = true; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragId); } catch (x) {} });
          row.addEventListener('dragend', function () { WP.dragging = false; r.querySelectorAll('.drag-over').forEach(function (x) { x.classList.remove('drag-over'); }); if (WP.renderAfterDrag) { WP.renderAfterDrag = false; WP.render(); } });
          row.addEventListener('dragover', function (e) { e.preventDefault(); row.classList.add('drag-over'); });
          row.addEventListener('dragleave', function () { row.classList.remove('drag-over'); });
          row.addEventListener('drop', async function (e) {
            e.preventDefault(); row.classList.remove('drag-over'); WP.dragging = false;
            if (!dragId || dragId === row.dataset.id) return;
            var arr = items.slice(), from = arr.findIndex(function (x) { return x.id === dragId; }), it = arr.splice(from, 1)[0];
            arr.splice(arr.findIndex(function (x) { return x.id === row.dataset.id; }), 0, it);
            await renumber(w.id, st.ev, arr);
          });
        });
      });
  }

  /* ---------- wedding team ---------- */
  function teamTab(b, w) {
    var ids = w.memberIds || [];
    var mem = ids.map(function (id) { return WP.get('team', id); }).filter(Boolean);
    var ts = WP.weddingTasks(w.id);
    var canManage = WP.can('createWeddings') || WP.can('team');
    WP.paint(b,
      '<div class="hd" style="margin-bottom:14px"><h2>Wedding team</h2>' + (canManage ? '<button class="btn pri" id="asg">Assign team members</button>' : '') + '</div>' +
      (mem.length ? '<div class="tbl-wrap"><table class="stack"><thead><tr><th>Member</th><th>Role</th><th class="num">Open tasks</th><th class="num">Overdue</th><th class="num">Completed</th><th>Workload</th></tr></thead><tbody>' + mem.map(function (m) {
        var mine = ts.filter(function (t) { return (t.assignees || []).indexOf(m.id) >= 0; });
        var o = mine.filter(WP.isOpen).length;
        return '<tr><td><span class="row">' + WP.avatar(m.name) + '<b>' + esc(m.name) + '</b>' + (w.plannerId === m.id ? WP.pill('Lead planner', 'pri') : '') + '</span></td><td>' + esc(m.role) + '</td><td class="num">' + o + '</td><td class="num" style="color:' + (mine.filter(WP.isOverdue).length ? 'var(--bad)' : '') + '">' + mine.filter(WP.isOverdue).length + '</td><td class="num">' + mine.filter(WP.isDone).length + '</td><td style="min-width:120px">' + WP.progress(Math.min(100, o * 5), o > 15 ? 'bad' : o > 8 ? 'warn' : 'ok').replace(/<b>.*<\/b>/, '<b>' + (o > 15 ? 'High' : o > 8 ? 'Busy' : 'OK') + '</b>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="card">' + WP.empty('No team assigned', 'Assign planners and coordinators so they can see this wedding and its tasks.') + '</div>') +
      '<p class="small mute">Team members with Project Manager, Event Coordinator or Team Member roles only see weddings they are assigned to. Clients and vendors added here see only the client view.</p>',
      function (r) {
        var a = r.querySelector('#asg');
        if (a) a.onclick = function () {
          WP.openForm({ title: 'Assign team', values: { memberIds: ids }, fields: [{ k: 'memberIds', l: 'Team members, clients and vendors with access', t: 'multi', o: function () { return S.data.team.filter(function (m) { return m.active !== false; }).map(function (m) { return { v: m.id, l: m.name + ' · ' + m.role }; }); } }],
            onSave: function (v) { return WP.save('weddings', w.id, { memberIds: v.memberIds }, { label: WP.weddingTitle(w) + ' team' }); } });
        };
      });
  }

  /* ---------- notes ---------- */
  function noteForm(w, n) {
    WP.openForm({ title: n ? 'Edit note' : 'New note', values: n || { internal: true },
      fields: [{ k: 'title', l: 'Title', req: 1, wide: 1 }, { k: 'body', l: 'Note', t: 'textarea', wide: 1 }, { k: 'internal', l: 'Internal only (hidden from the client portal)', t: 'checkbox', wide: 1 }, { k: 'pinned', l: 'Pin to top', t: 'checkbox', wide: 1 }],
      onSave: function (v) { v.weddingId = w.id; return WP.save('notes', n && n.id, v); } });
  }
  function notesTab(b, w) {
    var notes = S.data.notes.filter(function (n) { return n.weddingId === w.id; }).sort(function (a, c) { return (c.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (c.updatedAt || 0) - (a.updatedAt || 0); });
    WP.paint(b,
      '<div class="hd" style="margin-bottom:14px"><h2>Notes</h2><button class="btn pri" id="addN">' + WP.icon('plus') + 'New note</button></div>' +
      (notes.length ? '<div class="grid g3">' + notes.map(function (n) {
        return '<div class="card"><div class="hd"><h3>' + esc(n.title) + '</h3><span class="row" style="gap:4px">' + (n.pinned ? WP.pill('Pinned', 'pri') : '') + (n.internal ? WP.pill('Internal', 'dark') : WP.pill('Shared with client', 'ok')) + '</span></div><p style="white-space:pre-line;margin:8px 0">' + esc(n.body) + '</p><div class="hd small mute"><span>' + esc(WP.userName(n.updatedBy || n.createdBy)) + ' · ' + esc(WP.ago(n.updatedAt)) + '</span><span><button class="btn sm ghost" data-e="' + n.id + '">Edit</button><button class="btn sm ghost danger" data-d="' + n.id + '">Delete</button></span></div></div>';
      }).join('') + '</div>' : '<div class="card">' + WP.empty('No notes yet', 'Keep meeting notes, ideas and decisions here. Internal notes never appear in the client portal.') + '</div>'),
      function (r) {
        r.querySelector('#addN').onclick = function () { noteForm(w); };
        r.querySelectorAll('[data-e]').forEach(function (x) { x.onclick = function () { noteForm(w, WP.get('notes', x.dataset.e)); }; });
        r.querySelectorAll('[data-d]').forEach(function (x) { x.onclick = function () { var n = WP.get('notes', x.dataset.d); WP.del('notes', n.id, n.title); }; });
      });
  }

  /* ---------- activity ---------- */
  function activityTab(b, w) {
    var acts = S.data.activity.filter(function (a) { return a.weddingId === w.id; }).sort(WP.by('at', 'desc'));
    WP.paint(b, '<div class="card"><h2>Activity history</h2>' + (acts.length ? '<div class="list">' + acts.slice(0, 200).map(function (a) {
      return '<div class="li">' + WP.avatar(a.byName || WP.userName(a.by)) + '<div class="grow"><div class="small"><b>' + esc(a.byName || WP.userName(a.by)) + '</b> ' + esc(a.action) + ' ' + esc(a.entity) + ' <b>' + esc(a.label) + '</b></div><div class="s">' + esc(new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })) + '</div></div></div>';
    }).join('') + '</div>' : WP.empty('No activity yet', 'Every change to this wedding is recorded here.')) + '</div>');
  }

  /* ---------- client portal: planner side ---------- */
  function approvalForm(w, a) {
    WP.openForm({ title: a ? 'Edit approval request' : 'New approval request', values: a || {},
      fields: [{ k: 'title', l: 'What needs approval', req: 1, wide: 1, ph: 'e.g. Mandap decor concept' }, { k: 'details', l: 'Details for the client', t: 'textarea', wide: 1 }],
      extraHtml: a ? '' : '<label class="f wide"><span>Attach image or PDF (optional)</span><input type="file" id="apFile" accept="image/*,application/pdf"></label>',
      onSave: async function (v, m) {
        v.weddingId = w.id;
        if (!a) { v.status = 'Pending'; var f = m.body.querySelector('#apFile'); if (f && f.files[0]) v.file = await WP.uploadFile(f.files[0]); }
        return WP.save('approvals', a && a.id, v);
      } });
  }
  function portalAdmin(b, w) {
    var ap = S.data.approvals.filter(function (a) { return a.weddingId === w.id; }).sort(WP.by('createdAt', 'desc'));
    var msgs = S.data.messages.filter(function (x) { return x.weddingId === w.id; }).sort(WP.by('createdAt'));
    var portal = w.portal || {};
    WP.paint(b,
      '<div class="notice info">The client view shows only what you share: progress, events, run sheet, tasks marked “visible to client”, shared notes and documents, and approval requests. Internal notes, comments, team discussions and vendor prices are never shown. <a href="#portal-' + w.id + '"><b>Open client view</b></a></div>' +
      '<div class="grid g2"><div class="card"><div class="hd"><h2>Approval requests</h2><button class="btn pri sm" id="addAp">New request</button></div>' + (ap.length ? '<div class="list">' + ap.map(function (a) {
        return '<div class="li"><div class="grow"><div class="t">' + esc(a.title) + '</div><div class="s">' + esc(a.details || '') + '</div>' + (a.response ? '<div class="small" style="margin-top:4px"><b>Client:</b> ' + esc(a.response) + '</div>' : '') + '</div>' + WP.pill(a.status) + '<button class="btn sm ghost danger" data-d="' + a.id + '">Delete</button></div>';
      }).join('') + '</div>' : WP.empty('No approval requests', 'Send proposals such as decor concepts or menus for the client to approve.')) + '</div>' +
      '<div class="card"><h2>Portal settings</h2><label class="chk" style="margin:8px 0"><input type="checkbox" id="pB"' + (portal.showBudget ? ' checked' : '') + '> Show budget summary to the client</label><br><label class="chk"><input type="checkbox" id="pV"' + (portal.showVendors ? ' checked' : '') + '> Show vendor names and categories (never prices or contacts)</label>' +
      '<h2 style="margin-top:20px">Messages & requirements from the client</h2><div style="margin-top:10px">' + (msgs.length ? msgs.map(function (x) { return '<div class="comment"><div class="by">' + esc(x.fromClient ? 'Client' : WP.userName(x.createdBy)) + ' · ' + esc(WP.ago(x.createdAt)) + (x.kind ? ' · ' + esc(x.kind) : '') + '</div>' + esc(x.text) + (x.file ? '<div><a href="' + WP.fileUrl(x.file) + '" target="_blank" rel="noopener">' + esc(x.file.name) + '</a></div>' : '') + '</div>'; }).join('') : '<span class="mute small">No messages yet.</span>') + '</div>' +
      '<form id="pMsg" class="row" style="margin-top:8px"><input type="text" id="pMsgT" placeholder="Reply to the client…" style="flex:1"><button class="btn">Send</button></form></div></div>',
      function (r) {
        r.querySelector('#addAp').onclick = function () { approvalForm(w); };
        r.querySelectorAll('[data-d]').forEach(function (x) { x.onclick = function () { var a = WP.get('approvals', x.dataset.d); WP.del('approvals', a.id, a.title); }; });
        r.querySelector('#pB').onchange = function (e) { WP.save('weddings', w.id, { portal: Object.assign({}, portal, { showBudget: e.target.checked }) }, { label: 'Client portal settings' }); };
        r.querySelector('#pV').onchange = function (e) { WP.save('weddings', w.id, { portal: Object.assign({}, portal, { showVendors: e.target.checked }) }, { label: 'Client portal settings' }); };
        r.querySelector('#pMsg').onsubmit = function (e) { e.preventDefault(); var t = r.querySelector('#pMsgT'); if (!t.value.trim()) return; WP.save('messages', null, { weddingId: w.id, text: t.value.trim(), fromClient: false }).then(function () { t.value = ''; }).catch(function (er) { WP.toast(er.message, 'bad'); }); };
      });
  }

  /* ---------- client portal: client view ---------- */
  WP.views.portal = function (root, r) {
    var w = WP.get('weddings', r.id);
    var ok = w && (WP.visibleWeddingIds()[w.id] || WP.can('allWeddings'));
    if (!ok) { root.innerHTML = '<div class="card">' + WP.empty('Wedding not found', 'This link may be wrong, or you have not been given access.') + '</div>'; return; }
    var isClient = !WP.can('workspace');
    var portal = w.portal || {};
    var evs = S.data.events.filter(function (e) { return e.weddingId === w.id; }).sort(WP.by('date'));
    var tasks = WP.weddingTasks(w.id).filter(function (t) { return t.clientVisible; }).sort(WP.by('due'));
    var notes = S.data.notes.filter(function (n) { return n.weddingId === w.id && !n.internal; }).sort(WP.by('updatedAt', 'desc'));
    var docs = S.data.documents.filter(function (d) { return d.weddingId === w.id && d.shared; });
    var ap = S.data.approvals.filter(function (a) { return a.weddingId === w.id; }).sort(WP.by('createdAt', 'desc'));
    var rs = S.data.timeline.filter(function (x) { return x.weddingId === w.id; }).sort(function (a, c) { var ea = WP.get('events', a.eventId), ec = WP.get('events', c.eventId); return ((ea && ea.date) || '') < ((ec && ec.date) || '') ? -1 : ((ea && ea.date) || '') > ((ec && ec.date) || '') ? 1 : a.order - c.order; });
    var msgs = S.data.messages.filter(function (x) { return x.weddingId === w.id; }).sort(WP.by('createdAt'));
    var f = WP.finance(w.id);
    if (w.portalSummary) { var tot = WP.num(w.budget), act = WP.num(w.portalSummary.actual); f = { total: tot, actual: act, paid: WP.num(w.portalSummary.paid), remaining: tot - act, used: WP.pct(act, tot) }; }
    var vend = w.portalVendors || S.data.bookings.filter(function (b) { return b.weddingId === w.id && b.status !== 'Cancelled'; }).map(function (b) { return WP.get('vendors', b.vendorId); }).filter(Boolean);
    var isVendor = WP.myRole() === 'Vendor';
    WP.paint(root,
      (!isClient ? '<div class="notice info">You are previewing the client view of this wedding. <a href="#w-' + w.id + '-portal"><b>Back to workspace</b></a></div>' : '') +
      '<div class="portal-top"><div class="small" style="opacity:.75">' + esc((S.org && S.org.name) || '') + '</div><h1>' + esc(WP.weddingTitle(w)) + '</h1><div style="opacity:.85;margin-top:6px">' + esc(WP.fmtDate(w.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + (w.venue ? ' · ' + esc(w.venue) : '') + (w.city ? ', ' + esc(w.city) : '') + '</div>' +
      '<div style="display:flex;justify-content:center;margin-top:16px">' + WP.ring(WP.weddingProgress(w.id), 110, true) + '</div><div class="small" style="opacity:.8">Planning progress · ' + esc(WP.countdown(w.date)) + '</div></div>' +
      '<div class="grid g2">' +
      '<div class="card"><h2>Schedule of events</h2>' + (evs.length ? '<div class="list">' + evs.map(function (e) { return '<div class="li"><div style="text-align:center;min-width:44px"><div style="font-size:20px;font-weight:800;line-height:1">' + esc(WP.parse(e.date).getDate()) + '</div><div class="s">' + esc(WP.parse(e.date).toLocaleDateString('en-IN', { month: 'short' })) + '</div></div><div class="grow"><div class="t">' + esc(e.name) + '</div><div class="s">' + esc([e.start && WP.fmtTime(e.start) + (e.end ? ' – ' + WP.fmtTime(e.end) : ''), e.venue, e.dressCode && 'Dress code: ' + e.dressCode].filter(Boolean).join(' · ')) + '</div></div></div>'; }).join('') + '</div>' : WP.empty('Events coming soon', '')) + '</div>' +
      (!isVendor ? '<div class="card"><h2>Approval requests</h2>' + (ap.length ? ap.map(function (a) {
        return '<div class="comment"><div class="hd"><b>' + esc(a.title) + '</b>' + WP.pill(a.status) + '</div><div style="margin:6px 0;white-space:pre-line">' + esc(a.details || '') + '</div>' + (a.file ? (WP.isImage(a.file) ? '<img src="' + WP.fileUrl(a.file) + '" alt="" style="max-width:100%;border-radius:8px">' : '<a href="' + WP.fileUrl(a.file) + '" target="_blank" rel="noopener">' + esc(a.file.name) + '</a>') : '') +
          (a.status === 'Pending' ? '<div class="row" style="margin-top:8px"><input type="text" id="ar_' + a.id + '" placeholder="Comment (optional)" style="flex:1"><button class="btn sm pri" data-ap="' + a.id + '" data-s="Approved">Approve</button><button class="btn sm danger" data-ap="' + a.id + '" data-s="Rejected">Reject</button></div>' : (a.response ? '<div class="small"><b>Your comment:</b> ' + esc(a.response) + '</div>' : '')) + '</div>';
      }).join('') : WP.empty('Nothing to approve', 'Your planner will send proposals here.')) + '</div>' : '') +
      (rs.length ? '<div class="card"><h2>Run sheet</h2><div class="list">' + rs.map(function (x) { var e = WP.get('events', x.eventId); return '<div class="li"><b style="min-width:72px">' + esc(WP.fmtTime(x.time)) + '</b><div class="grow"><div class="t">' + esc(x.activity) + '</div><div class="s">' + esc([e && e.name, x.responsible].filter(Boolean).join(' · ')) + '</div></div>' + WP.pill(x.status) + '</div>'; }).join('') + '</div></div>' : '') +
      (!isVendor ? '<div class="card"><h2>Planning milestones</h2>' + (tasks.length ? '<div class="list">' + tasks.map(function (t) { return '<div class="li"><span class="dot" style="background:' + (WP.isDone(t) ? 'var(--ok)' : 'var(--line)') + '"></span><div class="grow"><div class="t">' + esc(t.title) + '</div><div class="s">' + esc(t.category || '') + (t.due ? ' · ' + esc(WP.fmtShort(t.due)) : '') + '</div></div>' + WP.pill(WP.isDone(t) ? 'Completed' : t.status === 'Not Started' ? 'Planned' : 'In Progress') + '</div>'; }).join('') + '</div>' : WP.empty('Milestones will appear here', '')) + '</div>' : '') +
      (!isVendor && portal.showBudget ? '<div class="card"><h2>Budget summary</h2>' + WP.progress(f.used, f.used > 100 ? 'bad' : '') + '<dl class="kv" style="margin-top:10px"><dt>Total budget</dt><dd>' + esc(WP.money(f.total)) + '</dd><dt>Committed</dt><dd>' + esc(WP.money(f.actual)) + '</dd><dt>Paid so far</dt><dd>' + esc(WP.money(f.paid)) + '</dd><dt>Remaining</dt><dd>' + esc(WP.money(f.remaining)) + '</dd></dl></div>' : '') +
      (!isVendor && portal.showVendors && vend.length ? '<div class="card"><h2>Your vendors</h2><div class="list">' + vend.map(function (v) { return '<div class="li"><div class="grow"><div class="t">' + esc(v.name) + '</div><div class="s">' + esc(v.category) + '</div></div></div>'; }).join('') + '</div></div>' : '') +
      (!isVendor ? '<div class="card"><h2>Updates from your planner</h2>' + (notes.length ? notes.map(function (n) { return '<div class="comment"><div class="by">' + esc(n.title) + ' · ' + esc(WP.ago(n.updatedAt)) + '</div><div style="white-space:pre-line">' + esc(n.body) + '</div></div>'; }).join('') : WP.empty('No updates yet', '')) + '</div>' : '') +
      (!isVendor ? '<div class="card"><h2>Documents & gallery</h2>' + (docs.length ? '<div class="docs-grid">' + docs.map(function (d) { return '<a class="doc" href="' + WP.fileUrl(d) + '" target="_blank" rel="noopener" style="text-decoration:none"><div class="pv">' + (WP.isImage(d) ? '<img src="' + WP.fileUrl(d) + '" alt="" loading="lazy">' : esc((d.name.split('.').pop() || 'FILE').toUpperCase())) + '</div><div class="bd"><span class="n">' + esc(d.name) + '</span></div></a>'; }).join('') + '</div>' : WP.empty('Nothing shared yet', '')) + '</div>' : '') +
      (!isVendor ? '<div class="card"><h2>Requirements, comments & reference images</h2><div>' + (msgs.map(function (x) { return '<div class="comment"><div class="by">' + esc(x.fromClient ? 'You' : 'Your planner') + ' · ' + esc(WP.ago(x.createdAt)) + (x.kind ? ' · ' + esc(x.kind) : '') + '</div>' + esc(x.text) + (x.file ? (WP.isImage(x.file) ? '<img src="' + WP.fileUrl(x.file) + '" alt="" style="max-width:100%;border-radius:8px;margin-top:6px">' : '<div><a href="' + WP.fileUrl(x.file) + '" target="_blank" rel="noopener">' + esc(x.file.name) + '</a></div>') : '') + '</div>'; }).join('') || '<p class="mute small">Send your planner a requirement, a comment or a reference image.</p>') + '</div>' +
        '<form id="cMsg" class="grid-form" style="margin-top:10px"><label class="f"><span>Type</span><select id="cKind"><option>Comment</option><option>Requirement</option><option>Reference image</option></select></label><label class="f wide"><span>Message</span><textarea id="cText" placeholder="Write your message"></textarea></label><label class="f"><span>Image (optional)</span><input type="file" id="cFile" accept="image/*"></label><div class="wide"><button class="btn pri">Send to planner</button></div></form></div>' : '') +
      '</div>',
      function (rt) {
        rt.querySelectorAll('[data-ap]').forEach(function (bt) {
          bt.onclick = async function () {
            var id = bt.dataset.ap, inp = rt.querySelector('#ar_' + id);
            try { await WP.save('approvals', id, { status: bt.dataset.s, response: inp ? inp.value.trim() : '', respondedAt: Date.now(), respondedBy: S.me.id }); WP.toast('Thank you, your response was sent', 'ok'); }
            catch (e) { WP.toast(e.message, 'bad'); }
          };
        });
        var cf = rt.querySelector('#cMsg');
        if (cf) cf.onsubmit = async function (e) {
          e.preventDefault();
          var t = rt.querySelector('#cText').value.trim(), file = rt.querySelector('#cFile').files[0];
          if (!t && !file) { WP.toast('Write a message or choose an image', 'bad'); return; }
          var btn = cf.querySelector('button'); btn.disabled = true;
          try {
            var body = { weddingId: w.id, text: t, kind: rt.querySelector('#cKind').value, fromClient: isClient };
            if (file) body.file = await WP.uploadFile(file);
            await WP.save('messages', null, body);
            rt.querySelector('#cText').value = ''; rt.querySelector('#cFile').value = '';
            WP.toast('Sent to your planner', 'ok');
          } catch (er) { WP.toast(er.message, 'bad'); }
          btn.disabled = false;
        };
      });
  };
})();
