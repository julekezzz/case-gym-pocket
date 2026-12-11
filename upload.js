/* Case Gym automatic upload: every completed round goes into a local outbox and is sent to the private results repo through the
 * GitHub Contents API (PUT rounds/<id>.json). Idempotent by record id. A record leaves the outbox only after a confirmed upload.
 * The token lives only in this browser's localStorage; it is never in code, never logged, never put in a message or a URL.
 * Works in the browser (window.GymUpload) and in node (module.exports; tests pass a fake env: storage, fetch, online, hostname). */
(function (root, factory) {
  var mod = factory();
  if (typeof module === 'object' && module.exports) { module.exports = mod; }
  else { root.GymUpload = mod; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var K_OUTBOX = 'casegym.upload.outbox.v1', K_DONE = 'casegym.upload.done.v1', K_LAST = 'casegym.upload.last.v1', K_TOKEN = 'casegym.upload.token.v1',
    K_DEVICE = 'casegym.upload.device.v1', K_SET = 'casegym.upload.settings.v1';
  var API = 'https://api.github.com', REPO_NAME = 'case-gym-sync', DEFAULT_DAYS = 120, WARN_DAYS = 14, DAY = 86400000;
  var LABELS = ['phone', 'laptop'];

  function create(env) {
    var store = env.storage, doFetch = env.fetch, busy = null, last = { error: null };
    function now() { return env.now ? env.now() : Date.now(); }
    function online() { return env.online ? !!env.online() : true; }
    function get(k, dflt) { try { var v = store.getItem(k); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; } }
    function put(k, v) { try { store.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

    // ---- device and settings -----------------------------------------------------------------------------------
    function randomId() {
      var s = '', a = 'abcdefghjkmnpqrstuvwxyz23456789';
      for (var i = 0; i < 8; i++) { s += a.charAt(Math.floor((env.random ? env.random() : Math.random()) * a.length)); }
      return s;
    }
    function deviceId() {
      var d = get(K_DEVICE, null);
      if (!d || !d.id) { d = { id: 'dev-' + randomId() }; put(K_DEVICE, d); }
      return d.id;
    }
    function settings() { var s = get(K_SET, null); return s && typeof s === 'object' ? s : {}; }
    function label() { var l = settings().label; return LABELS.indexOf(l) >= 0 ? l : 'phone'; }
    function setLabel(l) { if (LABELS.indexOf(l) < 0) { return; } var s = settings(); s.label = l; put(K_SET, s); }
    /* The repo is derived from the page address (owner.github.io), so no account name sits in the code. A different repo can be typed in Settings. */
    function repo() {
      var s = settings();
      if (s.repo && /^[\w.-]+\/[\w.-]+$/.test(s.repo)) { return s.repo; }
      var m = /^([\w-]+)\.github\.io$/i.exec(env.hostname || '');
      return m ? m[1] + '/' + REPO_NAME : '';
    }
    function setRepo(r) { var s = settings(); s.repo = String(r || '').trim(); put(K_SET, s); }

    // ---- token ---------------------------------------------------------------------------------------------------
    function tokenInfo() { var t = get(K_TOKEN, null); return t && t.token ? t : null; }
    function hasToken() { return !!tokenInfo(); }
    function saveToken(token, days) {
      token = String(token || '').replace(/\s+/g, '');
      if (token.length < 20) { return { ok: false, error: 'That does not look like a token (too short).' }; }
      var d = days > 0 ? days : DEFAULT_DAYS;
      put(K_TOKEN, { token: token, saved: now(), expires: now() + d * DAY });
      last.error = null;
      return { ok: true };
    }
    function forgetToken() { try { store.removeItem(K_TOKEN); } catch (e) { /* ignore */ } last.error = null; }
    function maskedToken() {
      var t = tokenInfo();
      return t ? '•••••••• ' + t.token.slice(-4) : '';
    }
    function expiry() {
      var t = tokenInfo();
      if (!t) { return null; }
      var left = Math.ceil((t.expires - now()) / DAY);
      return { days_left: left, expired: left <= 0, soon: left > 0 && left <= WARN_DAYS, date: new Date(t.expires).toISOString().slice(0, 10) };
    }

    // ---- outbox ----------------------------------------------------------------------------------------------------
    function outbox() { var o = get(K_OUTBOX, []); return Array.isArray(o) ? o : []; }
    function done() { var d = get(K_DONE, {}); return d && typeof d === 'object' ? d : {}; }
    function safeId(id) { return String(id).replace(/[^A-Za-z0-9._-]/g, '_'); }
    function stamp(rec) {
      var o = {};
      Object.keys(rec).forEach(function (k) { o[k] = rec[k]; });
      o.source = 'pocket';
      o.device = o.device || deviceId();
      o.device_label = o.device_label || label();
      return o;
    }
    /* Add a finished round. Same id twice is one entry. Returns the number waiting. */
    function add(rec) {
      if (!rec || typeof rec.id !== 'string' || !rec.id) { return outbox().length; }
      var o = outbox();
      if (!o.some(function (x) { return x.id === rec.id; }) && !done()[rec.id]) { o.push(stamp(rec)); put(K_OUTBOX, o); }
      return o.length;
    }
    function pending() { return outbox().length; }

    // ---- upload ----------------------------------------------------------------------------------------------------
    function b64(text) { return env.b64 ? env.b64(text) : btoa(unescape(encodeURIComponent(text))); }
    function headers() {
      return { 'Authorization': 'Bearer ' + tokenInfo().token, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' };
    }
    /* Resolves { ok: true } (stored, or already there) or { ok: false, kind: 'auth' | 'failed' | 'offline', detail }. */
    function putFile(path, obj, message) {
      var r = repo();
      if (!r) { return Promise.resolve({ ok: false, kind: 'failed', detail: 'No results repo set (Settings).' }); }
      var body = JSON.stringify({ message: message, content: b64(JSON.stringify(obj)) });
      return Promise.resolve().then(function () {
        return doFetch(API + '/repos/' + r + '/contents/' + path, { method: 'PUT', headers: headers(), body: body });
      }).then(function (res) {
        if (res.status === 200 || res.status === 201) { return { ok: true }; }
        if (res.status === 422) {   // the file exists (we did not send its sha): an earlier upload of this id got through
          return res.text().then(function (t) { return /sha/i.test(t) ? { ok: true, existed: true } : { ok: false, kind: 'failed', detail: 'HTTP 422' }; }, function () { return { ok: false, kind: 'failed', detail: 'HTTP 422' }; });
        }
        if (res.status === 401) { return { ok: false, kind: 'auth', detail: 'HTTP 401' }; }
        if (res.status === 403 || res.status === 429) {
          var rem = res.headers && res.headers.get ? res.headers.get('x-ratelimit-remaining') : null;
          return { ok: false, kind: rem === '0' || res.status === 429 ? 'failed' : 'auth', detail: 'HTTP ' + res.status };
        }
        if (res.status === 404) { return { ok: false, kind: 'auth', detail: 'HTTP 404 (repo not found or the token cannot see it)' }; }
        return { ok: false, kind: 'failed', detail: 'HTTP ' + res.status };
      }, function () { return { ok: false, kind: online() ? 'failed' : 'offline', detail: 'network' }; });
    }
    function status() {
      var n = pending(), ex = expiry();
      if (!hasToken()) { return { kind: 'notoken', n: n, text: n ? n + ' result(s) only on this device: set up upload in Settings' : 'Upload is not set up (Settings)' }; }
      if (ex && ex.expired) { return { kind: 'auth', n: n, text: 'Key expired or invalid: renew in Settings' }; }
      if (last.error === 'auth') { return { kind: 'auth', n: n, text: 'Key expired or invalid: renew in Settings' }; }
      if (busy) { return { kind: 'uploading', n: n, text: 'Uploading ' + n + '…' }; }
      if (!n) { return { kind: 'ok', n: 0, text: 'All results uploaded' }; }
      if (!online()) { return { kind: 'offline', n: n, text: n + ' waiting to upload (offline)' }; }
      if (last.error === 'failed') { return { kind: 'failed', n: n, text: 'Upload failed: tap to retry' }; }
      return { kind: 'waiting', n: n, text: n + ' waiting to upload' };
    }
    /* Send everything in the outbox, oldest first, one by one. A record is removed only after its upload is confirmed. */
    function flush() {
      if (busy) { return busy; }
      var ex = expiry();
      if (!hasToken() || !pending()) { return Promise.resolve(status()); }
      if (ex && ex.expired) { last.error = 'auth'; return Promise.resolve(status()); }
      if (!online()) { return Promise.resolve(status()); }
      last.error = null;
      var chain = Promise.resolve(true);
      busy = chain.then(function loop() {
        var o = outbox();
        if (!o.length) { return true; }
        var rec = o[0];
        return putFile((rec.report ? 'reports/' : 'rounds/') + safeId(rec.id) + '.json', rec, (rec.report ? 'report ' : 'round ') + safeId(rec.id)).then(function (r) {
          if (!r.ok) { last.error = r.kind === 'auth' ? 'auth' : r.kind === 'offline' ? null : 'failed'; return false; }
          var rest = outbox().filter(function (x) { return x.id !== rec.id; });
          put(K_OUTBOX, rest);
          var d = done(); d[rec.id] = 1; put(K_DONE, d); put(K_LAST, { t: now() });
          return loop();
        });
      }).then(function () { busy = null; return status(); }, function () { busy = null; last.error = 'failed'; return status(); });
      return busy;
    }
    /* "Last upload: <time> · <N> rounds on GitHub". The time is kept on the phone; the count is read from the results repo
     * (the rounds/ folder, test files not counted). remoteCount() resolves { ok: true, n } or { ok: false } (offline, no token, error). */
    function lastUpload() { var l = get(K_LAST, null); return l && l.t ? l.t : null; }
    function remoteCount() {
      var r = repo();
      if (!hasToken() || !r || !online()) { return Promise.resolve({ ok: false }); }
      return Promise.resolve().then(function () {
        return doFetch('https://api.github.com/repos/' + r + '/contents/rounds?per_page=1000', { method: 'GET', headers: headers() });
      }).then(function (res) {
        if (res.status === 404) { return { ok: true, n: 0 }; }
        if (res.status !== 200) { return { ok: false }; }
        return res.json().then(function (list) {
          var n = Array.isArray(list) ? list.filter(function (f) { return f && /\.json$/.test(f.name) && f.name.indexOf('_test-') !== 0; }).length : 0;
          put(K_LAST, Object.assign({}, get(K_LAST, {}), { n: n, checked: now() }));
          return { ok: true, n: n };
        });
      }).then(null, function () { return { ok: false }; });
    }
    /* One-time backup: put every locally stored record into the outbox (ids already confirmed are skipped), then flush. */
    function backupAll(records) {
      var added = 0, d = done(), o = outbox();
      (records || []).forEach(function (rec) {
        if (!rec || typeof rec.id !== 'string' || d[rec.id] || o.some(function (x) { return x.id === rec.id; })) { return; }
        o.push(stamp(rec)); added += 1;
      });
      put(K_OUTBOX, o);
      return flush().then(function (s) { s.added = added; return s; });
    }
    /* Writes a small test file: proves the token, the repo and the Contents write permission in one go. Files starting with _ are ignored at home. */
    function testConnection() {
      if (!hasToken()) { return Promise.resolve({ ok: false, kind: 'notoken', text: 'No token saved yet.' }); }
      var ex = expiry();
      if (ex && ex.expired) { return Promise.resolve({ ok: false, kind: 'auth', text: 'Key expired: renew it in Settings.' }); }
      if (!online()) { return Promise.resolve({ ok: false, kind: 'offline', text: 'You are offline: try again with a connection.' }); }
      return putFile('rounds/_test-' + deviceId() + '.json', { test: true, device: deviceId() }, 'connection test').then(function (r) {
        if (r.ok) { last.error = null; return { ok: true, text: 'Connected: this device can write results to ' + repo() + '.' }; }
        if (r.kind === 'auth') { last.error = 'auth'; return { ok: false, kind: 'auth', text: 'Key expired or invalid, or it has no access to the results repo (' + r.detail + '). Renew it in Settings.' }; }
        return { ok: false, kind: r.kind, text: 'Could not reach the repo (' + r.detail + '). Try again.' };
      });
    }
    return { add: add, pending: pending, flush: flush, status: status, backupAll: backupAll, testConnection: testConnection, lastUpload: lastUpload, remoteCount: remoteCount, saveToken: saveToken,
      forgetToken: forgetToken, hasToken: hasToken, maskedToken: maskedToken, expiry: expiry, deviceId: deviceId, label: label, setLabel: setLabel,
      repo: repo, setRepo: setRepo, busy: function () { return !!busy; } };
  }
  return { create: create, KEYS: { outbox: K_OUTBOX, done: K_DONE, token: K_TOKEN, device: K_DEVICE, settings: K_SET }, DEFAULT_DAYS: DEFAULT_DAYS };
});
