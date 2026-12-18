/* WedPilot – vendors, bookings & payments, budget & expenses, guests, team, documents, reports */
(function () {
  var S = WP.S;

  /* ================= VENDORS ================= */
  WP.ui.vendors = { q: '', cat: '' };
  WP.vendorForm = function (v) {
    WP.openForm({
      title: v ? 'Edit vendor' : 'New vendor', size: 'lg', values: v || { category: 'Decorator' },
      fields: [
        { k: 'name', l: 'Vendor name', req: 1 }, { k: 'company', l: 'Company name' }, { k: 'contact', l: 'Contact person' },
        { k: 'phone', l: 'Phone number', t: 'tel' }, { k: 'email', l: 'Email', t: 'email' },
        { k: 'category', l: 'Category', t: 'select', o: WP.C.vendorCategory, blank: false, req: 1 },
        { k: 'address', l: 'Address', wide: 1 }, { k: 'services', l: 'Services', t: 'textarea', wide: 1 },
        { k: 'pricing', l: 'Pricing' }, { k: 'paymentTerms', l: 'Payment terms' }, { k: 'portfolio', l: 'Portfolio link (https://…)', t: 'url' },
        { k: 'rating', l: 'Rating (1–5)', t: 'number' },
        { k: 'notes', l: 'Notes (internal, never shown to clients)', t: 'textarea', wide: 1 }
      ],
      validate: function (x) { var e = {}; if (x.portfolio && !/^https:\/\//.test(x.portfolio)) e.portfolio = 'Use a link that starts with https://'; if (x.rating !== '' && (x.rating < 1 || x.rating > 5)) e.rating = '1 to 5'; return e; },
      onSave: function (x) { return WP.save('vendors', v && v.id, x); }
    });
  };
  WP.bookingForm = function (b, defaults) {
    WP.openForm({
      title: b ? 'Edit booking' : 'Book vendor', size: 'lg', values: b || Object.assign({ status: 'Booked' }, defaults || {}),
      fields: [
        { k: 'vendorId', l: 'Vendor', t: 'select', req: 1, o: WP.opt.vendors },
        { k: 'weddingId', l: 'Wedding', t: 'select', req: 1, o: WP.opt.weddings },
        { k: 'eventId', l: 'Event', t: 'select', dep: 'weddingId', blank: 'Whole wedding', o: function (v) { return v.weddingId ? WP.opt.events(v.weddingId) : []; } },
        { k: 'status', l: 'Booking status', t: 'select', o: WP.C.bookingStatus, blank: false },
        { k: 'amount', l: 'Booking amount', t: 'money', req: 1 }, { k: 'advance', l: 'Advance paid', t: 'money' },
        { k: 'dueDate', l: 'Payment due date', t: 'date' },
        { k: 'notes', l: 'Notes', t: 'textarea', wide: 1 }
      ],
      extraHtml: '<label class="f wide"><span>Contract attachment' + (b && b.contract ? ' (current: ' + esc(b.contract.name) + ')' : '') + '</span><input type="file" id="bkFile" accept="application/pdf,image/*"' + (S.assets ? '' : ' disabled') + '></label>',
      validate: function (v) { if (WP.num(v.advance) > WP.num(v.amount)) return { advance: 'Advance cannot be more than the booking amount' }; },
      onSave: async function (v, m) {
        var f = m.body.querySelector('#bkFile');
        if (f && f.files[0]) v.contract = await WP.uploadFile(f.files[0]);
        var ven = WP.get('vendors', v.vendorId);
        return WP.save('bookings', b && b.id, v, { label: (ven ? ven.name : 'Vendor') + ' booking' });
      }
    });
  };
  WP.paymentForm = function (b) {
    var ven = WP.get('vendors', b.vendorId);
    WP.openForm({
      title: 'Record payment · ' + (ven ? ven.name : ''), values: { amount: WP.bookingRemaining(b), date: WP.today(), method: 'Bank Transfer' },
      fields: [{ k: 'amount', l: 'Amount', t: 'money', req: 1 }, { k: 'date', l: 'Payment date', t: 'date', req: 1 }, { k: 'method', l: 'Method', t: 'select', o: WP.C.payMethod, blank: false }, { k: 'reference', l: 'Reference / UTR' }, { k: 'note', l: 'Note', t: 'textarea', wide: 1 }],
      extraHtml: '<label class="f wide"><span>Receipt (optional)</span><input type="file" id="payFile" accept="application/pdf,image/*"' + (S.assets ? '' : ' disabled') + '></label>',
      validate: function (v) { if (WP.num(v.amount) <= 0) return { amount: 'Enter an amount' }; if (WP.num(v.amount) > WP.bookingRemaining(b) + 0.5) return { amount: 'More than the remaining ' + WP.money(WP.bookingRemaining(b)) }; },
      success: 'Payment recorded',
      onSave: async function (v, m) {
        var f = m.body.querySelector('#payFile'); if (f && f.files[0]) v.receipt = await WP.uploadFile(f.files[0]);
        Object.assign(v, { bookingId: b.id, weddingId: b.weddingId, vendorId: b.vendorId });
        return WP.save('payments', null, v, { label: WP.money(v.amount) + ' to ' + (ven ? ven.name : 'vendor') });
      }
    });
  };
  WP.openVendor = function (id) {
    var m = WP.modal({ title: 'Vendor', drawer: true, footer: false, noFocus: true });
    m.refresh = function () {
      var v = WP.get('vendors', id); if (!v) { m.close(); return; }
      var bk = WP.inScope(S.data.bookings.filter(function (b) { return b.vendorId === id; }));
      var fin = WP.can('finance');
      m.el.querySelector('.mh h2').textContent = v.name;
      WP.paint(m.body,
        '<div class="row" style="margin-bottom:12px">' + WP.pill(v.category, 'pri') + (v.rating ? WP.pill('★ ' + v.rating) : '') + '</div>' +
        (WP.can('vendors') ? '<div class="row" style="margin-bottom:14px"><button class="btn sm" id="vE">Edit</button><button class="btn sm pri" id="vB">Book for a wedding</button><button class="btn sm danger" id="vD">Delete</button></div>' : '') +
        '<dl class="kv">' + [['Company', v.company], ['Contact', v.contact], ['Phone', v.phone], ['Email', v.email], ['Address', v.address], ['Services', v.services], ['Pricing', fin && v.pricing], ['Payment terms', fin && v.paymentTerms], ['Notes', v.notes]].map(function (x) { return x[1] ? '<dt>' + x[0] + '</dt><dd style="white-space:pre-line">' + esc(x[1]) + '</dd>' : ''; }).join('') +
        (v.portfolio && /^https:\/\//.test(v.portfolio) ? '<dt>Portfolio</dt><dd><a href="' + esc(v.portfolio) + '" target="_blank" rel="noopener">' + esc(v.portfolio) + '</a></dd>' : '') + '</dl>' +
        '<h3 style="margin-top:18px">Bookings across weddings (' + bk.length + ')</h3><div class="list">' + (bk.map(function (b) {
          return '<div class="li"><div class="grow"><a class="t" href="#w-' + b.weddingId + '-vendors">' + esc(WP.weddingTitle(WP.get('weddings', b.weddingId))) + '</a><div class="s">' + esc(b.status) + (fin ? ' · ' + esc(WP.money(b.amount)) + ' · paid ' + esc(WP.money(WP.bookingPaid(b))) : '') + '</div></div>' + (fin && WP.bookingRemaining(b) > 0 ? '<b>' + esc(WP.moneyShort(WP.bookingRemaining(b))) + ' due</b>' : '') + '</div>';
        }).join('') || '<span class="mute small">Not booked for any wedding yet.</span>') + '</div>' +
        '<h3 style="margin-top:18px">Documents</h3><div class="docs-grid" style="margin-top:8px">' + ((v.docs || []).map(function (d, i) { return '<div class="doc"><a class="pv" href="' + WP.fileUrl(d) + '" target="_blank" rel="noopener">' + (WP.isImage(d) ? '<img src="' + WP.fileUrl(d) + '" alt="">' : esc((d.name.split('.').pop() || '').toUpperCase())) + '</a><div class="bd"><span class="n">' + esc(d.name) + '</span>' + (WP.can('vendors') ? '<button class="btn sm ghost danger" data-vdd="' + i + '">Remove</button>' : '') + '</div></div>'; }).join('') || '<span class="mute small">No documents.</span>') + '</div>' +
        (WP.can('vendors') && S.assets ? '<button class="btn sm" id="vUp" style="margin-top:8px">Upload document</button>' : ''),
        function (r) {
          var q = function (s) { return r.querySelector(s); };
          if (q('#vE')) q('#vE').onclick = function () { WP.vendorForm(v); };
          if (q('#vB')) q('#vB').onclick = function () { WP.bookingForm(null, { vendorId: v.id }); };
          if (q('#vD')) q('#vD').onclick = async function () {
            if (bk.length) { WP.toast('This vendor has bookings. Delete or reassign them first.', 'bad'); return; }
            if (await WP.del('vendors', v.id, v.name)) m.close();
          };
          if (q('#vUp')) q('#vUp').onclick = async function () {
            var files = await WP.pickFiles('', true); if (!files.length) return;
            try { var up = []; for (var i = 0; i < files.length; i++) up.push(await WP.uploadFile(files[i])); await WP.save('vendors', v.id, { docs: (v.docs || []).concat(up) }, { label: v.name + ' documents' }); WP.toast('Uploaded', 'ok'); } catch (e) { WP.toast(e.message, 'bad'); }
          };
          r.querySelectorAll('[data-vdd]').forEach(function (b) { b.onclick = async function () { if (!(await WP.confirm('Remove document?', 'It will be removed from this vendor.', 'Remove'))) return; WP.save('vendors', v.id, { docs: (v.docs || []).filter(function (_, i) { return i !== +b.dataset.vdd; }) }); }; });
        });
    };
    m.refresh();
  };
  WP.views.vendors = function (root) {
    var st = WP.ui.vendors, fin = WP.can('finance');
    var list = S.data.vendors.filter(function (v) {
      if (st.cat && v.category !== st.cat) return false;
      if (st.q) { var q = st.q.toLowerCase(); return [v.name, v.company, v.contact, v.services, v.phone, v.email, v.address].join(' ').toLowerCase().indexOf(q) >= 0; }
      return true;
    }).sort(WP.by('name'));
    var stats = function (v) { var bk = S.data.bookings.filter(function (b) { return b.vendorId === v.id && b.status !== 'Cancelled'; }); return { n: bk.length, due: WP.sum(bk, WP.bookingRemaining), total: WP.sum(bk, 'amount') }; };
    var cols = [{ l: 'Vendor', k: 'name' }, { l: 'Company', k: 'company' }, { l: 'Category', k: 'category' }, { l: 'Contact', k: 'contact' }, { l: 'Phone', k: 'phone' }, { l: 'Email', k: 'email' }, { l: 'Services', k: 'services' }, { l: 'Weddings', v: function (v) { return stats(v).n; } }].concat(fin ? [{ l: 'Booked value', v: function (v) { return stats(v).total; } }, { l: 'Outstanding', v: function (v) { return stats(v).due; } }] : []);
    WP.paint(root,
      '<div class="page-hd"><div><h1>Vendors</h1><p>Your vendor database. One vendor can be booked for many weddings.</p></div><div class="row">' + WP.exportButtons() + (WP.can('vendors') ? '<button class="btn" id="bkNew">Book vendor</button><button class="btn pri" id="vNew">' + WP.icon('plus') + 'New vendor</button>' : '') + '</div></div>' +
      '<div class="filters"><input type="search" id="vq" data-live="1" placeholder="Search vendors" value="' + esc(st.q) + '"><select id="vcat"><option value="">All categories</option>' + WP.C.vendorCategory.map(function (c) { return '<option' + (st.cat === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
      (list.length ? '<div class="tbl-wrap"><table class="stack"><thead><tr><th>Vendor</th><th>Category</th><th>Contact</th><th class="num">Weddings</th>' + (fin ? '<th class="num">Booked value</th><th class="num">Outstanding</th>' : '') + '</tr></thead><tbody>' + list.map(function (v) {
        var s = stats(v);
        return '<tr class="click" data-v="' + v.id + '"><td><b>' + esc(v.name) + '</b><div class="small mute">' + esc(v.services || v.company || '') + '</div></td><td>' + WP.pill(v.category) + '</td><td>' + esc(v.contact || '') + '<div class="small mute">' + esc(v.phone || '') + '</div></td><td class="num">' + s.n + '</td>' + (fin ? '<td class="num">' + esc(WP.money(s.total)) + '</td><td class="num" style="color:' + (s.due ? 'var(--bad)' : '') + '">' + esc(WP.money(s.due)) + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>' : '<div class="card">' + WP.empty(st.q || st.cat ? 'No vendors match' : 'No vendors yet', 'Add venues, decorators, caterers, photographers and more.', WP.can('vendors') && !st.q ? '<button class="btn pri" id="vNew2">New vendor</button>' : '') + '</div>'),
      function (r) {
        r.querySelector('#vq').oninput = function (e) { st.q = e.target.value; WP.render(); };
        r.querySelector('#vcat').onchange = function (e) { st.cat = e.target.value; WP.render(); };
        r.querySelectorAll('#vNew,#vNew2').forEach(function (b) { b.onclick = function () { WP.vendorForm(); }; });
        var bn = r.querySelector('#bkNew'); if (bn) bn.onclick = function () { WP.bookingForm(); };
        r.querySelectorAll('tr[data-v]').forEach(function (tr) { tr.onclick = function () { WP.openVendor(tr.dataset.v); }; });
        r.querySelector('.page-hd').addEventListener('click', function (e) { if (e.target.closest('[data-exp]')) WP.exportMenu('vendors', 'Vendor database', (S.org || {}).name, function () { return list; }, cols)(e); });
      });
  };
  WP.weddingVendors = function (b, w) {
    var fin = WP.can('finance');
    var bk = S.data.bookings.filter(function (x) { return x.weddingId === w.id; }).sort(function (a, c) { var va = WP.get('vendors', a.vendorId) || {}, vc = WP.get('vendors', c.vendorId) || {}; return (va.category || '').localeCompare(vc.category || ''); });
    var pays = S.data.payments.filter(function (p) { return p.weddingId === w.id; }).sort(WP.by('date', 'desc'));
    var live = bk.filter(function (x) { return x.status !== 'Cancelled'; });
    WP.paint(b,
      '<div class="hd" style="margin-bottom:14px"><h2>Vendors for this wedding</h2>' + (WP.can('vendors') ? '<button class="btn pri" id="bkAdd">' + WP.icon('plus') + 'Book vendor</button>' : '') + '</div>' +
      (fin ? '<div class="grid g4" style="margin-bottom:16px"><div class="card stat"><span class="v">' + live.length + '</span><span class="l">Vendors booked</span></div><div class="card stat"><span class="v">' + esc(WP.moneyShort(WP.sum(live, 'amount'))) + '</span><span class="l">Total booked</span></div><div class="card stat ok"><span class="v">' + esc(WP.moneyShort(WP.sum(live, WP.bookingPaid))) + '</span><span class="l">Paid</span></div><div class="card stat bad"><span class="v">' + esc(WP.moneyShort(WP.sum(live, WP.bookingRemaining))) + '</span><span class="l">Remaining</span></div></div>' : '') +
      (bk.length ? '<div class="tbl-wrap"><table class="stack"><thead><tr><th>Vendor</th><th>Event</th><th>Status</th>' + (fin ? '<th class="num">Amount</th><th class="num">Paid</th><th class="num">Remaining</th><th>Due</th>' : '') + '<th>Contract</th><th></th></tr></thead><tbody>' + bk.map(function (x) {
        var v = WP.get('vendors', x.vendorId) || {}, e = WP.get('events', x.eventId), rem = WP.bookingRemaining(x), late = rem > 0 && x.dueDate && x.dueDate < WP.today();
        return '<tr><td><a href="javascript:void 0" data-ov="' + esc(x.vendorId) + '"><b>' + esc(v.name || 'Deleted vendor') + '</b></a><div class="small mute">' + esc(v.category || '') + ' · ' + esc(v.phone || '') + '</div></td><td>' + esc(e ? e.name : 'Whole wedding') + '</td><td>' + WP.pill(x.status) + '</td>' +
          (fin ? '<td class="num">' + esc(WP.money(x.amount)) + '</td><td class="num">' + esc(WP.money(WP.bookingPaid(x))) + '</td><td class="num" style="color:' + (rem ? 'var(--bad)' : 'var(--ok)') + ';font-weight:700">' + esc(WP.money(rem)) + '</td><td style="color:' + (late ? 'var(--bad)' : '') + '">' + esc(WP.fmtShort(x.dueDate)) + '</td>' : '') +
          '<td>' + (x.contract ? '<a href="' + WP.fileUrl(x.contract) + '" target="_blank" rel="noopener">View</a>' : '<span class="mute small">—</span>') + '</td><td><span class="row" style="gap:4px;flex-wrap:nowrap">' + (fin && rem > 0 && x.status !== 'Cancelled' ? '<button class="btn sm" data-pay="' + x.id + '">Pay</button>' : '') + (WP.can('vendors') ? '<button class="btn sm ghost" data-eb="' + x.id + '">Edit</button><button class="btn sm ghost danger" data-db="' + x.id + '">Delete</button>' : '') + '</span></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="card">' + WP.empty('No vendors booked yet', 'Book vendors from your vendor database and track advances, balances and contracts here.') + '</div>') +
      (fin && pays.length ? '<div class="card" style="margin-top:16px"><h2>Payment history</h2><div class="tbl-wrap" style="margin-top:10px"><table class="stack"><thead><tr><th>Date</th><th>Vendor</th><th>Method</th><th>Reference</th><th class="num">Amount</th><th>Receipt</th><th></th></tr></thead><tbody>' + pays.map(function (p) {
        var v = WP.get('vendors', p.vendorId) || {};
        return '<tr><td>' + esc(WP.fmtDate(p.date)) + '</td><td>' + esc(v.name || '') + '</td><td>' + esc(p.method || '') + '</td><td>' + esc(p.reference || p.note || '') + '</td><td class="num"><b>' + esc(WP.money(p.amount)) + '</b></td><td>' + (p.receipt ? '<a href="' + WP.fileUrl(p.receipt) + '" target="_blank" rel="noopener">View</a>' : '') + '</td><td><button class="btn sm ghost danger" data-dp="' + p.id + '">Delete</button></td></tr>';
      }).join('') + '</tbody></table></div></div>' : ''),
      function (r) {
        var a = r.querySelector('#bkAdd'); if (a) a.onclick = function () { WP.bookingForm(null, { weddingId: w.id }); };
        r.querySelectorAll('[data-ov]').forEach(function (x) { x.onclick = function (e) { e.preventDefault(); if (WP.get('vendors', x.dataset.ov)) WP.openVendor(x.dataset.ov); }; });
        r.querySelectorAll('[data-pay]').forEach(function (x) { x.onclick = function () { WP.paymentForm(WP.get('bookings', x.dataset.pay)); }; });
        r.querySelectorAll('[data-eb]').forEach(function (x) { x.onclick = function () { WP.bookingForm(WP.get('bookings', x.dataset.eb)); }; });
        r.querySelectorAll('[data-db]').forEach(function (x) {
          x.onclick = async function () {
            var bkg = WP.get('bookings', x.dataset.db), v = WP.get('vendors', bkg.vendorId);
            var related = S.data.payments.filter(function (p) { return p.bookingId === bkg.id; });
            if (!(await WP.confirm('Delete this booking?', 'The booking' + (related.length ? ' and its ' + related.length + ' payment record(s)' : '') + ' will be deleted. This cannot be undone.'))) return;
            try { for (var i = 0; i < related.length; i++) await WP.remove('payments', related[i].id, { silent: true }); await WP.remove('bookings', bkg.id, { label: (v ? v.name : 'Vendor') + ' booking' }); WP.toast('Deleted'); } catch (e) { WP.toast(e.message, 'bad'); }
          };
        });
        r.querySelectorAll('[data-dp]').forEach(function (x) { x.onclick = function () { var p = WP.get('payments', x.dataset.dp); WP.del('payments', p.id, WP.money(p.amount) + ' payment'); }; });
      });
  };

  /* ================= BUDGET & EXPENSES ================= */
  function expenseForm(w, e) {
    WP.openForm({
      title: e ? 'Edit expense' : 'Add expense', size: 'lg', values: e || { category: 'Miscellaneous' },
      fields: [
        { k: 'item', l: 'Expense item', req: 1 }, { k: 'category', l: 'Budget category', t: 'select', o: WP.C.budgetCategory, blank: false },
        { k: 'eventId', l: 'Event', t: 'select', blank: 'Whole wedding', o: function () { return WP.opt.events(w.id); } },
        { k: 'vendorId', l: 'Vendor (optional)', t: 'select', o: WP.opt.vendors },
        { k: 'estimated', l: 'Estimated cost', t: 'money' }, { k: 'actual', l: 'Actual cost', t: 'money' }, { k: 'paid', l: 'Amount paid', t: 'money' },
        { k: 'dueDate', l: 'Payment due date', t: 'date' }, { k: 'notes', l: 'Notes', t: 'textarea', wide: 1 }
      ],
      extraHtml: '<label class="f wide"><span>Bill / receipt' + (e && e.file ? ' (current: ' + esc(e.file.name) + ')' : '') + '</span><input type="file" id="exFile" accept="application/pdf,image/*"' + (S.assets ? '' : ' disabled') + '></label>',
      validate: function (v) { if (v.actual !== '' && v.paid !== '' && WP.num(v.paid) > WP.num(v.actual)) return { paid: 'Paid cannot exceed the actual cost' }; },
      onSave: async function (v, m) { var f = m.body.querySelector('#exFile'); if (f && f.files[0]) v.file = await WP.uploadFile(f.files[0]); v.weddingId = w.id; return WP.save('expenses', e && e.id, v); }
    });
  }
  WP.budgetTab = function (b, w) {
    var f = WP.finance(w.id);
    var maxC = Math.max(1, Math.max.apply(null, f.cats.map(function (c) { return Math.max(c.budget, c.actual); })));
    var rows = f.cats.filter(function (c) { return c.budget || c.actual || c.estimated; });
    var hist = S.data.payments.filter(function (p) { return p.weddingId === w.id; }).map(function (p) { var v = WP.get('vendors', p.vendorId); return { date: p.date, what: (v ? v.name : 'Vendor') + ' payment', method: p.method, amount: p.amount }; })
      .concat(f.expenses.filter(function (e) { return WP.num(e.paid) > 0; }).map(function (e) { return { date: e.updatedAt ? WP.ymd(new Date(e.updatedAt)) : '', what: e.item, method: 'Expense', amount: e.paid }; }))
      .concat(f.bookings.filter(function (x) { return WP.num(x.advance) > 0; }).map(function (x) { var v = WP.get('vendors', x.vendorId); return { date: x.createdAt ? WP.ymd(new Date(x.createdAt)) : '', what: (v ? v.name : 'Vendor') + ' advance', method: 'Advance', amount: x.advance }; }))
      .sort(WP.by('date', 'desc'));
    var catCols = [{ l: 'Category', k: 'cat' }, { l: 'Budget', k: 'budget' }, { l: 'Estimated', k: 'estimated' }, { l: 'Actual', k: 'actual' }, { l: 'Paid', k: 'paid' }, { l: 'Outstanding', v: function (c) { return Math.max(0, c.actual - c.paid); } }, { l: 'Used %', v: function (c) { return WP.pct(c.actual, c.budget); } }];
    var vendorRows = f.bookings.map(function (x) { var v = WP.get('vendors', x.vendorId) || {}; return { vendor: v.name, category: v.category, amount: x.amount, paid: WP.bookingPaid(x), remaining: WP.bookingRemaining(x), due: x.dueDate }; });
    var expRows = f.expenses;
    WP.paint(b,
      '<div class="hd" style="margin-bottom:14px"><h2>Budget & expenses</h2><div class="row">' + WP.exportButtons() + '<button class="btn" id="catB">Set category budgets</button><button class="btn pri" id="exAdd">' + WP.icon('plus') + 'Add expense</button></div></div>' +
      '<div class="grid g4" style="margin-bottom:16px"><div class="card stat accent"><span class="v">' + esc(WP.moneyShort(f.total)) + '</span><span class="l">Total budget</span></div><div class="card stat"><span class="v">' + esc(WP.moneyShort(f.estimated)) + '</span><span class="l">Estimated cost</span></div><div class="card stat"><span class="v">' + esc(WP.moneyShort(f.actual)) + '</span><span class="l">Actual cost</span></div><div class="card stat ok"><span class="v">' + esc(WP.moneyShort(f.paid)) + '</span><span class="l">Amount paid</span></div><div class="card stat bad"><span class="v">' + esc(WP.moneyShort(f.outstanding)) + '</span><span class="l">Outstanding</span></div><div class="card stat ' + (f.remaining < 0 ? 'bad' : 'ok') + '"><span class="v">' + esc(WP.moneyShort(f.remaining)) + '</span><span class="l">Remaining budget</span></div></div>' +
      '<div class="card" style="margin-bottom:16px"><div class="hd"><h2>Budget utilization</h2><b>' + f.used + '%</b></div>' + WP.progress(f.used, f.used > 100 ? 'bad' : f.used > 85 ? 'warn' : '') + '<p class="small mute">Remaining budget = total budget − total actual expenses (vendor bookings + other expenses).</p>' +
      '<div class="chart-bars" style="margin-top:14px">' + (rows.length ? rows.map(function (c) {
        return '<div class="cb-row"><span class="nm">' + esc(c.cat) + '</span><div class="bars"><i style="width:' + (c.budget / maxC * 100) + '%;background:var(--sec)"></i><i style="width:' + (c.actual / maxC * 100) + '%;background:' + (c.budget && c.actual > c.budget ? 'var(--bad)' : 'var(--pri)') + '"></i></div><span class="small">' + esc(WP.moneyShort(c.actual)) + ' / ' + esc(WP.moneyShort(c.budget)) + '</span></div>';
      }).join('') : '<span class="mute">Set category budgets or add expenses to see the breakdown.</span>') + '</div><div class="legend"><span><span class="dot" style="background:var(--sec)"></span>Budget</span><span><span class="dot" style="background:var(--pri)"></span>Actual</span><span><span class="dot" style="background:var(--bad)"></span>Over budget</span></div></div>' +
      '<div class="card" style="margin-bottom:16px"><h2>Category-wise budget</h2><div class="tbl-wrap" style="margin-top:10px"><table class="stack"><thead><tr><th>Category</th><th class="num">Budget</th><th class="num">Estimated</th><th class="num">Actual</th><th class="num">Paid</th><th class="num">Outstanding</th><th style="min-width:120px">Used</th></tr></thead><tbody>' + f.cats.map(function (c) {
        return '<tr><td><b>' + esc(c.cat) + '</b></td><td class="num">' + esc(WP.money(c.budget)) + '</td><td class="num">' + esc(WP.money(c.estimated)) + '</td><td class="num">' + esc(WP.money(c.actual)) + '</td><td class="num">' + esc(WP.money(c.paid)) + '</td><td class="num">' + esc(WP.money(Math.max(0, c.actual - c.paid))) + '</td><td>' + (c.budget ? WP.progress(WP.pct(c.actual, c.budget), c.actual > c.budget ? 'bad' : '') : '<span class="small mute">No budget</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>' +
      '<div class="card" style="margin-bottom:16px"><h2>Expenses</h2>' + (f.expenses.length ? '<div class="tbl-wrap" style="margin-top:10px"><table class="stack"><thead><tr><th>Item</th><th>Category</th><th>Vendor</th><th class="num">Estimated</th><th class="num">Actual</th><th class="num">Paid</th><th>Due</th><th>Bill</th><th></th></tr></thead><tbody>' + f.expenses.map(function (e) {
        var v = WP.get('vendors', e.vendorId);
        return '<tr><td><b>' + esc(e.item) + '</b>' + (e.notes ? '<div class="small mute">' + esc(e.notes) + '</div>' : '') + '</td><td>' + esc(e.category) + '</td><td>' + esc(v ? v.name : '') + '</td><td class="num">' + esc(WP.money(e.estimated)) + '</td><td class="num">' + esc(WP.money(e.actual)) + '</td><td class="num">' + esc(WP.money(e.paid)) + '</td><td>' + esc(WP.fmtShort(e.dueDate)) + '</td><td>' + (e.file ? '<a href="' + WP.fileUrl(e.file) + '" target="_blank" rel="noopener">View</a>' : '') + '</td><td><span class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm ghost" data-ee="' + e.id + '">Edit</button><button class="btn sm ghost danger" data-de="' + e.id + '">Delete</button></span></td></tr>';
      }).join('') + '</tbody></table></div>' : WP.empty('No expenses yet', 'Vendor bookings count automatically. Add other costs like outfits, gifts and rituals here.')) + '</div>' +
      '<div class="grid g2"><div class="card"><h2>Vendor-wise expenses</h2>' + (vendorRows.length ? '<div class="list">' + vendorRows.map(function (x) { return '<div class="li"><div class="grow"><div class="t">' + esc(x.vendor || '') + '</div><div class="s">' + esc(x.category || '') + ' · paid ' + esc(WP.money(x.paid)) + '</div></div><b>' + esc(WP.money(x.amount)) + '</b></div>'; }).join('') + '</div>' : '<span class="mute small">No vendor bookings.</span>') + '</div>' +
      '<div class="card"><h2>Payment history</h2>' + (hist.length ? '<div class="list">' + hist.slice(0, 30).map(function (h) { return '<div class="li"><div class="grow"><div class="t">' + esc(h.what) + '</div><div class="s">' + esc(WP.fmtDate(h.date)) + ' · ' + esc(h.method || '') + '</div></div><b>' + esc(WP.money(h.amount)) + '</b></div>'; }).join('') + '</div>' : '<span class="mute small">No payments yet.</span>') + '</div></div>',
      function (r) {
        r.querySelector('#exAdd').onclick = function () { expenseForm(w); };
        r.querySelectorAll('[data-ee]').forEach(function (x) { x.onclick = function () { expenseForm(w, WP.get('expenses', x.dataset.ee)); }; });
        r.querySelectorAll('[data-de]').forEach(function (x) { x.onclick = function () { var e = WP.get('expenses', x.dataset.de); WP.del('expenses', e.id, e.item); }; });
        r.querySelector('#catB').onclick = function () {
          var cb = w.catBudgets || {};
          WP.openForm({ title: 'Category budgets', values: Object.assign({ budget: w.budget }, cb),
            fields: [{ k: 'budget', l: 'Total wedding budget', t: 'money', req: 1, wide: 1 }].concat(WP.C.budgetCategory.map(function (c) { return { k: c, l: c, t: 'money' }; })),
            extraHtml: '<p class="small mute wide">Leave a category empty if you do not budget for it.</p>',
            onSave: function (v) { var total = v.budget; delete v.budget; var o = {}; Object.keys(v).forEach(function (k) { if (v[k] !== '') o[k] = v[k]; }); return WP.save('weddings', w.id, { budget: total, catBudgets: o }, { label: WP.weddingTitle(w) + ' budget' }); } });
        };
        r.querySelector('.hd').addEventListener('click', function (e) {
          if (!e.target.closest('[data-exp]')) return;
          WP.exportMenu('budget-' + WP.weddingTitle(w).replace(/[^a-z0-9]+/gi, '-'), 'Financial report · ' + WP.weddingTitle(w), 'Budget ' + WP.money(f.total) + ' · Actual ' + WP.money(f.actual) + ' · Paid ' + WP.money(f.paid) + ' · Remaining ' + WP.money(f.remaining), function () { return f.cats; }, catCols, function () {
            return [{ title: 'Vendor bookings', rows: vendorRows, cols: [{ l: 'Vendor', k: 'vendor' }, { l: 'Category', k: 'category' }, { l: 'Amount', v: function (x) { return WP.money(x.amount); } }, { l: 'Paid', v: function (x) { return WP.money(x.paid); } }, { l: 'Remaining', v: function (x) { return WP.money(x.remaining); } }, { l: 'Due', k: 'due' }] },
              { title: 'Other expenses', rows: expRows, cols: [{ l: 'Item', k: 'item' }, { l: 'Category', k: 'category' }, { l: 'Estimated', v: function (x) { return WP.money(x.estimated); } }, { l: 'Actual', v: function (x) { return WP.money(x.actual); } }, { l: 'Paid', v: function (x) { return WP.money(x.paid); } }] }];
          })(e);
        });
      });
  };

  /* ================= GUESTS ================= */
  WP.ui.guests = {};
  var guestFields = function () {
    return [
      { k: 'name', l: 'Guest name', req: 1 }, { k: 'phone', l: 'Phone number', t: 'tel' }, { k: 'email', l: 'Email', t: 'email' },
      { k: 'group', l: 'Family / group', ph: 'e.g. Bride’s family' }, { k: 'members', l: 'Number of members', t: 'number' },
      { k: 'invitation', l: 'Invitation status', t: 'select', o: WP.C.invitation, blank: false }, { k: 'rsvp', l: 'RSVP status', t: 'select', o: WP.C.rsvp, blank: false },
      { k: 'table', l: 'Assigned table' },
      { k: 'accommodation', l: 'Accommodation required', t: 'checkbox' }, { k: 'transport', l: 'Transportation required', t: 'checkbox' },
      { k: 'special', l: 'Special requirements', t: 'textarea', wide: 1 }
    ];
  };
  function guestForm(w, g) {
    WP.openForm({ title: g ? 'Edit guest' : 'Add guest', size: 'lg', values: g || { members: 1, invitation: 'Not Sent', rsvp: 'Pending' }, fields: guestFields(),
      validate: function (v) { if (v.members !== '' && v.members < 1) return { members: 'At least 1' }; },
      onSave: function (v) { v.weddingId = w.id; if (v.members === '') v.members = 1; return WP.save('guests', g && g.id, v); } });
  }
  async function importGuests(w) {
    var files = await WP.pickFiles('.csv,.xlsx,.xls,text/csv', false);
    if (!files.length) return;
    var file = files[0], rows;
    try {
      if (/\.xlsx?$/i.test(file.name)) {
        await WP.loadScript(WP.XLSX_URL);
        var wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
        rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
      } else rows = WP.parseCSV(await file.text());
    } catch (e) { WP.toast('Could not read the file: ' + e.message, 'bad'); return; }
    if (rows.length < 2) { WP.toast('The file has no guest rows', 'bad'); return; }
    var head = rows[0].map(function (h) { return String(h).toLowerCase().trim(); });
    var find = function (re) { return head.findIndex(function (h) { return re.test(h); }); };
    var idx = { name: find(/name/), phone: find(/phone|mobile|contact/), email: find(/mail/), group: find(/family|group|side/), members: find(/member|count|pax|people/), rsvp: find(/rsvp/), invitation: find(/invit/), accommodation: find(/accom|hotel|stay/), transport: find(/transport|pickup|travel/), special: find(/special|require|diet|note/), table: find(/table/) };
    if (idx.name < 0) { WP.toast('Add a “Name” column to the file', 'bad'); return; }
    var yes = function (v) { return /^(y|yes|true|1)$/i.test(String(v).trim()); };
    var norm = function (v, list, d) { var s = String(v || '').trim().toLowerCase(); return list.find(function (x) { return x.toLowerCase() === s; }) || d; };
    var guests = rows.slice(1).filter(function (r) { return String(r[idx.name] || '').trim(); }).map(function (r) {
      var g = function (k) { return idx[k] >= 0 ? r[idx[k]] : ''; };
      return { weddingId: w.id, name: String(g('name')).trim().slice(0, 120), phone: String(g('phone')).trim(), email: String(g('email')).trim(), group: String(g('group')).trim(), members: Math.max(1, parseInt(g('members'), 10) || 1), rsvp: norm(g('rsvp'), WP.C.rsvp, 'Pending'), invitation: norm(g('invitation'), WP.C.invitation, 'Not Sent'), accommodation: yes(g('accommodation')), transport: yes(g('transport')), special: String(g('special')).trim(), table: String(g('table')).trim() };
    });
    if (!(await WP.confirm('Import ' + guests.length + ' guests?', 'Guests from “' + file.name + '” will be added to ' + WP.weddingTitle(w) + '.', 'Import'))) return;
    await WP.runBatched(guests, function (g) { return WP.save('guests', null, g, { silent: true }); }, 'Importing');
    WP.log('created', 'guests', '', guests.length + ' guests imported from ' + file.name, w.id);
    WP.toast(guests.length + ' guests imported', 'ok');
  }
  WP.guestsTab = function (b, w) {
    var st = WP.ui.guests[w.id] = WP.ui.guests[w.id] || { q: '', rsvp: '', group: '', groupBy: false, sel: {} };
    var all = S.data.guests.filter(function (g) { return g.weddingId === w.id; });
    var list = all.filter(function (g) {
      if (st.rsvp && g.rsvp !== st.rsvp) return false;
      if (st.inv && g.invitation !== st.inv) return false;
      if (st.group && g.group !== st.group) return false;
      if (st.need === 'acc' && !g.accommodation) return false;
      if (st.need === 'tr' && !g.transport) return false;
      if (st.q) { var q = st.q.toLowerCase(); return [g.name, g.phone, g.email, g.group, g.table].join(' ').toLowerCase().indexOf(q) >= 0; }
      return true;
    }).sort(WP.by('name'));
    var heads = function (arr) { return WP.sum(arr, function (g) { return g.members || 1; }); };
    var groups = Array.from(new Set(all.map(function (g) { return g.group; }).filter(Boolean))).sort();
    var by = function (k, v) { return all.filter(function (g) { return g[k] === v; }); };
    var cols = [{ l: 'Name', k: 'name' }, { l: 'Phone', k: 'phone' }, { l: 'Email', k: 'email' }, { l: 'Family group', k: 'group' }, { l: 'Members', k: 'members' }, { l: 'Invitation', k: 'invitation' }, { l: 'RSVP', k: 'rsvp' }, { l: 'Accommodation', v: function (g) { return g.accommodation ? 'Yes' : 'No'; } }, { l: 'Transport', v: function (g) { return g.transport ? 'Yes' : 'No'; } }, { l: 'Special requirements', k: 'special' }, { l: 'Table', k: 'table' }];
    var row = function (g) {
      return '<tr><td><input type="checkbox" data-gs="' + g.id + '"' + (st.sel[g.id] ? ' checked' : '') + ' aria-label="Select"></td><td><b>' + esc(g.name) + '</b><div class="small mute">' + esc([g.phone, g.email].filter(Boolean).join(' · ')) + '</div></td><td>' + esc(g.group || '') + '</td><td class="num">' + esc(g.members || 1) + '</td><td>' + WP.pill(g.invitation || 'Not Sent') + '</td><td><select data-rsvp="' + g.id + '" style="min-height:32px;font-size:13px;width:auto">' + WP.C.rsvp.map(function (r) { return '<option' + (g.rsvp === r ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></td><td class="small">' + [g.accommodation && 'Stay', g.transport && 'Transport', g.special].filter(Boolean).map(esc).join(' · ') + '</td><td>' + esc(g.table || '') + '</td><td><span class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm ghost" data-eg="' + g.id + '">Edit</button><button class="btn sm ghost danger" data-dg="' + g.id + '">Delete</button></span></td></tr>';
    };
    var thead = '<thead><tr><th style="width:34px"></th><th>Guest</th><th>Family</th><th class="num">Members</th><th>Invitation</th><th>RSVP</th><th>Needs</th><th>Table</th><th></th></tr></thead>';
    var selIds = Object.keys(st.sel).filter(function (id) { return st.sel[id] && list.some(function (g) { return g.id === id; }); });
    WP.paint(b,
      '<div class="hd" style="margin-bottom:14px"><h2>Guest management</h2><div class="row"><button class="btn" id="gImp">Import Excel/CSV</button>' + WP.exportButtons() + '<button class="btn pri" id="gAdd">' + WP.icon('plus') + 'Add guest</button></div></div>' +
      '<div class="grid g4" style="margin-bottom:16px">' + [['Invitations', all.length, heads(all) + ' people'], ['Invites sent', all.filter(function (g) { return g.invitation !== 'Not Sent'; }).length, ''], ['Confirmed', by('rsvp', 'Confirmed').length, heads(by('rsvp', 'Confirmed')) + ' people', 'ok'], ['Declined', by('rsvp', 'Declined').length, heads(by('rsvp', 'Declined')) + ' people', 'bad'], ['Pending RSVP', by('rsvp', 'Pending').length + by('rsvp', 'Maybe').length, heads(by('rsvp', 'Pending').concat(by('rsvp', 'Maybe'))) + ' people'], ['Need stay', all.filter(function (g) { return g.accommodation; }).length, heads(all.filter(function (g) { return g.accommodation; })) + ' people'], ['Need transport', all.filter(function (g) { return g.transport; }).length, heads(all.filter(function (g) { return g.transport; })) + ' people'], ['Families', groups.length, '']].map(function (s) {
        return '<div class="card stat ' + (s[3] || '') + '"><span class="v">' + s[1] + '</span><span class="l">' + esc(s[0]) + (s[2] ? ' · ' + esc(s[2]) : '') + '</span></div>';
      }).join('') + '</div>' +
      '<div class="filters"><input type="search" id="gq_' + w.id + '" data-live="1" placeholder="Search guests" value="' + esc(st.q) + '"><select id="gR"><option value="">Any RSVP</option>' + WP.C.rsvp.map(function (r) { return '<option' + (st.rsvp === r ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select>' +
      '<select id="gI"><option value="">Any invitation</option>' + WP.C.invitation.map(function (r) { return '<option' + (st.inv === r ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select>' +
      '<select id="gG"><option value="">All families</option>' + groups.map(function (r) { return '<option' + (st.group === r ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select>' +
      '<select id="gN"><option value="">Any needs</option><option value="acc"' + (st.need === 'acc' ? ' selected' : '') + '>Needs accommodation</option><option value="tr"' + (st.need === 'tr' ? ' selected' : '') + '>Needs transport</option></select>' +
      '<label class="chk"><input type="checkbox" id="gBy"' + (st.groupBy ? ' checked' : '') + '> Group by family</label></div>' +
      (!all.length ? '<div class="card">' + WP.empty('No guests yet', 'Add guests one by one, or import a spreadsheet with columns like Name, Phone, Email, Family, Members, RSVP.') + '</div>' :
        !list.length ? '<div class="card">' + WP.empty('No guests match', 'Change the filters.') + '</div>' :
          st.groupBy ? Array.from(new Set(list.map(function (g) { return g.group || 'No family group'; }))).sort().map(function (grp) {
            var gs = list.filter(function (g) { return (g.group || 'No family group') === grp; });
            return '<div class="card" style="margin-bottom:12px;padding:12px"><div class="hd"><h3>' + esc(grp) + '</h3><span class="small mute">' + gs.length + ' invitations · ' + heads(gs) + ' people · ' + heads(gs.filter(function (g) { return g.rsvp === 'Confirmed'; })) + ' confirmed</span></div><div class="scroll"><table class="stack">' + thead + '<tbody>' + gs.map(row).join('') + '</tbody></table></div></div>';
          }).join('') :
            '<div class="tbl-wrap"><table class="stack">' + thead + '<tbody>' + list.map(row).join('') + '</tbody></table></div>') +
      (selIds.length ? '<div class="sel-bar"><b>' + selIds.length + ' selected</b><span class="spacer"></span><select id="gbR"><option value="">Set RSVP…</option>' + WP.C.rsvp.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select><select id="gbI"><option value="">Set invitation…</option>' + WP.C.invitation.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select><button class="btn sm danger solid" id="gbD">Delete</button><button class="btn sm" id="gbC">Clear</button></div>' : ''),
      function (r) {
        var set = function (k) { return function (e) { st[k] = e.target.value; WP.render(); }; };
        r.querySelector('#gq_' + w.id).oninput = set('q');
        r.querySelector('#gR').onchange = set('rsvp'); r.querySelector('#gI').onchange = set('inv'); r.querySelector('#gG').onchange = set('group'); r.querySelector('#gN').onchange = set('need');
        r.querySelector('#gBy').onchange = function (e) { st.groupBy = e.target.checked; WP.render(); };
        r.querySelector('#gAdd').onclick = function () { guestForm(w); };
        r.querySelector('#gImp').onclick = function () { importGuests(w); };
        r.querySelector('.hd').addEventListener('click', function (e) { if (e.target.closest('[data-exp]')) WP.exportMenu('guests-' + WP.weddingTitle(w).replace(/[^a-z0-9]+/gi, '-'), 'Guest list · ' + WP.weddingTitle(w), list.length + ' invitations · ' + heads(list) + ' people', function () { return list; }, cols)(e); });
        r.querySelectorAll('[data-rsvp]').forEach(function (s) { s.onchange = function () { WP.save('guests', s.dataset.rsvp, { rsvp: s.value }).catch(function (e) { WP.toast(e.message, 'bad'); }); }; });
        r.querySelectorAll('[data-eg]').forEach(function (x) { x.onclick = function () { guestForm(w, WP.get('guests', x.dataset.eg)); }; });
        r.querySelectorAll('[data-dg]').forEach(function (x) { x.onclick = function () { var g = WP.get('guests', x.dataset.dg); WP.del('guests', g.id, g.name); }; });
        r.querySelectorAll('[data-gs]').forEach(function (c) { c.onchange = function () { st.sel[c.dataset.gs] = c.checked; WP.render(); }; });
        var bulk = async function (fn) { var items = selIds.map(function (id) { return WP.get('guests', id); }).filter(Boolean); await WP.runBatched(items, fn, 'Updating'); st.sel = {}; WP.render(); WP.toast(items.length + ' guests updated', 'ok'); };
        var q = function (s) { return r.querySelector(s); };
        if (q('#gbR')) q('#gbR').onchange = function (e) { var v = e.target.value; if (v) bulk(function (g) { return WP.save('guests', g.id, { rsvp: v }, { silent: true }); }); };
        if (q('#gbI')) q('#gbI').onchange = function (e) { var v = e.target.value; if (v) bulk(function (g) { return WP.save('guests', g.id, { invitation: v }, { silent: true }); }); };
        if (q('#gbD')) q('#gbD').onclick = async function () { if (await WP.confirm('Delete ' + selIds.length + ' guests?', 'This cannot be undone.')) bulk(function (g) { return WP.remove('guests', g.id, { silent: true }); }); };
        if (q('#gbC')) q('#gbC').onclick = function () { st.sel = {}; WP.render(); };
      });
  };

  /* ================= TEAM & ROLES ================= */
  function memberForm(m) {
    var linked = m && m.userId;
    WP.openForm({
      title: m ? 'Edit team member' : 'Add team member', values: m || { role: 'Team Member', active: true },
      fields: [
        { k: 'name', l: 'Full name', req: 1 }, { k: 'email', l: 'Email', t: 'email' }, { k: 'phone', l: 'Phone', t: 'tel' },
        { k: 'role', l: 'Role', t: 'select', o: WP.C.roles, blank: false, req: 1 },
        { k: 'active', l: 'Active', t: 'checkbox' }
      ],
      extraHtml: '<div class="wide"><label class="f"><span>' + WP.t('Linked claude.ai account', 'Linked WordPress user') + ' (needed for this person’s role to apply when they open WedPilot)</span></label>' +
        '<div class="row"><span id="lnkName" class="pill ' + (linked ? 'ok' : '') + '">' + (linked ? 'Linked' : 'Not linked') + '</span>' + (S.user ? '<input type="text" id="lnkQ" placeholder="Search people in your organization" style="flex:1">' : '') + (linked ? '<button type="button" class="btn sm" id="lnkClr">Unlink</button>' : '') + '<button type="button" class="btn sm" id="lnkMe">This is me</button></div><div id="lnkRes" class="chips" style="margin-top:6px"></div><input type="hidden" id="lnkId" value="' + esc(linked || '') + '"></div>',
      onMount: function (md) {
        var setId = function (id, label) { md.body.querySelector('#lnkId').value = id; var n = md.body.querySelector('#lnkName'); n.textContent = id ? 'Linked: ' + label : 'Not linked'; n.className = 'pill ' + (id ? 'ok' : ''); };
        if (linked && S.user) S.user.profiles([linked]).then(function (ps) { var p = ps && ps[linked]; if (p && p.name) setId(linked, p.name); }).catch(function () {});
        md.body.querySelector('#lnkMe').onclick = function () { setId(S.me.id || '', 'you'); };
        var c = md.body.querySelector('#lnkClr'); if (c) c.onclick = function () { setId('', ''); };
        var q = md.body.querySelector('#lnkQ'), res = md.body.querySelector('#lnkRes'), tmr;
        if (q) {
          var run = function () {
            S.user.search(q.value.trim()).then(function (hits) {
              hits = (hits && (hits.results || hits)) || [];
              res.innerHTML = '';
              hits.slice(0, 8).forEach(function (h) { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = h.name || 'Unnamed'; b.onclick = function () { setId(h.id, h.name || 'person'); res.innerHTML = ''; }; res.appendChild(b); });
              if (!hits.length) res.innerHTML = '<span class="small mute">No matches</span>';
            }).catch(function () { res.innerHTML = '<span class="small mute">Search is not available here</span>'; });
          };
          q.addEventListener('focus', run);
          q.addEventListener('input', function () { clearTimeout(tmr); tmr = setTimeout(run, 250); });
        }
      },
      validate: function (v) {
        var dup = S.data.team.find(function (x) { return x.email && v.email && x.email.toLowerCase() === v.email.toLowerCase() && (!m || x.id !== m.id); });
        if (dup) return { email: 'Another member already uses this email' };
        if (m && WP.myMember() && m.id === WP.myMember().id && v.role !== m.role && ['Super Admin', 'Business Admin'].indexOf(v.role) < 0) return { role: 'You cannot remove your own admin role' };
      },
      onSave: function (v, md) {
        v.userId = md.body.querySelector('#lnkId').value || null;
        if (v.userId) { var other = S.data.team.find(function (x) { return x.userId === v.userId && (!m || x.id !== m.id); }); if (other) throw new Error('That account is already linked to ' + other.name); }
        if (!m) { var lim = WP.planLimit(); if (S.data.team.filter(function (x) { return x.active !== false && x.role !== 'Client' && x.role !== 'Vendor'; }).length >= lim.members && v.role !== 'Client' && v.role !== 'Vendor') throw new Error('The ' + lim.name + ' plan allows ' + lim.members + ' team members. Upgrade in Settings.'); }
        return WP.save('team', m && m.id, v);
      }
    });
  }
  WP.views.team = function (root) {
    var canManage = WP.can('team');
    var team = S.data.team.slice().sort(function (a, b) { return WP.C.roles.indexOf(a.role) - WP.C.roles.indexOf(b.role) || a.name.localeCompare(b.name); });
    var ts = S.data.tasks;
    WP.paint(root,
      '<div class="page-hd"><div><h1>Team & roles</h1><p>' + team.length + ' people · roles decide which weddings and modules each person sees.</p></div>' + (canManage ? '<button class="btn pri" id="mAdd">' + WP.icon('plus') + 'Add member</button>' : '') + '</div>' +
      (!canManage ? '<div class="notice">Only Super Admins and Business Admins can add members or change roles.</div>' : '') +
      '<div class="tbl-wrap" style="margin-bottom:16px"><table class="stack"><thead><tr><th>Member</th><th>Role</th><th>Account</th><th class="num">Weddings</th><th class="num">Open tasks</th><th class="num">Overdue</th><th class="num">Completed</th><th>Completion rate</th><th></th></tr></thead><tbody>' + team.map(function (m) {
        var mine = ts.filter(function (t) { return (t.assignees || []).indexOf(m.id) >= 0 && t.status !== 'Cancelled'; });
        var wn = S.data.weddings.filter(function (w) { return (w.memberIds || []).indexOf(m.id) >= 0; }).length;
        return '<tr style="opacity:' + (m.active === false ? '.55' : '1') + '"><td><span class="row">' + WP.avatar(m.name) + '<span><b>' + esc(m.name) + '</b><div class="small mute">' + esc([m.email, m.phone].filter(Boolean).join(' · ')) + '</div></span></span></td><td>' + WP.pill(m.role, ['Super Admin', 'Business Admin'].indexOf(m.role) >= 0 ? 'dark' : m.role === 'Client' || m.role === 'Vendor' ? 'info' : 'pri') + (m.active === false ? ' ' + WP.pill('Inactive') : '') + '</td><td>' + (m.userId ? (m.userId === S.me.id ? WP.pill('You', 'ok') : WP.pill('Linked', 'ok')) : '<span class="small mute">Not linked</span>') + '</td><td class="num">' + wn + '</td><td class="num">' + mine.filter(WP.isOpen).length + '</td><td class="num" style="color:' + (mine.filter(WP.isOverdue).length ? 'var(--bad)' : '') + '">' + mine.filter(WP.isOverdue).length + '</td><td class="num">' + mine.filter(WP.isDone).length + '</td><td style="min-width:120px">' + (mine.length ? WP.progress(WP.pct(mine.filter(WP.isDone).length, mine.length)) : '<span class="small mute">No tasks</span>') + '</td><td>' + (canManage ? '<span class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm ghost" data-em="' + m.id + '">Edit</button><button class="btn sm ghost danger" data-dm="' + m.id + '">Remove</button></span>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="card"><h2>Role permissions</h2><p class="small mute">Roles without “See all weddings” only see weddings they are assigned to (Wedding → Team). Clients and vendors only see the client view.</p><div class="scroll"><table class="perm"><thead><tr><th>Permission</th>' + WP.C.roles.map(function (r) { return '<th style="white-space:normal;min-width:80px">' + esc(r) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      Object.keys(WP.PERM_LABELS).map(function (p) { return '<tr><td>' + esc(WP.PERM_LABELS[p]) + '</td>' + WP.C.roles.map(function (r) { return '<td>' + (WP.ROLE_PERMS[r][p] ? '<span style="color:var(--ok)">' + WP.icon('check', 16) + '</span>' : '<span class="mute">–</span>') + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div><p class="small mute">' + WP.t('To give someone access, share WedPilot with them on claude.ai (Contributor to edit), then add them here and link their account. Role checks run in the app; database-level isolation between companies is part of the Supabase build.', 'To give someone access, create a WordPress user with the WedPilot Team role (staff) or WedPilot Client role (couples), then add them here and link their WordPress user. The server only sends each person the weddings their role allows.') + '</p></div>',
      function (r) {
        var a = r.querySelector('#mAdd'); if (a) a.onclick = function () { memberForm(); };
        r.querySelectorAll('[data-em]').forEach(function (x) { x.onclick = function () { memberForm(WP.get('team', x.dataset.em)); }; });
        r.querySelectorAll('[data-dm]').forEach(function (x) {
          x.onclick = async function () {
            var m = WP.get('team', x.dataset.dm);
            if (WP.myMember() && m.id === WP.myMember().id) { WP.toast('You cannot remove yourself', 'bad'); return; }
            var open = ts.filter(function (t) { return WP.isOpen(t) && (t.assignees || []).indexOf(m.id) >= 0; }).length;
            if (!(await WP.confirm('Remove ' + m.name + '?', open ? m.name + ' has ' + open + ' open tasks. They will become unassigned.' : 'They will lose access to all weddings.', 'Remove'))) return;
            try {
              var affected = ts.filter(function (t) { return (t.assignees || []).indexOf(m.id) >= 0; });
              await WP.runBatched(affected, function (t) { return WP.save('tasks', t.id, { assignees: t.assignees.filter(function (i) { return i !== m.id; }) }, { silent: true }); }, 'Unassigning');
              var ws = S.data.weddings.filter(function (w) { return (w.memberIds || []).indexOf(m.id) >= 0; });
              await WP.runBatched(ws, function (w) { return WP.save('weddings', w.id, { memberIds: w.memberIds.filter(function (i) { return i !== m.id; }) }, { silent: true }); }, 'Updating');
              await WP.remove('team', m.id, { label: m.name }); WP.toast(m.name + ' removed');
            } catch (e) { WP.toast(e.message, 'bad'); }
          };
        });
      });
  };

  /* ================= DOCUMENTS ================= */
  WP.ui.docs = {};
  WP.documentsTab = function (b, w) {
    var st = WP.ui.docs[w.id] = WP.ui.docs[w.id] || { folder: '', q: '' };
    var folders = WP.C.folders.concat(w.folders || []).filter(function (f, i, a) { return a.indexOf(f) === i; });
    var all = S.data.documents.filter(function (d) { return d.weddingId === w.id; });
    var list = all.filter(function (d) { return (!st.folder || d.folder === st.folder) && (!st.q || d.name.toLowerCase().indexOf(st.q.toLowerCase()) >= 0); }).sort(WP.by('createdAt', 'desc'));
    var cnt = function (f) { return all.filter(function (d) { return d.folder === f; }).length; };
    WP.paint(b,
      '<div class="hd" style="margin-bottom:14px"><h2>Documents</h2><div class="row"><button class="btn" id="dFold">New folder</button><button class="btn pri" id="dUp"' + (S.assets ? '' : ' disabled') + '>' + WP.icon('plus') + 'Upload files</button></div></div>' +
      (!S.assets ? '<div class="notice">' + WP.t('Uploading files needs Editor access to WedPilot. Ask the owner to make you an Editor from the Share menu.', 'Your WordPress account cannot upload files.') + '</div>' : '') +
      '<div class="folders"><button class="btn sm ' + (!st.folder ? 'pri' : '') + '" data-f="">All (' + all.length + ')</button>' + folders.map(function (f) { return '<button class="btn sm ' + (st.folder === f ? 'pri' : '') + '" data-f="' + esc(f) + '">' + esc(f) + ' (' + cnt(f) + ')</button>'; }).join('') + '</div>' +
      '<div class="filters"><input type="search" id="dq_' + w.id + '" data-live="1" placeholder="Search files" value="' + esc(st.q) + '"></div>' +
      (list.length ? '<div class="docs-grid">' + list.map(function (d) {
        return '<div class="doc"><a class="pv" href="javascript:void 0" data-pv="' + d.id + '">' + (WP.isImage(d) ? '<img src="' + WP.fileUrl(d) + '" alt="" loading="lazy">' : esc((d.name.split('.').pop() || 'FILE').toUpperCase())) + '</a><div class="bd"><span class="n" title="' + esc(d.name) + '">' + esc(d.name) + '</span><span class="small mute">' + esc(d.folder) + ' · ' + esc(WP.fmtSize(d.size)) + '</span>' + (d.shared ? WP.pill('Shared with client', 'ok') : '') +
          '<span class="row" style="gap:2px"><a class="btn sm ghost" href="' + WP.fileUrl(d) + '" target="_blank" rel="noopener">Open</a><button class="btn sm ghost" data-rn="' + d.id + '">Edit</button><button class="btn sm ghost danger" data-dd="' + d.id + '">Delete</button></span></div></div>';
      }).join('') + '</div>' : '<div class="card">' + WP.empty(all.length ? 'No files here' : 'No documents yet', 'Upload contracts, invoices, venue layouts, mood boards and reference images.') + '</div>'),
      function (r) {
        r.querySelectorAll('[data-f]').forEach(function (x) { x.onclick = function () { st.folder = x.dataset.f; WP.render(); }; });
        r.querySelector('#dq_' + w.id).oninput = function (e) { st.q = e.target.value; WP.render(); };
        r.querySelector('#dFold').onclick = function () {
          WP.openForm({ title: 'New folder', fields: [{ k: 'name', l: 'Folder name', req: 1, wide: 1 }], validate: function (v) { if (folders.indexOf(v.name) >= 0) return { name: 'That folder exists' }; },
            onSave: function (v) { return WP.save('weddings', w.id, { folders: (w.folders || []).concat([v.name]) }, { label: 'Folder ' + v.name }); } });
        };
        r.querySelector('#dUp').onclick = function () {
          WP.openForm({ title: 'Upload files', values: { folder: st.folder || 'Other' },
            fields: [{ k: 'folder', l: 'Folder', t: 'select', o: folders, blank: false }, { k: 'shared', l: 'Share with client in the portal', t: 'checkbox' }],
            extraHtml: '<label class="f wide req"><span>Files (images, PDFs, documents up to 32 MB each)</span><input type="file" id="upF" multiple><span class="err-msg" id="upErr"></span></label>',
            saveLabel: 'Upload', success: 'Uploaded',
            onSave: async function (v, m) {
              var files = Array.from(m.body.querySelector('#upF').files || []);
              if (!files.length) { m.body.querySelector('#upErr').textContent = 'Choose at least one file'; throw new Error('Choose at least one file'); }
              for (var i = 0; i < files.length; i++) {
                var up = await WP.uploadFile(files[i]);
                await WP.save('documents', null, Object.assign(up, { weddingId: w.id, folder: v.folder, shared: v.shared }), { label: up.name });
              }
            } });
        };
        r.querySelectorAll('[data-pv]').forEach(function (x) {
          x.onclick = function () {
            var d = WP.get('documents', x.dataset.pv), url = WP.fileUrl(d);
            WP.modal({ title: d.name, size: 'lg', footer: false, body: WP.isImage(d) ? '<img src="' + url + '" alt="" style="max-width:100%;border-radius:10px">' : /pdf/.test(d.type || d.name) ? '<iframe src="' + url + '" title="' + esc(d.name) + '" style="width:100%;height:70vh;border:0;border-radius:10px"></iframe><p class="small"><a href="' + url + '" target="_blank" rel="noopener">Open in a new tab</a></p>' : '<p>No preview for this file type.</p><a class="btn pri" href="' + url + '" target="_blank" rel="noopener">Open file</a>' });
          };
        });
        r.querySelectorAll('[data-rn]').forEach(function (x) {
          x.onclick = function () {
            var d = WP.get('documents', x.dataset.rn);
            WP.openForm({ title: 'Edit file', values: d, fields: [{ k: 'name', l: 'File name', req: 1, wide: 1 }, { k: 'folder', l: 'Folder', t: 'select', o: folders, blank: false }, { k: 'shared', l: 'Share with client in the portal', t: 'checkbox' }], onSave: function (v) { return WP.save('documents', d.id, v); } });
          };
        });
        r.querySelectorAll('[data-dd]').forEach(function (x) {
          x.onclick = async function () {
            var d = WP.get('documents', x.dataset.dd);
            if (await WP.del('documents', d.id, d.name)) { if (d.assetId && S.assets) S.assets.delete(d.assetId).catch(function () {}); }
          };
        });
      });
  };

  /* ================= REPORTS ================= */
  WP.ui.reports = { type: 'progress', wedding: '' };
  var REPORTS = [['progress', 'Wedding-wise progress'], ['tasks', 'Completed vs pending tasks'], ['overdue', 'Overdue tasks'], ['payments', 'Vendor payments'], ['expenses', 'Total expenses'], ['budget', 'Budget utilization'], ['team', 'Team productivity'], ['upcoming', 'Upcoming weddings'], ['events', 'Event-wise performance']];
  WP.views.reports = function (root) {
    if (!WP.can('reports')) { root.innerHTML = '<div class="card">' + WP.empty('Reports are not available for your role', '') + '</div>'; return; }
    var st = WP.ui.reports;
    var ws = WP.visibleWeddings().filter(function (w) { return !st.wedding || w.id === st.wedding; });
    var wid = {}; ws.forEach(function (w) { wid[w.id] = 1; });
    var tasks = S.data.tasks.filter(function (t) { return wid[t.weddingId]; });
    var wn = function (id) { return WP.weddingTitle(WP.get('weddings', id)); };
    var R = {
      progress: function () { return { rows: ws.map(function (w) { var t = WP.weddingTasks(w.id); return { w: WP.weddingTitle(w), date: WP.fmtDate(w.date), status: w.status, total: t.length, done: t.filter(WP.isDone).length, over: t.filter(WP.isOverdue).length, pct: WP.weddingProgress(w.id) }; }), cols: [{ l: 'Wedding', k: 'w' }, { l: 'Date', k: 'date' }, { l: 'Status', k: 'status' }, { l: 'Tasks', k: 'total' }, { l: 'Completed', k: 'done' }, { l: 'Overdue', k: 'over' }, { l: 'Progress %', k: 'pct' }], bar: 'pct' }; },
      tasks: function () { return { rows: WP.C.taskStatus.map(function (s) { var n = tasks.filter(function (t) { return t.status === s; }).length; return { s: s, n: n, pct: WP.pct(n, tasks.length) }; }), cols: [{ l: 'Status', k: 's' }, { l: 'Tasks', k: 'n' }, { l: 'Share %', k: 'pct' }], bar: 'pct' }; },
      overdue: function () { return { rows: tasks.filter(WP.isOverdue).sort(WP.by('due')).map(function (t) { return { t: t.title, w: wn(t.weddingId), due: WP.fmtDate(t.due), late: -WP.daysBetween(WP.today(), t.due), who: (t.assignees || []).map(WP.memberName).join(', '), p: t.priority }; }), cols: [{ l: 'Task', k: 't' }, { l: 'Wedding', k: 'w' }, { l: 'Due', k: 'due' }, { l: 'Days late', k: 'late' }, { l: 'Assigned', k: 'who' }, { l: 'Priority', k: 'p' }] }; },
      payments: function () { return { rows: S.data.bookings.filter(function (b) { return wid[b.weddingId] && b.status !== 'Cancelled'; }).map(function (b) { var v = WP.get('vendors', b.vendorId) || {}; return { v: v.name, c: v.category, w: wn(b.weddingId), amt: WP.money(b.amount), paid: WP.money(WP.bookingPaid(b)), rem: WP.money(WP.bookingRemaining(b)), due: WP.fmtDate(b.dueDate), st: b.status }; }), cols: [{ l: 'Vendor', k: 'v' }, { l: 'Category', k: 'c' }, { l: 'Wedding', k: 'w' }, { l: 'Amount', k: 'amt' }, { l: 'Paid', k: 'paid' }, { l: 'Remaining', k: 'rem' }, { l: 'Due', k: 'due' }, { l: 'Status', k: 'st' }] }; },
      expenses: function () { return { rows: ws.map(function (w) { var f = WP.finance(w.id); return { w: WP.weddingTitle(w), est: WP.money(f.estimated), act: WP.money(f.actual), paid: WP.money(f.paid), out: WP.money(f.outstanding) }; }), cols: [{ l: 'Wedding', k: 'w' }, { l: 'Estimated', k: 'est' }, { l: 'Actual', k: 'act' }, { l: 'Paid', k: 'paid' }, { l: 'Outstanding', k: 'out' }] }; },
      budget: function () { return { rows: ws.map(function (w) { var f = WP.finance(w.id); return { w: WP.weddingTitle(w), b: WP.money(f.total), a: WP.money(f.actual), r: WP.money(f.remaining), pct: f.used }; }), cols: [{ l: 'Wedding', k: 'w' }, { l: 'Budget', k: 'b' }, { l: 'Actual', k: 'a' }, { l: 'Remaining', k: 'r' }, { l: 'Used %', k: 'pct' }], bar: 'pct' }; },
      team: function () { return { rows: S.data.team.filter(function (m) { return m.role !== 'Client' && m.role !== 'Vendor'; }).map(function (m) { var mine = tasks.filter(function (t) { return (t.assignees || []).indexOf(m.id) >= 0 && t.status !== 'Cancelled'; }); return { m: m.name, r: m.role, n: mine.length, d: mine.filter(WP.isDone).length, o: mine.filter(WP.isOverdue).length, pct: WP.pct(mine.filter(WP.isDone).length, mine.length) }; }), cols: [{ l: 'Member', k: 'm' }, { l: 'Role', k: 'r' }, { l: 'Assigned', k: 'n' }, { l: 'Completed', k: 'd' }, { l: 'Overdue', k: 'o' }, { l: 'Completion %', k: 'pct' }], bar: 'pct' }; },
      upcoming: function () { return { rows: ws.filter(WP.weddingIsUpcoming).sort(WP.by('date')).map(function (w) { return { w: WP.weddingTitle(w), d: WP.fmtDate(w.date), in: WP.countdown(w.date), v: [w.venue, w.city].filter(Boolean).join(', '), g: w.guestCount, pct: WP.weddingProgress(w.id) }; }), cols: [{ l: 'Wedding', k: 'w' }, { l: 'Date', k: 'd' }, { l: 'When', k: 'in' }, { l: 'Venue', k: 'v' }, { l: 'Guests', k: 'g' }, { l: 'Progress %', k: 'pct' }], bar: 'pct' }; },
      events: function () { return { rows: S.data.events.filter(function (e) { return wid[e.weddingId]; }).sort(WP.by('date')).map(function (e) { var t = S.data.tasks.filter(function (x) { return x.eventId === e.id; }); var spent = WP.sum(S.data.bookings.filter(function (b) { return b.eventId === e.id && b.status !== 'Cancelled'; }), 'amount') + WP.sum(S.data.expenses.filter(function (x) { return x.eventId === e.id; }), 'actual'); return { e: e.name, w: wn(e.weddingId), d: WP.fmtDate(e.date), t: t.length, done: t.filter(WP.isDone).length, b: WP.money(e.budget), s: WP.money(spent), pct: t.length ? WP.pct(t.filter(WP.isDone).length, t.length) : 0 }; }), cols: [{ l: 'Event', k: 'e' }, { l: 'Wedding', k: 'w' }, { l: 'Date', k: 'd' }, { l: 'Tasks', k: 't' }, { l: 'Done', k: 'done' }, { l: 'Budget', k: 'b' }, { l: 'Spent', k: 's' }, { l: 'Checklist %', k: 'pct' }], bar: 'pct' }; }
    };
    if (!WP.can('finance')) ['payments', 'expenses', 'budget'].forEach(function (k) { delete R[k]; });
    if (!R[st.type]) st.type = 'progress';
    var rep = R[st.type](), title = REPORTS.find(function (x) { return x[0] === st.type; })[1];
    WP.paint(root,
      '<div class="page-hd"><div><h1>Reports & analytics</h1><p>Live reports from your data. Export to PDF, Excel or CSV.</p></div>' + WP.exportButtons() + '</div>' +
      '<div class="filters"><div class="seg">' + REPORTS.filter(function (x) { return R[x[0]]; }).map(function (x) { return '<button data-rt="' + x[0] + '" class="' + (st.type === x[0] ? 'on' : '') + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>' +
      '<select id="rW"><option value="">All weddings</option>' + WP.opt.weddings().map(function (o) { return '<option value="' + esc(o.v) + '"' + (st.wedding === o.v ? ' selected' : '') + '>' + esc(o.l) + '</option>'; }).join('') + '</select></div>' +
      '<div class="card"><h2>' + esc(title) + '</h2><p class="small mute">' + rep.rows.length + ' rows' + (st.wedding ? ' · ' + esc(wn(st.wedding)) : '') + '</p>' +
      (rep.rows.length ? '<div class="tbl-wrap"><table class="stack"><thead><tr>' + rep.cols.map(function (c) { return '<th>' + esc(c.l) + '</th>'; }).join('') + '</tr></thead><tbody>' + rep.rows.map(function (row) {
        return '<tr>' + rep.cols.map(function (c) { return '<td>' + (rep.bar === c.k ? WP.progress(row[c.k]) : esc(row[c.k])) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>' : WP.empty('No data for this report', '')) + '</div>',
      function (r) {
        r.querySelectorAll('[data-rt]').forEach(function (b) { b.onclick = function () { st.type = b.dataset.rt; WP.render(); }; });
        r.querySelector('#rW').onchange = function (e) { st.wedding = e.target.value; WP.render(); };
        r.querySelector('.page-hd').addEventListener('click', function (e) { if (e.target.closest('[data-exp]')) WP.exportMenu('report-' + st.type, title, (S.org || {}).name + (st.wedding ? ' · ' + wn(st.wedding) : ''), function () { return rep.rows; }, rep.cols)(e); });
      });
  };
})();
