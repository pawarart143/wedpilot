/* WedPilot – UI building blocks: modals, forms, toasts, exports, icons */
(function () {
  var S = WP.S;

  /* ---------- icons ---------- */
  var P = {
    dashboard: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
    rings: 'M9 15a5 5 0 100-.01M15 15a5 5 0 100-.01M10 4l2 3 2-3',
    tasks: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
    calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    vendors: 'M4 9l1-5h14l1 5M4 9v11h16V9M4 9h16M9 20v-6h6v6',
    team: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M17 11a3 3 0 100-6M22 21v-1a5 5 0 00-4-5',
    templates: 'M5 3h14v18H5zM9 7h6M9 11h6M9 15h4',
    reports: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14 3h-4l-.5 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2L10 21h4l.5-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
    guests: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21v-1a8 8 0 0116 0v1',
    money: 'M3 6h18v12H3zM12 15a3 3 0 100-6 3 3 0 000 6zM6 9v.01M18 15v.01',
    alert: 'M12 3l10 18H2zM12 10v5M12 18v.01',
    check: 'M5 12l5 5L20 7',
    clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 3',
    plus: 'M12 5v14M5 12h14',
    star: 'M12 3l3 6 6 1-4.5 4.5L18 21l-6-3-6 3 1.5-6.5L3 10l6-1z'
  };
  WP.icon = function (n, s) {
    s = s || 18;
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true"><path d="' + (P[n] || P.star) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  };

  WP.avatar = function (name, cls) {
    return '<span class="avatar ' + (cls || '') + '" style="background:' + WP.colorFor(name) + '" title="' + esc(name) + '">' + esc(WP.initials(name)) + '</span>';
  };
  WP.avatars = function (ids) {
    ids = (ids || []).filter(Boolean);
    if (!ids.length) return '<span class="mute small">Unassigned</span>';
    return '<span class="avs">' + ids.slice(0, 4).map(function (id) { return WP.avatar(WP.memberName(id) || '?'); }).join('') + (ids.length > 4 ? '<span class="avatar" style="background:#999">+' + (ids.length - 4) + '</span>' : '') + '</span>';
  };
  WP.progress = function (p, tone) {
    return '<div class="prog"><div class="bar ' + (tone || (p >= 100 ? 'ok' : '')) + '"><i style="width:' + Math.min(100, Math.max(0, p)) + '%"></i></div><b>' + p + '%</b></div>';
  };
  WP.ring = function (p, size, light) {
    var r = 42, c = 2 * Math.PI * r;
    return '<svg class="ring" viewBox="0 0 100 100" width="' + (size || 100) + '" height="' + (size || 100) + '" role="img" aria-label="' + p + '% complete"><circle cx="50" cy="50" r="' + r + '" fill="none" stroke="' + (light ? 'rgba(255,255,255,.15)' : 'var(--soft)') + '" stroke-width="9"/><circle cx="50" cy="50" r="' + r + '" fill="none" stroke="#F3724C" stroke-width="9" stroke-linecap="round" stroke-dasharray="' + (c * p / 100) + ' ' + c + '" transform="rotate(-90 50 50)"/><text x="50" y="55" text-anchor="middle" font-size="20" font-weight="800" fill="currentColor">' + p + '%</text></svg>';
  };
  WP.empty = function (title, text, btnHtml) {
    return '<div class="empty-state"><h3>' + esc(title) + '</h3><div>' + esc(text || '') + '</div>' + (btnHtml || '') + '</div>';
  };

  /* ---------- toast ---------- */
  WP.toast = function (msg, tone, key) {
    var t = document.getElementById('toast');
    var d = key && t.querySelector('[data-key="' + key + '"]');
    if (d) { d.textContent = msg; clearTimeout(d._t); d._t = setTimeout(function () { d.remove(); }, 3200); return; }
    d = document.createElement('div');
    if (key) d.dataset.key = key;
    if (tone) d.className = tone;
    d.textContent = msg;
    t.appendChild(d);
    d._t = setTimeout(function () { d.remove(); }, tone === 'bad' ? 6000 : 3200);
  };

  /* ---------- modal ---------- */
  var stack = [];
  WP.modal = function (opts) {
    var root = document.getElementById('modalRoot');
    var bg = document.createElement('div');
    bg.className = 'modal-bg' + (opts.drawer ? ' drawer-bg' : '');
    bg.innerHTML = '<div class="modal ' + (opts.size || '') + (opts.drawer ? ' drawer' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(opts.title || '') + '">' +
      '<div class="mh"><h2>' + esc(opts.title || '') + '</h2><button class="icon-btn" data-x aria-label="Close"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>' +
      '<div class="mb"></div>' + (opts.footer !== false ? '<div class="mf"></div>' : '') + '</div>';
    var m = { el: bg, body: bg.querySelector('.mb'), foot: bg.querySelector('.mf'), close: close, onClose: opts.onClose };
    if (typeof opts.body === 'string') m.body.innerHTML = opts.body; else if (opts.body) m.body.appendChild(opts.body);
    function close() {
      bg.remove();
      stack = stack.filter(function (x) { return x !== m; });
      document.removeEventListener('keydown', key, true);
      if (m.onClose) m.onClose();
    }
    function key(e) { if (e.key === 'Escape' && stack[stack.length - 1] === m) { e.stopPropagation(); close(); } }
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) close(); });
    bg.querySelector('[data-x]').onclick = close;
    document.addEventListener('keydown', key, true);
    root.appendChild(bg);
    stack.push(m);
    setTimeout(function () {
      var f = m.body.querySelector('input:not([type=checkbox]):not([type=hidden]),select,textarea');
      if (f && !opts.noFocus) f.focus();
    }, 30);
    return m;
  };
  WP.topModal = function () { return stack[stack.length - 1]; };
  WP.modalOpen = function () { return stack.length > 0; };

  WP.confirm = function (title, text, okLabel) {
    return new Promise(function (res) {
      var done = false;
      var m = WP.modal({ title: title, size: 'sm', body: '<p>' + esc(text) + '</p>', noFocus: true, onClose: function () { if (!done) res(false); } });
      m.foot.innerHTML = '<button class="btn" data-c>Cancel</button><button class="btn danger solid" data-ok>' + esc(okLabel || 'Delete') + '</button>';
      m.foot.querySelector('[data-c]').onclick = function () { m.close(); };
      m.foot.querySelector('[data-ok]').onclick = function () { done = true; m.close(); res(true); };
      m.foot.querySelector('[data-ok]').focus();
    });
  };

  WP.del = async function (col, id, label) {
    var ok = await WP.confirm('Delete ' + (label ? '“' + label + '”' : 'this item') + '?', 'This cannot be undone.');
    if (!ok) return false;
    try { await WP.remove(col, id, { label: label }); WP.toast('Deleted'); return true; }
    catch (e) { WP.toast(e.message, 'bad'); return false; }
  };

  /* ---------- forms ---------- */
  function optList(f, vals) {
    var o = typeof f.o === 'function' ? f.o(vals) : f.o || [];
    return o.map(function (x) { return typeof x === 'string' ? { v: x, l: x } : x; });
  }
  function fieldHtml(f, v, vals) {
    var id = 'f_' + f.k;
    var req = f.req ? ' required' : '';
    var lab = '<label class="f' + (f.req ? ' req' : '') + (f.wide ? ' wide' : '') + '" for="' + id + '"><span>' + esc(f.l) + '</span>';
    if (f.t === 'section') return '<div class="fieldset-t">' + esc(f.l) + '</div>';
    if (f.t === 'select') {
      return lab + '<select id="' + id + '" name="' + f.k + '"' + req + '>' + (f.blank !== false ? '<option value="">' + esc(f.blank || '—') + '</option>' : '') +
        optList(f, vals).map(function (o) { return '<option value="' + esc(o.v) + '"' + (String(v) === String(o.v) ? ' selected' : '') + '>' + esc(o.l) + '</option>'; }).join('') + '</select><span class="err-msg" data-err="' + f.k + '"></span></label>';
    }
    if (f.t === 'multi') {
      var sel = v || [];
      var opts = optList(f, vals);
      return '<div class="f wide' + '"><label class="f"><span>' + esc(f.l) + '</span></label><div class="chips" id="' + id + '" data-multi="' + f.k + '">' +
        (opts.length ? opts.map(function (o) { return '<label class="chk pill"><input type="checkbox" value="' + esc(o.v) + '"' + (sel.indexOf(o.v) >= 0 ? ' checked' : '') + '>' + esc(o.l) + '</label>'; }).join('') : '<span class="mute small">' + esc(f.none || 'Nothing to choose yet') + '</span>') + '</div></div>';
    }
    if (f.t === 'checkbox') {
      return '<label class="chk' + (f.wide ? ' wide' : '') + '"><input type="checkbox" id="' + id + '" name="' + f.k + '"' + (v ? ' checked' : '') + '> ' + esc(f.l) + '</label>';
    }
    if (f.t === 'textarea') {
      return lab + '<textarea id="' + id + '" name="' + f.k + '"' + req + ' placeholder="' + esc(f.ph || '') + '">' + esc(v || '') + '</textarea><span class="err-msg" data-err="' + f.k + '"></span></label>';
    }
    var type = f.t === 'money' ? 'number' : (f.t || 'text');
    return lab + '<input id="' + id + '" name="' + f.k + '" type="' + type + '"' + req + (type === 'number' ? ' min="0" step="any" inputmode="decimal"' : '') + ' value="' + esc(v == null ? '' : v) + '" placeholder="' + esc(f.ph || '') + '"><span class="err-msg" data-err="' + f.k + '"></span></label>';
  }
  WP.readForm = function (el, fields) {
    var vals = {};
    fields.forEach(function (f) {
      if (f.t === 'section') return;
      if (f.t === 'multi') {
        var box = el.querySelector('[data-multi="' + f.k + '"]');
        vals[f.k] = box ? Array.from(box.querySelectorAll('input:checked')).map(function (i) { return i.value; }) : [];
        return;
      }
      var i = el.querySelector('[name="' + f.k + '"]');
      if (!i) return;
      if (f.t === 'checkbox') vals[f.k] = i.checked;
      else if (f.t === 'number' || f.t === 'money') vals[f.k] = i.value === '' ? '' : WP.num(i.value);
      else vals[f.k] = i.value.trim();
    });
    return vals;
  };
  WP.validate = function (el, fields, vals, extra) {
    var errs = {};
    fields.forEach(function (f) {
      var v = vals[f.k];
      if (f.req && (v === '' || v == null || (Array.isArray(v) && !v.length))) errs[f.k] = f.l + ' is required';
      else if (f.t === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errs[f.k] = 'Enter a valid email';
      else if (f.t === 'tel' && v && !/^[+\d][\d\s()-]{5,}$/.test(v)) errs[f.k] = 'Enter a valid phone number';
      else if ((f.t === 'money' || f.t === 'number') && v !== '' && v < 0) errs[f.k] = 'Must be 0 or more';
      else if (f.max && v && String(v).length > f.max) errs[f.k] = 'Too long';
    });
    if (extra) Object.assign(errs, extra(vals) || {});
    el.querySelectorAll('[data-err]').forEach(function (s) { s.textContent = errs[s.dataset.err] || ''; });
    var first = Object.keys(errs)[0];
    if (first) { var i = el.querySelector('[name="' + first + '"]'); if (i) i.focus(); }
    return !first;
  };

  /* openForm({title, fields, values, onSave(vals) -> Promise, validate(vals) -> errs, size, extraHtml, onMount(m)}) */
  WP.openForm = function (o) {
    var vals = Object.assign({}, o.values || {});
    var m = WP.modal({ title: o.title, size: o.size });
    function paint() {
      m.body.innerHTML = '<form class="grid-form" novalidate>' + o.fields.map(function (f) {
        return fieldHtml(f, vals[f.k] != null ? vals[f.k] : f.def, vals);
      }).join('') + (o.extraHtml || '') + '<button type="submit" hidden></button></form>';
      var form = m.body.querySelector('form');
      form.onsubmit = function (e) { e.preventDefault(); submit(); };
      o.fields.forEach(function (f) {
        if (f.t === 'select' || f.t === 'date') {
          var i = form.querySelector('[name="' + f.k + '"]');
          if (i && o.fields.some(function (g) { return g.dep === f.k; })) {
            i.addEventListener('change', function () {
              Object.assign(vals, WP.readForm(m.body, o.fields));
              paint();
            });
          }
        }
      });
      if (o.onMount) o.onMount(m, vals);
    }
    paint();
    m.foot.innerHTML = '<button class="btn" type="button" data-c>Cancel</button><button class="btn pri" type="button" data-s>' + esc(o.saveLabel || 'Save') + '</button>';
    m.foot.querySelector('[data-c]').onclick = function () { m.close(); };
    var sb = m.foot.querySelector('[data-s]');
    sb.onclick = submit;
    async function submit() {
      var v = WP.readForm(m.body, o.fields);
      if (!WP.validate(m.body, o.fields, v, o.validate)) return;
      sb.disabled = true; sb.textContent = 'Saving…';
      try {
        await o.onSave(v, m);
        m.close();
        if (o.success !== false) WP.toast(o.success || 'Saved', 'ok');
      } catch (e) {
        WP.toast(e.message || 'Could not save', 'bad');
        sb.disabled = false; sb.textContent = o.saveLabel || 'Save';
      }
    }
    return m;
  };

  /* ---------- option helpers ---------- */
  WP.opt = {
    weddings: function () { return WP.visibleWeddings().slice().sort(WP.by('date')).map(function (w) { return { v: w.id, l: WP.weddingTitle(w) }; }); },
    events: function (wid) { return S.data.events.filter(function (e) { return !wid || e.weddingId === wid; }).sort(WP.by('date')).map(function (e) { return { v: e.id, l: e.name + (e.date ? ' · ' + WP.fmtShort(e.date) : '') }; }); },
    team: function () { return S.data.team.filter(function (m) { return m.active !== false && m.role !== 'Client' && m.role !== 'Vendor'; }).sort(WP.by('name')).map(function (m) { return { v: m.id, l: m.name + ' · ' + (m.role || '') }; }); },
    vendors: function () { return S.data.vendors.slice().sort(WP.by('name')).map(function (v) { return { v: v.id, l: v.name + (v.category ? ' · ' + v.category : '') }; }); }
  };

  /* ---------- exports ---------- */
  WP.download = async function (filename, data) {
    if (!S.downloads) {
      WP.toast(WP.t('Downloads are not available in this view. Open WedPilot in a browser on claude.ai.', 'Downloads are not available.'), 'bad');
      return false;
    }
    try { await S.downloads.save({ filename: filename, data: data }); return true; }
    catch (e) {
      if (e && e.code === 'declined') return false;
      WP.toast((e && e.message) || 'Download failed', 'bad');
      return false;
    }
  };
  WP.exportCSV = function (name, rows, cols) { return WP.download(name + '.csv', WP.toCSV(rows, cols)); };
  WP.exportXLSX = async function (name, rows, cols) {
    try { await WP.loadScript(WP.XLSX_URL); } catch (e) { WP.toast(e.message, 'bad'); return; }
    var aoa = [cols.map(function (c) { return c.l; })].concat(rows.map(function (r) { return cols.map(function (c) { return typeof c.v === 'function' ? c.v(r) : r[c.k]; }); }));
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Sheet1');
    var out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    return WP.download(name + '.xlsx', new Uint8Array(out));
  };
  WP.exportPDF = async function (name, title, sub, rows, cols, extraTables) {
    try { await WP.loadScript(WP.JSPDF_URL); await WP.loadScript(WP.AUTOTABLE_URL); } catch (e) { WP.toast(e.message, 'bad'); return; }
    var doc = new window.jspdf.jsPDF({ orientation: cols.length > 5 ? 'landscape' : 'portrait', unit: 'pt' });
    doc.setFontSize(18); doc.setTextColor(38, 50, 56); doc.text(title, 40, 50);
    doc.setFontSize(10); doc.setTextColor(110); doc.text((sub ? sub + '   ·   ' : '') + 'Generated ' + new Date().toLocaleString('en-IN') + ' · WedPilot', 40, 68);
    var clean = function (v) { return String(v == null ? '' : v).replace(/₹/g, 'Rs '); };
    var tables = [{ rows: rows, cols: cols }].concat(extraTables || []);
    var y = 84;
    tables.forEach(function (t) {
      if (t.title) { doc.setFontSize(12); doc.setTextColor(38, 50, 56); doc.text(t.title, 40, y + 14); y += 22; }
      doc.autoTable({
        startY: y, head: [t.cols.map(function (c) { return c.l; })],
        body: t.rows.map(function (r) { return t.cols.map(function (c) { return clean(typeof c.v === 'function' ? c.v(r) : r[c.k]); }); }),
        styles: { fontSize: 9, cellPadding: 5 }, headStyles: { fillColor: [243, 114, 76] }, alternateRowStyles: { fillColor: [248, 247, 245] }, margin: { left: 40, right: 40 }
      });
      y = doc.lastAutoTable.finalY + 20;
    });
    return WP.download(name + '.pdf', doc.output('arraybuffer'));
  };
  WP.exportMenu = function (name, title, sub, getRows, cols, extra) {
    return function (e) {
      var kind = e.target.closest('[data-exp]').dataset.exp;
      var rows = getRows();
      if (kind === 'csv') WP.exportCSV(name, rows, cols);
      else if (kind === 'xlsx') WP.exportXLSX(name, rows, cols);
      else WP.exportPDF(name, title, sub, rows, cols, extra && extra());
    };
  };
  WP.exportButtons = function () {
    return '<span class="row" style="gap:6px"><button class="btn sm" data-exp="pdf">PDF</button><button class="btn sm" data-exp="xlsx">Excel</button><button class="btn sm" data-exp="csv">CSV</button></span>';
  };

  /* ---------- uploads ---------- */
  WP.pickFiles = function (accept, multiple) {
    return new Promise(function (res) {
      var i = document.createElement('input');
      i.type = 'file'; if (accept) i.accept = accept; i.multiple = !!multiple;
      i.onchange = function () { res(Array.from(i.files || [])); };
      i.click();
    });
  };
  WP.uploadFile = async function (file) {
    if (!S.assets) throw new Error(WP.t('Uploading needs Editor access to WedPilot. Ask the owner to make you an Editor.', 'Your WordPress account cannot upload files.'));
    var r = await S.assets.upload(file);
    return { assetId: r.id, url: r.url || ('/_blob/' + r.id), name: file.name, type: r.contentType || file.type, size: r.sizeBytes || file.size };
  };
  WP.fileUrl = function (a) {
    if (!a) return '';
    if (a.url && (/^https:\/\//.test(a.url) || (WP.isWP && /^http:\/\//.test(a.url)))) return a.url;
    if (a.assetId) return '/_blob/' + encodeURIComponent(a.assetId);
    return '';
  };
  WP.isImage = function (a) { return /^image\//.test(a.type || '') || /\.(png|jpe?g|gif|webp|svg)$/i.test(a.name || ''); };
  WP.fmtSize = function (b) { b = WP.num(b); return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; };
})();
