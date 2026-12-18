/* WedPilot – smart to-do list: list, kanban, calendar, timeline; task details; templates; calendar page */
(function () {
  var S = WP.S;

  /* ---------- status changes (progress, recurrence) ---------- */
  WP.setTaskStatus = async function (t, status) {
    if (!t || t.status === status) return;
    var patch = { status: status };
    if (status === 'Completed') { patch.completedAt = Date.now(); patch.completedBy = S.me.id; }
    else { patch.completedAt = null; }
    try {
      await WP.save('tasks', t.id, patch, { label: t.title + ' → ' + status });
      if (status === 'Completed' && t.recurrence && t.recurrence !== 'None' && t.due) {
        var step = { Daily: 1, Weekly: 7, Monthly: 30 }[t.recurrence] || 7;
        var nx = Object.assign({}, t); delete nx.id;
        Object.assign(nx, { status: 'Not Started', due: WP.addDays(t.due, step), start: t.start ? WP.addDays(t.start, step) : '', completedAt: null, completedBy: null, comments: [], subtasks: (t.subtasks || []).map(function (s) { return Object.assign({}, s, { done: false }); }), createdAt: null });
        await WP.save('tasks', null, nx, { label: t.title + ' (next ' + t.recurrence.toLowerCase() + ')' });
        WP.toast('Next ' + t.recurrence.toLowerCase() + ' occurrence created', 'ok');
      }
    } catch (e) { WP.toast(e.message, 'bad'); }
  };

  /* ---------- task form ---------- */
  WP.taskForm = function (t, defaults) {
    var isNew = !t;
    var vals = t ? Object.assign({}, t) : Object.assign({ status: 'Not Started', priority: 'Medium', category: 'Other', recurrence: 'None', start: WP.today() }, defaults || {});
    if (isNew && !vals.assignees) { var me = WP.myMember(); vals.assignees = me && me.role !== 'Client' ? [me.id] : []; }
    WP.openForm({
      title: isNew ? 'New task' : 'Edit task', size: 'lg', values: vals,
      fields: [
        { k: 'title', l: 'Task title', req: 1, wide: 1, max: 200 },
        { k: 'description', l: 'Description', t: 'textarea', wide: 1 },
        { k: 'weddingId', l: 'Wedding project', t: 'select', req: 1, o: WP.opt.weddings },
        { k: 'eventId', l: 'Event / function', t: 'select', dep: 'weddingId', o: function (v) { return v.weddingId ? WP.opt.events(v.weddingId) : []; }, blank: 'Whole wedding' },
        { k: 'category', l: 'Category', t: 'select', o: WP.C.taskCategory, blank: false },
        { k: 'priority', l: 'Priority', t: 'select', o: WP.C.priority, blank: false },
        { k: 'status', l: 'Status', t: 'select', o: WP.C.taskStatus, blank: false },
        { k: 'start', l: 'Start date', t: 'date' }, { k: 'due', l: 'Due date', t: 'date' },
        { k: 'recurrence', l: 'Repeats', t: 'select', o: WP.C.recurrence, blank: false },
        { k: 'remindOn', l: 'Custom reminder on', t: 'date' },
        { k: 'progress', l: 'Completion % (used when there are no subtasks)', t: 'number' },
        { k: 'clientVisible', l: 'Show this task as a milestone in the client portal', t: 'checkbox', wide: 1 },
        { k: 'assignees', l: 'Assigned team members', t: 'multi', o: WP.opt.team, none: 'Add team members under Team & roles' }
      ],
      validate: function (v) {
        var e = {};
        if (v.start && v.due && v.due < v.start) e.due = 'Due date cannot be before the start date';
        if (v.progress !== '' && (v.progress < 0 || v.progress > 100)) e.progress = 'Enter 0 to 100';
        return e;
      },
      onSave: function (v) {
        if (v.status === 'Completed' && (!t || t.status !== 'Completed')) { v.completedAt = Date.now(); v.completedBy = S.me.id; }
        if (isNew) { v.subtasks = []; v.comments = []; v.attachments = []; }
        return WP.save('tasks', t && t.id, v);
      }
    });
  };

  /* ---------- task detail drawer ---------- */
  WP.openTask = function (id) {
    var m = WP.modal({ title: 'Task', drawer: true, footer: false, noFocus: true });
    m.refresh = function () {
      var t = WP.get('tasks', id);
      if (!t) { m.close(); return; }
      var w = WP.get('weddings', t.weddingId), ev = WP.get('events', t.eventId);
      var subs = t.subtasks || [], com = t.comments || [], att = t.attachments || [];
      m.el.querySelector('.mh h2').textContent = t.title;
      WP.paint(m.body,
        '<div class="row" style="margin-bottom:12px">' + WP.pill(t.status) + WP.pill(t.priority) + (WP.isOverdue(t) ? WP.pill('Overdue') : '') + (t.recurrence && t.recurrence !== 'None' ? WP.pill('Repeats ' + t.recurrence.toLowerCase(), 'info') : '') + (t.clientVisible ? WP.pill('Client can see', 'ok') : '') + '</div>' +
        '<div class="row" style="margin-bottom:14px"><select id="tdStatus" style="width:auto">' + WP.C.taskStatus.map(function (s) { return '<option' + (t.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
        (t.status !== 'Completed' ? '<button class="btn pri sm" id="tdDone">' + WP.icon('check', 16) + 'Mark complete</button>' : '') + '<button class="btn sm" id="tdEdit">Edit</button><button class="btn sm danger" id="tdDel">Delete</button></div>' +
        WP.progress(WP.taskPct(t)) +
        '<dl class="kv" style="margin:14px 0">' + [['Wedding', w && WP.weddingTitle(w)], ['Event', ev && ev.name], ['Category', t.category], ['Assigned', (t.assignees || []).map(WP.memberName).filter(Boolean).join(', ') || 'Unassigned'], ['Start', WP.fmtDate(t.start)], ['Due', t.due ? WP.fmtDate(t.due) + ' · ' + WP.countdown(t.due) : ''], ['Reminder', WP.fmtDate(t.remindOn)]].map(function (x) { return x[1] ? '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd>' : ''; }).join('') + '</dl>' +
        (t.description ? '<p style="white-space:pre-line">' + esc(t.description) + '</p>' : '') +
        '<h3 style="margin-top:16px">Checklist · ' + subs.filter(function (s) { return s.done; }).length + '/' + subs.length + '</h3><div>' + subs.map(function (s) {
          return '<div class="sub-li ' + (s.done ? 'done' : '') + '"><input type="checkbox" data-sub="' + esc(s.id) + '"' + (s.done ? ' checked' : '') + ' aria-label="Done"><span style="flex:1">' + esc(s.title) + '</span><button class="btn sm ghost danger" data-subdel="' + esc(s.id) + '" aria-label="Remove subtask">✕</button></div>';
        }).join('') + '</div><form id="subForm" class="row" style="margin:6px 0 18px"><input type="text" id="subNew" placeholder="Add a subtask" style="flex:1"><button class="btn sm">Add</button></form>' +
        '<div class="hd"><h3>Attachments</h3><button class="btn sm" id="attAdd"' + (S.assets ? '' : ' disabled title="Uploading needs Editor access"') + '>Upload</button></div><div class="docs-grid" style="margin:8px 0 18px">' + (att.map(function (a, i) {
          return '<div class="doc"><a class="pv" href="' + WP.fileUrl(a) + '" target="_blank" rel="noopener">' + (WP.isImage(a) ? '<img src="' + WP.fileUrl(a) + '" alt="">' : esc((a.name.split('.').pop() || 'FILE').toUpperCase())) + '</a><div class="bd"><span class="n">' + esc(a.name) + '</span><button class="btn sm ghost danger" data-attdel="' + i + '">Remove</button></div></div>';
        }).join('') || '<span class="mute small">No files attached.</span>') + '</div>' +
        '<h3>Comments</h3><div style="margin:8px 0">' + (com.map(function (c) {
          return '<div class="comment"><div class="by">' + esc(c.byName || WP.userName(c.by)) + ' · ' + esc(WP.ago(c.at)) + '</div><div style="white-space:pre-line">' + esc(c.text) + '</div></div>';
        }).join('') || '<span class="mute small">No comments yet. Comments are internal and never shown to clients.</span>') + '</div>' +
        '<form id="comForm"><textarea id="comNew" placeholder="Write a comment…" style="min-height:70px"></textarea><div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn sm pri">Comment</button></div></form>' +
        '<p class="small mute" style="margin-top:16px">Created ' + esc(WP.ago(t.createdAt)) + ' by ' + esc(WP.userName(t.createdBy)) + (t.updatedAt ? ' · updated ' + esc(WP.ago(t.updatedAt)) : '') + '</p>',
        function (r) {
          var save = function (patch, label) { return WP.save('tasks', t.id, patch, { label: label || t.title }).catch(function (e) { WP.toast(e.message, 'bad'); }); };
          r.querySelector('#tdStatus').onchange = function (e) { WP.setTaskStatus(t, e.target.value); };
          var d = r.querySelector('#tdDone'); if (d) d.onclick = function () { WP.setTaskStatus(t, 'Completed'); };
          r.querySelector('#tdEdit').onclick = function () { WP.taskForm(WP.get('tasks', id)); };
          r.querySelector('#tdDel').onclick = async function () { if (await WP.del('tasks', t.id, t.title)) m.close(); };
          r.querySelectorAll('[data-sub]').forEach(function (c) { c.onchange = function () { save({ subtasks: subs.map(function (s) { return s.id === c.dataset.sub ? Object.assign({}, s, { done: c.checked }) : s; }) }); }; });
          r.querySelectorAll('[data-subdel]').forEach(function (c) { c.onclick = function () { save({ subtasks: subs.filter(function (s) { return s.id !== c.dataset.subdel; }) }); }; });
          r.querySelector('#subForm').onsubmit = function (e) { e.preventDefault(); var i = r.querySelector('#subNew'), v = i.value.trim(); if (!v) return; i.value = ''; save({ subtasks: subs.concat([{ id: WP.uid(), title: v, done: false }]) }); };
          r.querySelector('#comForm').onsubmit = function (e) { e.preventDefault(); var i = r.querySelector('#comNew'), v = i.value.trim(); if (!v) return; i.value = ''; save({ comments: com.concat([{ id: WP.uid(), text: v, by: S.me.id, byName: WP.myName(), at: Date.now() }]) }, 'comment on ' + t.title); };
          r.querySelector('#attAdd').onclick = async function () {
            var files = await WP.pickFiles('', true); if (!files.length) return;
            WP.toast('Uploading ' + files.length + ' file(s)…');
            try { var up = []; for (var i = 0; i < files.length; i++) up.push(await WP.uploadFile(files[i])); await save({ attachments: att.concat(up) }, 'attachment on ' + t.title); WP.toast('Uploaded', 'ok'); }
            catch (e) { WP.toast(e.message || 'Upload failed', 'bad'); }
          };
          r.querySelectorAll('[data-attdel]').forEach(function (c) {
            c.onclick = async function () {
              if (!(await WP.confirm('Remove attachment?', 'The file will be removed from this task.', 'Remove'))) return;
              var a = att[+c.dataset.attdel];
              await save({ attachments: att.filter(function (_, i) { return i !== +c.dataset.attdel; }) });
              if (a && a.assetId && S.assets) S.assets.delete(a.assetId).catch(function () {});
            };
          });
        });
    };
    m.refresh();
  };

  /* ---------- task board (shared by wedding tab and All tasks page) ---------- */
  function filtered(st, base) {
    var q = (st.q || '').toLowerCase(), me = WP.myMember();
    return base.filter(function (t) {
      if (st.status === 'open' && !WP.isOpen(t)) return false;
      if (st.status === 'overdue' && !WP.isOverdue(t)) return false;
      if (st.status && st.status !== 'open' && st.status !== 'overdue' && t.status !== st.status) return false;
      if (st.priority && t.priority !== st.priority) return false;
      if (st.category && t.category !== st.category) return false;
      if (st.event && (t.eventId || '') !== (st.event === 'none' ? '' : st.event)) return false;
      if (st.wedding && t.weddingId !== st.wedding) return false;
      if (st.assignee === 'me' && !(me && (t.assignees || []).indexOf(me.id) >= 0)) return false;
      if (st.assignee === 'none' && (t.assignees || []).length) return false;
      if (st.assignee && st.assignee !== 'me' && st.assignee !== 'none' && (t.assignees || []).indexOf(st.assignee) < 0) return false;
      if (q && [t.title, t.description, t.category].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  var prioRank = { Urgent: 0, High: 1, Medium: 2, Low: 3 };

  WP.taskBoard = function (root, opt) {
    var key = opt.weddingId || 'all';
    var st = WP.ui.tasks[key] = WP.ui.tasks[key] || { view: 'list', status: opt.weddingId ? '' : 'open', sort: 'due', sel: {}, month: WP.today().slice(0, 7) };
    var base = opt.weddingId ? WP.weddingTasks(opt.weddingId) : WP.inScope(S.data.tasks);
    var list = filtered(st, base);
    list.sort(function (a, b) {
      if (st.sort === 'priority') return (prioRank[a.priority] - prioRank[b.priority]) || ((a.due || '9') < (b.due || '9') ? -1 : 1);
      if (st.sort === 'title') return a.title.localeCompare(b.title);
      if (st.sort === 'created') return (b.createdAt || 0) - (a.createdAt || 0);
      return (a.due || '9999') < (b.due || '9999') ? -1 : (a.due || '9999') > (b.due || '9999') ? 1 : prioRank[a.priority] - prioRank[b.priority];
    });
    var evOpts = opt.weddingId ? WP.opt.events(opt.weddingId) : [];
    var selIds = Object.keys(st.sel).filter(function (id) { return st.sel[id] && list.some(function (t) { return t.id === id; }); });
    var total = base.filter(function (t) { return t.status !== 'Cancelled'; }), doneN = total.filter(WP.isDone).length;
    var sel = function (id, label, opts, v) { return '<select id="' + id + '" aria-label="' + label + '"><option value="">' + label + '</option>' + opts.map(function (o) { o = typeof o === 'string' ? { v: o, l: o } : o; return '<option value="' + esc(o.v) + '"' + (v === o.v ? ' selected' : '') + '>' + esc(o.l) + '</option>'; }).join('') + '</select>'; };
    var cols = [{ l: 'Task', k: 'title' }, { l: 'Wedding', v: function (t) { return WP.weddingTitle(WP.get('weddings', t.weddingId)); } }, { l: 'Event', v: function (t) { var e = WP.get('events', t.eventId); return e ? e.name : ''; } }, { l: 'Category', k: 'category' }, { l: 'Assigned', v: function (t) { return (t.assignees || []).map(WP.memberName).join(', '); } }, { l: 'Start', k: 'start' }, { l: 'Due', k: 'due' }, { l: 'Priority', k: 'priority' }, { l: 'Status', k: 'status' }, { l: 'Done %', v: WP.taskPct }];

    var body = '';
    if (!base.length) body = '<div class="card">' + WP.empty('No tasks yet', opt.weddingId ? 'Add tasks one by one, or load a ready-made checklist template.' : 'Create a wedding and pick a checklist template to get started.', opt.weddingId ? '<button class="btn pri" id="tbNew2">Add task</button> <button class="btn" id="tbTpl2">Load template</button>' : '') + '</div>';
    else if (st.view === 'kanban') body = kanban(list);
    else if (st.view === 'calendar') body = calendar(list, st);
    else if (st.view === 'timeline') body = gantt(list);
    else body = listView(list, st, !opt.weddingId);

    WP.paint(root,
      (opt.title ? '<div class="page-hd"><div><h1>' + esc(opt.title) + '</h1><p>' + list.length + ' tasks shown · ' + doneN + ' of ' + total.length + ' completed</p></div><div class="row">' + WP.exportButtons() + '<button class="btn pri" id="tbNew">' + WP.icon('plus') + 'New task</button></div></div>' :
        '<div class="hd" style="margin-bottom:12px"><div><h2>To-do list</h2><div class="small mute">' + doneN + ' of ' + total.length + ' tasks completed · ' + base.filter(WP.isOverdue).length + ' overdue</div></div><div class="row">' + WP.exportButtons() + '<button class="btn" id="tbTpl">Load template</button><button class="btn" id="tbSaveTpl">Save as template</button><button class="btn pri" id="tbNew">' + WP.icon('plus') + 'New task</button></div></div>') +
      '<div class="filters"><div class="seg">' + [['list', 'List'], ['kanban', 'Board'], ['calendar', 'Calendar'], ['timeline', 'Timeline']].map(function (v) { return '<button data-view="' + v[0] + '" class="' + (st.view === v[0] ? 'on' : '') + '">' + v[1] + '</button>'; }).join('') + '</div>' +
      '<input type="search" id="tq_' + key + '" data-live="1" placeholder="Search tasks" value="' + esc(st.q || '') + '">' +
      (!opt.weddingId ? sel('fWed', 'All weddings', WP.opt.weddings(), st.wedding) : '') +
      sel('fStatus', 'Any status', [{ v: 'open', l: 'Open (not done)' }, { v: 'overdue', l: 'Overdue' }].concat(WP.C.taskStatus), st.status) +
      sel('fPrio', 'Any priority', WP.C.priority, st.priority) + sel('fCat', 'Any category', WP.C.taskCategory, st.category) +
      (opt.weddingId ? sel('fEv', 'Any event', [{ v: 'none', l: 'Whole wedding' }].concat(evOpts), st.event) : '') +
      sel('fAs', 'Anyone', [{ v: 'me', l: 'Assigned to me' }, { v: 'none', l: 'Unassigned' }].concat(WP.opt.team()), st.assignee) +
      (st.view === 'list' ? sel('fSort', 'Sort: due date', [{ v: 'priority', l: 'Sort: priority' }, { v: 'title', l: 'Sort: title' }, { v: 'created', l: 'Sort: newest' }], st.sort === 'due' ? '' : st.sort) : '') +
      ((st.q || st.priority || st.category || st.event || st.assignee || st.wedding || st.status) ? '<button class="btn sm ghost" id="fClear">Clear filters</button>' : '') + '</div>' +
      body +
      (selIds.length && st.view === 'list' ? '<div class="sel-bar"><b>' + selIds.length + ' selected</b><span class="spacer"></span><select id="bStatus"><option value="">Set status…</option>' + WP.C.taskStatus.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select><select id="bPrio"><option value="">Set priority…</option>' + WP.C.priority.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select><select id="bAs"><option value="">Assign to…</option>' + WP.opt.team().map(function (o) { return '<option value="' + esc(o.v) + '">' + esc(o.l) + '</option>'; }).join('') + '</select><input type="date" id="bDue" aria-label="Set due date" style="width:auto;min-height:34px"><button class="btn sm danger solid" id="bDel">Delete</button><button class="btn sm" id="bClr">Clear</button></div>' : ''),
      function (r) {
        var set = function (k) { return function (e) { st[k] = e.target.value; st.sel = {}; WP.render(); }; };
        r.querySelectorAll('[data-view]').forEach(function (b) { b.onclick = function () { st.view = b.dataset.view; WP.render(); }; });
        r.querySelector('#tq_' + key).oninput = function (e) { st.q = e.target.value; WP.render(); };
        [['fWed', 'wedding'], ['fStatus', 'status'], ['fPrio', 'priority'], ['fCat', 'category'], ['fEv', 'event'], ['fAs', 'assignee']].forEach(function (p) { var el = r.querySelector('#' + p[0]); if (el) el.onchange = set(p[1]); });
        var fs = r.querySelector('#fSort'); if (fs) fs.onchange = function (e) { st.sort = e.target.value || 'due'; WP.render(); };
        var fc = r.querySelector('#fClear'); if (fc) fc.onclick = function () { ['q', 'priority', 'category', 'event', 'assignee', 'wedding', 'status'].forEach(function (k) { st[k] = ''; }); WP.render(); };
        r.querySelectorAll('#tbNew,#tbNew2').forEach(function (b) { b.onclick = function () { WP.taskForm(null, { weddingId: opt.weddingId || st.wedding || '' }); }; });
        r.querySelectorAll('#tbTpl,#tbTpl2').forEach(function (b) { b.onclick = function () { pickTemplate(opt.weddingId); }; });
        var stb = r.querySelector('#tbSaveTpl'); if (stb) stb.onclick = function () { saveAsTemplate(opt.weddingId); };
        r.querySelectorAll('[data-task]').forEach(function (a) { a.addEventListener('click', function (e) { if (e.target.closest('input,select,button')) return; e.preventDefault(); WP.openTask(a.dataset.task); }); });
        r.querySelectorAll('[data-chk]').forEach(function (c) { c.onchange = function () { WP.setTaskStatus(WP.get('tasks', c.dataset.chk), c.checked ? 'Completed' : 'In Progress'); }; });
        r.querySelectorAll('[data-sel]').forEach(function (c) { c.onchange = function () { st.sel[c.dataset.sel] = c.checked; WP.render(); }; });
        var sa = r.querySelector('#selAll'); if (sa) sa.onchange = function () { list.forEach(function (t) { st.sel[t.id] = sa.checked; }); WP.render(); };
        r.querySelector('.filters').previousElementSibling.addEventListener('click', function (e) { if (e.target.closest('[data-exp]')) WP.exportMenu('tasks', 'Tasks', opt.weddingId ? WP.weddingTitle(WP.get('weddings', opt.weddingId)) : (S.org || {}).name, function () { return list; }, cols)(e); });
        // bulk
        var bulk = async function (fn, label) {
          var items = selIds.map(function (id) { return WP.get('tasks', id); }).filter(Boolean);
          await WP.runBatched(items, fn, label);
          st.sel = {}; WP.render(); WP.toast(items.length + ' tasks updated', 'ok');
        };
        var bs = r.querySelector('#bStatus'); if (bs) bs.onchange = function () { var v = bs.value; bulk(function (t) { return WP.save('tasks', t.id, { status: v, completedAt: v === 'Completed' ? Date.now() : null, completedBy: v === 'Completed' ? S.me.id : null }, { silent: true }); }, 'Updating'); };
        var bp = r.querySelector('#bPrio'); if (bp) bp.onchange = function () { var v = bp.value; bulk(function (t) { return WP.save('tasks', t.id, { priority: v }, { silent: true }); }, 'Updating'); };
        var ba = r.querySelector('#bAs'); if (ba) ba.onchange = function () { var v = ba.value; bulk(function (t) { var a = (t.assignees || []).slice(); if (a.indexOf(v) < 0) a.push(v); return WP.save('tasks', t.id, { assignees: a }, { silent: true }); }, 'Assigning'); };
        var bd = r.querySelector('#bDue'); if (bd) bd.onchange = function () { var v = bd.value; if (v) bulk(function (t) { return WP.save('tasks', t.id, { due: v }, { silent: true }); }, 'Updating'); };
        var bx = r.querySelector('#bDel'); if (bx) bx.onclick = async function () { if (await WP.confirm('Delete ' + selIds.length + ' tasks?', 'This cannot be undone.')) bulk(function (t) { return WP.remove('tasks', t.id, { silent: true }); }, 'Deleting'); };
        var bc = r.querySelector('#bClr'); if (bc) bc.onclick = function () { st.sel = {}; WP.render(); };
        if (st.view === 'kanban') bindKanban(r);
        if (st.view === 'calendar') bindCalendar(r, st);
      });
  };

  function listView(list, st, showWedding) {
    if (!list.length) return '<div class="card">' + WP.empty('No tasks match', 'Change the filters to see more tasks.') + '</div>';
    var all = list.every(function (t) { return st.sel[t.id]; });
    return '<div class="tbl-wrap"><table class="stack"><thead><tr><th style="width:36px"><input type="checkbox" id="selAll" aria-label="Select all"' + (all ? ' checked' : '') + '></th><th style="width:36px">Done</th><th>Task</th>' + (showWedding ? '<th>Wedding</th>' : '<th>Event</th>') + '<th>Assigned</th><th>Due</th><th>Priority</th><th>Status</th><th style="min-width:110px">Progress</th></tr></thead><tbody>' +
      list.slice(0, 500).map(function (t) {
        var w = WP.get('weddings', t.weddingId), e = WP.get('events', t.eventId), late = WP.isOverdue(t);
        return '<tr class="click" data-task="' + t.id + '"><td><input type="checkbox" data-sel="' + t.id + '" aria-label="Select"' + (st.sel[t.id] ? ' checked' : '') + '></td><td><input type="checkbox" data-chk="' + t.id + '" aria-label="Completed"' + (WP.isDone(t) ? ' checked' : '') + '></td>' +
          '<td><b style="' + (WP.isDone(t) ? 'text-decoration:line-through;color:var(--mute)' : '') + '">' + esc(t.title) + '</b><div class="small mute">' + esc(t.category || '') + ((t.subtasks || []).length ? ' · ' + t.subtasks.filter(function (s) { return s.done; }).length + '/' + t.subtasks.length + ' subtasks' : '') + ((t.comments || []).length ? ' · ' + t.comments.length + ' comments' : '') + ((t.attachments || []).length ? ' · ' + t.attachments.length + ' files' : '') + '</div></td>' +
          '<td>' + esc(showWedding ? WP.weddingTitle(w) : (e ? e.name : '')) + '</td><td>' + WP.avatars(t.assignees) + '</td>' +
          '<td style="white-space:nowrap;color:' + (late ? 'var(--bad);font-weight:700' : '') + '">' + esc(t.due ? WP.fmtShort(t.due) : '—') + (late ? '<div class="small">' + esc(WP.countdown(t.due)) + '</div>' : '') + '</td><td>' + WP.pill(t.priority) + '</td><td>' + WP.pill(t.status) + '</td><td>' + WP.progress(WP.taskPct(t)) + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (list.length > 500 ? '<p class="small mute">Showing the first 500. Use filters to narrow down.</p>' : '');
  }

  function kanban(list) {
    var cols = WP.C.taskStatus;
    return '<div class="kanban">' + cols.map(function (s) {
      var items = list.filter(function (t) { return t.status === s; });
      return '<div class="kcol" data-col="' + esc(s) + '"><h3><span>' + esc(s) + '</span><span class="pill">' + items.length + '</span></h3>' + items.slice(0, 150).map(function (t) {
        var w = WP.get('weddings', t.weddingId);
        return '<div class="kcard" draggable="true" data-task="' + t.id + '" data-id="' + t.id + '"><div class="t">' + esc(t.title) + '</div><div class="small mute">' + esc(WP.weddingTitle(w)) + ' · ' + esc(t.category || '') + '</div><div class="hd">' + WP.pill(t.priority) + '<span class="small" style="color:' + (WP.isOverdue(t) ? 'var(--bad);font-weight:700' : 'var(--mute)') + '">' + esc(t.due ? WP.fmtShort(t.due) : '') + '</span>' + WP.avatars(t.assignees) + '</div>' + ((t.subtasks || []).length ? WP.progress(WP.taskPct(t)) : '') + '</div>';
      }).join('') + '</div>';
    }).join('') + '</div><p class="small mute">Drag cards between columns to change their status.</p>';
  }
  function bindKanban(r) {
    var id = null;
    r.querySelectorAll('.kcard').forEach(function (c) {
      c.addEventListener('dragstart', function (e) { id = c.dataset.id; WP.dragging = true; c.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', id); } catch (x) {} });
      c.addEventListener('dragend', function () { c.classList.remove('dragging'); WP.dragging = false; if (WP.renderAfterDrag) { WP.renderAfterDrag = false; WP.render(); } });
    });
    r.querySelectorAll('.kcol').forEach(function (col) {
      col.addEventListener('dragover', function (e) { e.preventDefault(); col.classList.add('drop'); });
      col.addEventListener('dragleave', function () { col.classList.remove('drop'); });
      col.addEventListener('drop', function (e) { e.preventDefault(); col.classList.remove('drop'); WP.dragging = false; if (id) WP.setTaskStatus(WP.get('tasks', id), col.dataset.col); id = null; });
    });
  }

  function monthGrid(month) {
    var p = month.split('-').map(Number), first = new Date(p[0], p[1] - 1, 1);
    var start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
    var days = [];
    for (var i = 0; i < 42; i++) { var d = new Date(start); d.setDate(start.getDate() + i); days.push(WP.ymd(d)); }
    if (days[35].slice(0, 7) !== month) days = days.slice(0, 35);
    return { days: days, label: first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) };
  }
  function shiftMonth(m, n) { var p = m.split('-').map(Number); var d = new Date(p[0], p[1] - 1 + n, 1); return WP.ymd(d).slice(0, 7); }
  WP.monthGrid = monthGrid; WP.shiftMonth = shiftMonth;
  function calendar(list, st) {
    var g = monthGrid(st.month), T = WP.today();
    return '<div class="hd" style="margin-bottom:10px"><div class="row"><button class="btn sm" data-mo="-1" aria-label="Previous month">‹</button><h2 style="min-width:170px;text-align:center">' + esc(g.label) + '</h2><button class="btn sm" data-mo="1" aria-label="Next month">›</button><button class="btn sm ghost" data-mo="0">Today</button></div><span class="small mute">Drag a task to another day to change its due date.</span></div>' +
      '<div class="cal">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (d) { return '<div class="dh">' + d + '</div>'; }).join('') + g.days.map(function (d) {
        var ts = list.filter(function (t) { return t.due === d; });
        return '<div class="day ' + (d.slice(0, 7) !== st.month ? 'out ' : '') + (d === T ? 'today' : '') + '" data-day="' + d + '"><span class="dn">' + (+d.slice(8)) + '</span>' + ts.slice(0, 4).map(function (t) {
          return '<div class="ev t ' + (WP.isDone(t) ? 'done' : WP.isOverdue(t) ? 'late' : '') + '" draggable="true" data-task="' + t.id + '" data-id="' + t.id + '" title="' + esc(t.title) + '">' + esc(t.title) + '</div>';
        }).join('') + (ts.length > 4 ? '<div class="small mute">+' + (ts.length - 4) + ' more</div>' : '') + '</div>';
      }).join('') + '</div>';
  }
  function bindCalendar(r, st) {
    r.querySelectorAll('[data-mo]').forEach(function (b) { b.onclick = function () { st.month = +b.dataset.mo ? shiftMonth(st.month, +b.dataset.mo) : WP.today().slice(0, 7); WP.render(); }; });
    var id = null;
    r.querySelectorAll('.ev[draggable]').forEach(function (c) {
      c.addEventListener('dragstart', function (e) { id = c.dataset.id; WP.dragging = true; try { e.dataTransfer.setData('text/plain', id); } catch (x) {} });
      c.addEventListener('dragend', function () { WP.dragging = false; if (WP.renderAfterDrag) { WP.renderAfterDrag = false; WP.render(); } });
    });
    r.querySelectorAll('.day').forEach(function (d) {
      d.addEventListener('dragover', function (e) { e.preventDefault(); d.classList.add('drop'); });
      d.addEventListener('dragleave', function () { d.classList.remove('drop'); });
      d.addEventListener('drop', function (e) {
        e.preventDefault(); d.classList.remove('drop'); WP.dragging = false;
        var t = WP.get('tasks', id); id = null; if (!t || t.due === d.dataset.day) return;
        var patch = { due: d.dataset.day }; if (t.start && t.start > d.dataset.day) patch.start = d.dataset.day;
        WP.save('tasks', t.id, patch, { label: t.title + ' moved to ' + WP.fmtShort(d.dataset.day) }).catch(function (er) { WP.toast(er.message, 'bad'); });
      });
    });
  }

  function gantt(list) {
    var dated = list.filter(function (t) { return t.due; }).slice(0, 200);
    if (!dated.length) return '<div class="card">' + WP.empty('No dated tasks', 'Give tasks a start and due date to see them on the timeline.') + '</div>';
    var min = dated.reduce(function (m, t) { var s = t.start && t.start < t.due ? t.start : t.due; return s < m ? s : m; }, dated[0].due);
    var max = dated.reduce(function (m, t) { return t.due > m ? t.due : m; }, dated[0].due);
    min = WP.addDays(min, -2); max = WP.addDays(max, 2);
    var span = Math.max(7, WP.daysBetween(min, max));
    var x = function (d) { return WP.daysBetween(min, d) / span * 100; };
    var ticks = [], step = span > 300 ? 30 : span > 90 ? 14 : 7;
    for (var i = 0; i <= span; i += step) ticks.push(WP.addDays(min, i));
    var T = WP.today();
    return '<div class="gantt"><div class="gr"><div class="gl mute">Task</div><div class="gt gh">' + ticks.map(function (d) { return '<span style="left:' + x(d) + '%">' + esc(WP.fmtShort(d)) + '</span>'; }).join('') + '</div></div>' +
      dated.sort(WP.by('due')).map(function (t) {
        var s = t.start && t.start <= t.due ? t.start : WP.addDays(t.due, -1);
        return '<div class="gr"><div class="gl" data-task="' + t.id + '" title="' + esc(t.title) + '">' + esc(t.title) + '</div><div class="gt">' + (T >= min && T <= max ? '<span class="now" style="left:' + x(T) + '%"></span>' : '') + '<span class="gb ' + (WP.isDone(t) ? 'done' : WP.isOverdue(t) ? 'late' : '') + '" data-task="' + t.id + '" style="left:' + x(s) + '%;width:' + Math.max(0.8, x(t.due) - x(s)) + '%" title="' + esc(t.title + ': ' + WP.fmtShort(s) + ' – ' + WP.fmtShort(t.due)) + '"></span></div></div>';
      }).join('') + '</div><div class="legend"><span><span class="dot" style="background:var(--pri)"></span>Open</span><span><span class="dot" style="background:var(--ok)"></span>Completed</span><span><span class="dot" style="background:var(--bad)"></span>Overdue</span><span><span class="dot" style="background:var(--bad);opacity:.6"></span>Today line</span></div>';
  }

  WP.views.tasks = function (root) { WP.taskBoard(root, { title: 'All tasks' }); };

  /* ---------- templates ---------- */
  WP.allTemplates = function () { return WP.SYSTEM_TEMPLATES.concat(S.data.templates.slice().sort(WP.by('name'))); };
  function pickTemplate(wid) {
    var w = WP.get('weddings', wid);
    WP.openForm({
      title: 'Load checklist template', values: { tpl: 'sys-complete' },
      fields: [{ k: 'tpl', l: 'Template', t: 'select', req: 1, wide: 1, blank: false, o: function () { return WP.allTemplates().map(function (t) { return { v: t.id, l: t.name + ' · ' + t.tasks.length + ' tasks' }; }); } }],
      extraHtml: '<p class="small mute wide">Due dates are set from the wedding date (' + esc(WP.fmtDate(w && w.date) || 'not set') + '). Tasks for phases already past will show as overdue so nothing is missed.</p>',
      saveLabel: 'Add tasks', success: 'Checklist added',
      onSave: function (v) { return WP.applyTemplate(wid, WP.allTemplates().find(function (t) { return t.id === v.tpl; })); }
    });
  }
  function saveAsTemplate(wid) {
    var w = WP.get('weddings', wid), ts = WP.weddingTasks(wid).filter(function (t) { return t.status !== 'Cancelled'; });
    if (!ts.length) { WP.toast('This wedding has no tasks to save', 'bad'); return; }
    WP.openForm({ title: 'Save tasks as a reusable template', values: { name: WP.weddingTitle(w) + ' checklist' },
      fields: [{ k: 'name', l: 'Template name', req: 1, wide: 1 }, { k: 'description', l: 'Description', t: 'textarea', wide: 1 }],
      success: 'Template saved',
      onSave: function (v) {
        v.tasks = ts.map(function (t) { return { title: t.title, category: t.category, priority: t.priority, description: t.description || '', offset: w.date && t.due ? WP.daysBetween(w.date, t.due) : 0 }; });
        return WP.save('templates', null, v);
      } });
  }
  function templateEditor(tpl) {
    var isNew = !tpl || tpl.system;
    var data = { name: tpl ? (tpl.system ? tpl.name + ' (custom)' : tpl.name) : '', description: tpl ? tpl.description : '', tasks: (tpl ? tpl.tasks : []).map(function (t) { return { title: t.title, category: t.category || 'Other', priority: t.priority || 'Medium', offset: t.offset != null && t.offset !== '' ? t.offset : WP.phaseOffset(t.phase), description: t.description || '' }; }) };
    var m = WP.modal({ title: isNew ? 'New template' : 'Edit template', size: 'lg' });
    function readRows() {
      data.name = m.body.querySelector('#tpName').value; data.description = m.body.querySelector('#tpDesc').value;
      data.tasks = Array.from(m.body.querySelectorAll('.tpl-task')).map(function (row) {
        return { title: row.querySelector('[data-k=title]').value.trim(), category: row.querySelector('[data-k=category]').value, offset: WP.num(row.querySelector('[data-k=offset]').value), priority: 'Medium' };
      });
    }
    function paint() {
      m.body.innerHTML = '<div class="grid-form"><label class="f req wide"><span>Template name</span><input type="text" id="tpName" value="' + esc(data.name) + '"><span class="err-msg" id="tpErr"></span></label><label class="f wide"><span>Description</span><input type="text" id="tpDesc" value="' + esc(data.description || '') + '"></label></div>' +
        '<div class="hd" style="margin:16px 0 8px"><h3>' + data.tasks.length + ' tasks</h3><span class="small mute">Days relative to the wedding date (−30 = a month before)</span></div>' +
        data.tasks.map(function (t, i) {
          return '<div class="tpl-task"><input type="text" data-k="title" value="' + esc(t.title) + '" placeholder="Task title" aria-label="Task title"><select data-k="category" aria-label="Category">' + WP.C.taskCategory.map(function (c) { return '<option' + (c === t.category ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select><input type="number" data-k="offset" value="' + esc(t.offset) + '" aria-label="Days from wedding"><button class="btn sm ghost danger" data-rm="' + i + '" aria-label="Remove task">✕</button></div>';
        }).join('') + '<button class="btn sm" id="tpAdd">' + WP.icon('plus', 14) + 'Add task</button>';
      m.body.querySelector('#tpAdd').onclick = function () { readRows(); data.tasks.push({ title: '', category: 'Other', offset: -30, priority: 'Medium' }); paint(); var ins = m.body.querySelectorAll('[data-k=title]'); ins[ins.length - 1].focus(); };
      m.body.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = function () { readRows(); data.tasks.splice(+b.dataset.rm, 1); paint(); }; });
    }
    paint();
    m.foot.innerHTML = '<button class="btn" data-c>Cancel</button><button class="btn pri" data-s>Save template</button>';
    m.foot.querySelector('[data-c]').onclick = function () { m.close(); };
    m.foot.querySelector('[data-s]').onclick = async function () {
      readRows();
      if (!data.name.trim()) { m.body.querySelector('#tpErr').textContent = 'Name is required'; return; }
      var body = { name: data.name.trim(), description: data.description, tasks: data.tasks.filter(function (t) { return t.title; }) };
      try { await WP.save('templates', isNew ? null : tpl.id, body); m.close(); WP.toast('Template saved', 'ok'); } catch (e) { WP.toast(e.message, 'bad'); }
    };
  }
  WP.views.templates = function (root) {
    var canEdit = WP.can('templates');
    var all = WP.allTemplates();
    WP.paint(root,
      '<div class="page-hd"><div><h1>Checklist templates</h1><p>Ready-made wedding checklists. Duplicate a built-in template to customise it, or build your own.</p></div>' + (canEdit ? '<button class="btn pri" id="tpNew">' + WP.icon('plus') + 'New template</button>' : '') + '</div>' +
      '<div class="grid g3">' + all.map(function (t) {
        var phases = {};
        t.tasks.forEach(function (x) { var k = x.phase ? WP.phaseName(x.phase) : (x.offset < 0 ? Math.round(-x.offset) + ' days before' : x.offset > 0 ? 'After wedding' : 'Wedding day'); phases[k] = (phases[k] || 0) + 1; });
        return '<div class="card"><div class="hd"><h2>' + esc(t.name) + '</h2>' + (t.system ? WP.pill('Built-in', 'dark') : WP.pill('Custom', 'pri')) + '</div><p class="mute small">' + esc(t.description || '') + '</p>' +
          '<details><summary class="small" style="cursor:pointer;font-weight:600">' + t.tasks.length + ' tasks</summary><ul class="small" style="padding-left:18px;max-height:220px;overflow:auto">' + t.tasks.map(function (x) { return '<li>' + esc(x.title) + ' <span class="mute">· ' + esc(x.category || '') + '</span></li>'; }).join('') + '</ul></details>' +
          (canEdit ? '<div class="row" style="margin-top:12px">' + (t.system ? '<button class="btn sm" data-dup="' + t.id + '">Duplicate & customise</button>' : '<button class="btn sm" data-ed="' + t.id + '">Edit</button><button class="btn sm" data-dup="' + t.id + '">Duplicate</button><button class="btn sm danger" data-del="' + t.id + '">Delete</button>') + '</div>' : '') + '</div>';
      }).join('') + '</div>',
      function (r) {
        var n = r.querySelector('#tpNew'); if (n) n.onclick = function () { templateEditor(null); };
        var find = function (id) { return all.find(function (t) { return t.id === id; }); };
        r.querySelectorAll('[data-dup]').forEach(function (b) { b.onclick = function () { var t = find(b.dataset.dup); templateEditor(Object.assign({}, t, { system: true, name: t.name })); }; });
        r.querySelectorAll('[data-ed]').forEach(function (b) { b.onclick = function () { templateEditor(find(b.dataset.ed)); }; });
        r.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () { var t = find(b.dataset.del); WP.del('templates', t.id, t.name); }; });
      });
  };

  /* ---------- organization calendar ---------- */
  WP.ui.calendar = { month: WP.today().slice(0, 7), show: { w: 1, e: 1, t: 1 } };
  WP.views.calendar = function (root) {
    var st = WP.ui.calendar, g = monthGrid(st.month), T = WP.today();
    var ws = WP.visibleWeddings(), evs = WP.inScope(S.data.events), ts = WP.inScope(S.data.tasks).filter(function (t) { return t.status !== 'Cancelled'; });
    WP.paint(root,
      '<div class="page-hd"><div><h1>Calendar</h1><p>Weddings, events and task deadlines across all your projects.</p></div><div class="row">' +
      [['w', 'Weddings'], ['e', 'Events'], ['t', 'Tasks']].map(function (x) { return '<label class="chk"><input type="checkbox" data-show="' + x[0] + '"' + (st.show[x[0]] ? ' checked' : '') + '>' + x[1] + '</label>'; }).join('') + '</div></div>' +
      '<div class="hd" style="margin-bottom:10px"><div class="row"><button class="btn sm" data-mo="-1" aria-label="Previous month">‹</button><h2 style="min-width:170px;text-align:center">' + esc(g.label) + '</h2><button class="btn sm" data-mo="1" aria-label="Next month">›</button><button class="btn sm ghost" data-mo="0">Today</button></div></div>' +
      '<div class="cal">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (d) { return '<div class="dh">' + d + '</div>'; }).join('') + g.days.map(function (d) {
        var items = [];
        if (st.show.w) ws.filter(function (w) { return w.date === d || (w.date < d && w.endDate >= d); }).forEach(function (w) { items.push('<a class="ev w" href="#w-' + w.id + '" title="' + esc(WP.weddingTitle(w)) + '">' + esc(WP.weddingTitle(w)) + '</a>'); });
        if (st.show.e) evs.filter(function (e) { return e.date === d; }).forEach(function (e) { items.push('<a class="ev" href="#w-' + e.weddingId + '-events" title="' + esc(e.name) + '">' + esc((e.start ? WP.fmtTime(e.start) + ' ' : '') + e.name) + '</a>'); });
        if (st.show.t) ts.filter(function (t) { return t.due === d; }).forEach(function (t) { items.push('<div class="ev t ' + (WP.isDone(t) ? 'done' : WP.isOverdue(t) ? 'late' : '') + '" data-task="' + t.id + '" title="' + esc(t.title) + '">' + esc(t.title) + '</div>'); });
        return '<div class="day ' + (d.slice(0, 7) !== st.month ? 'out ' : '') + (d === T ? 'today' : '') + '"><span class="dn">' + (+d.slice(8)) + '</span>' + items.slice(0, 5).join('') + (items.length > 5 ? '<div class="small mute">+' + (items.length - 5) + ' more</div>' : '') + '</div>';
      }).join('') + '</div>',
      function (r) {
        r.querySelectorAll('[data-mo]').forEach(function (b) { b.onclick = function () { st.month = +b.dataset.mo ? shiftMonth(st.month, +b.dataset.mo) : WP.today().slice(0, 7); WP.render(); }; });
        r.querySelectorAll('[data-show]').forEach(function (c) { c.onchange = function () { st.show[c.dataset.show] = c.checked; WP.render(); }; });
        r.querySelectorAll('[data-task]').forEach(function (a) { a.onclick = function () { WP.openTask(a.dataset.task); }; });
      });
  };
})();
