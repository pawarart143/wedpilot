/* WedPilot for WordPress: provides window.claude.use(...) on top of the plugin's REST API,
   so the same app code runs on claude.ai and inside WordPress. */
(function () {
  var CFG = window.WEDPILOT_WP;
  if (!CFG) return;

  function url(path, query) {
    var base = CFG.rest.replace(/\/$/, '');
    var u;
    if (base.indexOf('rest_route=') !== -1) {
      u = base + path; // plain permalinks: ?rest_route=/wedpilot/v1 + /sync
      if (query) u += '&' + query;
    } else {
      u = base + path + (query ? '?' + query : '');
    }
    return u;
  }
  function err(code, message) { var e = new Error(message || code); e.code = code; return e; }
  async function call(method, path, opts) {
    opts = opts || {};
    var headers = { 'X-WP-Nonce': CFG.nonce };
    var body = opts.body;
    if (body && !(body instanceof FormData)) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
    var res;
    try {
      res = await fetch(url(path, opts.query), { method: method, headers: headers, body: body, credentials: 'same-origin' });
    } catch (e) { throw err('unavailable', 'Could not reach your WordPress site. Check your connection.'); }
    var data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        var c = data && data.code;
        if (c === 'rest_cookie_invalid_nonce' || c === 'wedpilot_auth') throw err('revoked', 'Your login session ended. Reload the page to sign in again.');
        throw err('invalid_argument', (data && data.message) || 'Not allowed.');
      }
      if (res.status === 413) throw err('quota_exceeded', 'That file is larger than your site allows.');
      throw err('unavailable', (data && data.message) || ('Server error ' + res.status));
    }
    return data;
  }

  /* ---------------- db ---------------- */
  var cache = {};          // col -> { id -> data }
  var colSubs = {};        // col -> [{next, error}]
  var docSubs = {};        // 'col/id' -> [{next, error}]
  var since = 0, synced = false, syncing = null, timer = null, failCount = 0;
  var pending = {};        // 'col/id' -> number of writes in flight (server copies are ignored meanwhile)
  var queue = [], flushScheduled = false;

  function snapDoc(col, id) {
    var d = cache[col] && cache[col][id];
    return { id: id, exists: !!d, data: function () { return d ? JSON.parse(JSON.stringify(d)) : undefined; }, metadata: { fromCache: !synced, hasPendingWrites: !!pending[col + '/' + id] } };
  }
  function emitCol(col) {
    if (!synced) return;
    var subs = colSubs[col]; if (!subs || !subs.length) return;
    var ids = Object.keys(cache[col] || {});
    var snap = { docs: ids.map(function (id) { return snapDoc(col, id); }), size: ids.length, empty: !ids.length, metadata: { fromCache: false } };
    subs.slice().forEach(function (s) { try { s.next(snap); } catch (e) { console.error(e); } });
  }
  function emitDoc(col, id) {
    if (!synced) return;
    var subs = docSubs[col + '/' + id]; if (!subs || !subs.length) return;
    var snap = snapDoc(col, id);
    subs.slice().forEach(function (s) { try { s.next(snap); } catch (e) { console.error(e); } });
  }
  function emitAll() {
    Object.keys(colSubs).forEach(emitCol);
    Object.keys(docSubs).forEach(function (k) { var i = k.indexOf('/'); emitDoc(k.slice(0, i), k.slice(i + 1)); });
  }
  function localSet(col, id, data) {
    cache[col] = cache[col] || {};
    if (data == null) delete cache[col][id]; else cache[col][id] = data;
  }

  function schedule(ms) {
    clearTimeout(timer);
    timer = setTimeout(sync, ms);
  }
  function interval() { return document.hidden ? 30000 : 4000; }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && synced) schedule(50); });

  async function sync() {
    if (syncing) return syncing;
    syncing = (async function () {
      try {
        var r = await call('GET', '/sync', { query: 'since=' + since });
        var touched = {};
        (r.changes || []).forEach(function (ch) {
          var key = ch.c + '/' + ch.i;
          if (pending[key]) return;
          var cur = cache[ch.c] && cache[ch.c][ch.i];
          if (ch.d == null && !cur) return;
          if (ch.d != null && cur && JSON.stringify(cur) === JSON.stringify(ch.d)) return;
          localSet(ch.c, ch.i, ch.d);
          touched[ch.c] = true;
          if (docSubs[key]) emitDoc(ch.c, ch.i);
        });
        since = Math.max(since, +r.since || 0);
        failCount = 0;
        if (!synced) { synced = true; emitAll(); }
        else Object.keys(touched).forEach(emitCol);
      } catch (e) {
        failCount++;
        if (e.code === 'revoked') {
          Object.keys(colSubs).forEach(function (c) { colSubs[c].forEach(function (s) { if (s.error) s.error(e); }); });
          syncing = null;
          return;
        }
      }
      syncing = null;
      schedule(failCount ? Math.min(60000, 2000 * Math.pow(2, failCount)) : interval());
    })();
    return syncing;
  }

  function enqueue(op) {
    return new Promise(function (resolve, reject) {
      op.resolve = resolve; op.reject = reject;
      queue.push(op);
      if (!flushScheduled) { flushScheduled = true; setTimeout(flush, 0); }
    });
  }
  async function flush() {
    flushScheduled = false;
    var batch = queue.splice(0, 150);
    if (!batch.length) return;
    if (queue.length) { flushScheduled = true; setTimeout(flush, 0); }
    var results = null, failure = null;
    try {
      var r = await call('POST', '/batch', { body: { ops: batch.map(function (o) { return { op: o.op, c: o.c, i: o.i, d: o.d }; }) } });
      results = (r && r.results) || [];
    } catch (e) { failure = e; }
    var rejected = false;
    batch.forEach(function (o, n) {
      var key = o.c + '/' + o.i;
      pending[key] = Math.max(0, (pending[key] || 1) - 1);
      if (!pending[key]) delete pending[key];
      var res = results && results[n];
      if (!failure && res && res.ok) o.resolve();
      else { rejected = true; o.reject(failure || err((res && res.code) || 'unavailable', (res && res.message) || 'Save failed.')); }
    });
    if (rejected) { since = 0; synced = true; await resync(); } else schedule(300);
  }
  /* After a refused write: fetch everything again so the screen shows what the server really has. */
  async function resync() {
    try {
      var r = await call('GET', '/sync', { query: 'since=0' });
      var fresh = {};
      (r.changes || []).forEach(function (ch) { if (ch.d != null) { fresh[ch.c] = fresh[ch.c] || {}; fresh[ch.c][ch.i] = ch.d; } });
      Object.keys(pending).forEach(function (key) { var i = key.indexOf('/'), c = key.slice(0, i), id = key.slice(i + 1); fresh[c] = fresh[c] || {}; if (cache[c] && cache[c][id]) fresh[c][id] = cache[c][id]; else delete fresh[c][id]; });
      cache = fresh;
      since = Math.max(since, +r.since || 0);
      emitAll();
    } catch (e) {}
    schedule(interval());
  }

  function resolvePath(parts) {
    // collection/doc  or  data/users/<uid>/state
    if (parts.length === 4 && parts[0] === 'data' && parts[1] === 'users' && parts[3] === 'state') return { c: 'ustate', i: parts[2] };
    if (parts.length === 2) return { c: parts[0], i: parts[1] };
    throw err('invalid_argument', 'Unsupported path: ' + parts.join('/'));
  }
  function docRef(c, i) {
    return {
      id: i,
      path: c + '/' + i,
      get: async function () { if (!synced) await sync(); return snapDoc(c, i); },
      set: function (data) {
        var copy = JSON.parse(JSON.stringify(data || {}));
        var key = c + '/' + i;
        pending[key] = (pending[key] || 0) + 1;
        localSet(c, i, copy);
        emitCol(c); emitDoc(c, i);
        return enqueue({ op: 'set', c: c, i: i, d: copy });
      },
      delete: function () {
        var key = c + '/' + i;
        pending[key] = (pending[key] || 0) + 1;
        localSet(c, i, null);
        emitCol(c); emitDoc(c, i);
        return enqueue({ op: 'delete', c: c, i: i });
      },
      onSnapshot: function (next, error) {
        var key = c + '/' + i;
        var s = { next: next, error: error };
        (docSubs[key] = docSubs[key] || []).push(s);
        if (synced) setTimeout(function () { emitDoc(c, i); }, 0); else sync();
        return function () { docSubs[key] = (docSubs[key] || []).filter(function (x) { return x !== s; }); };
      }
    };
  }
  var db = {
    collection: function (col) {
      return {
        doc: function (id) { return docRef(col, id); },
        onSnapshot: function (next, error) {
          var s = { next: next, error: error };
          (colSubs[col] = colSubs[col] || []).push(s);
          if (synced) setTimeout(function () { emitCol(col); }, 0); else sync();
          return function () { colSubs[col] = (colSubs[col] || []).filter(function (x) { return x !== s; }); };
        },
        get: async function () {
          if (!synced) await sync();
          var ids = Object.keys(cache[col] || {});
          return { docs: ids.map(function (id) { return snapDoc(col, id); }), size: ids.length, empty: !ids.length, metadata: { fromCache: false } };
        }
      };
    },
    doc: function (path) { var p = resolvePath(String(path).split('/').filter(Boolean)); return docRef(p.c, p.i); }
  };

  /* ---------------- user ---------------- */
  var me = { id: CFG.user.id, name: CFG.user.name, email: CFG.user.email };
  var user = {
    id: async function () { return me.id; },
    me: async function () { return me; },
    isOwner: async function () { return !!CFG.isOwner; },
    canEdit: async function () { return !!CFG.canEdit; },
    can: async function (what) { return what === 'data.write' ? !!CFG.canEdit : !!CFG.canEdit; },
    profiles: async function (ids) {
      ids = (ids || []).filter(Boolean);
      var out = {};
      if (!ids.length) return out;
      var list = await call('GET', '/users', { query: 'ids=' + encodeURIComponent(ids.join(',')) });
      (list || []).forEach(function (u) { out[u.id] = { id: u.id, name: u.name }; });
      return out;
    },
    search: async function (q) {
      var list = await call('GET', '/users', { query: 'q=' + encodeURIComponent(q || '') });
      return list || [];
    }
  };

  /* ---------------- assets (WordPress media library) ---------------- */
  var assets = {
    upload: async function (file) {
      var fd = new FormData();
      fd.append('file', file, file.name);
      var r = await call('POST', '/upload', { body: fd });
      return { id: r.id, url: r.url, contentType: r.contentType, sizeBytes: r.sizeBytes };
    },
    delete: async function (id) { if (/^\d+$/.test(String(id))) await call('DELETE', '/upload/' + id); }
  };

  /* ---------------- downloads ---------------- */
  var downloads = {
    save: async function (o) {
      var blob = o.data instanceof Blob ? o.data : new Blob([o.data], { type: o.mimeType || 'application/octet-stream' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = o.filename || 'download';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      return true;
    }
  };

  var caps = { db: db, user: user, downloads: downloads, ui: null };
  if (CFG.upload) caps.assets = assets;

  window.claude = {
    use: async function (name) {
      if (!(name in caps) || !caps[name]) throw err('not_granted', name + ' is not available in WordPress.');
      return caps[name];
    }
  };
})();
