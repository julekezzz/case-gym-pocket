/* Case Gym trainer UI. Vanilla JS, no network except the local server's /api/*, no telemetry.
 * Works under http://127.0.0.1 (server.py) and under file:// (results stay in localStorage, Export/Import JSON). */
(function () {
  'use strict';
  var G = window.GymGen || {};
  var C = G.common;

  // ---- configuration ---------------------------------------------------------------------------
  var MODULES = [
    { key: 'arithmetic', letter: 'A', title: 'Arithmetic Sprint', blurb: 'Big-number × and ÷, %, growth, CAGR, weighted averages.', defaultN: 20 },
    { key: 'casemath', letter: 'B', title: 'Case Math', blurb: 'Word problems: pick the setup, then the number.', defaultN: 8 },
    { key: 'scale', letter: 'C', title: 'Scale & Units (incl. Dutch)', blurb: 'Million/billion, miljard/biljoen, per unit vs total, per month vs per year.', defaultN: 20 },
    { key: 'exhibit', letter: 'D', title: 'Exhibit Sprint', blurb: 'Read a chart or table: a value, a share or growth, then the key insight.', defaultN: 8 },
    { key: 'anchors', letter: 'E', title: 'Anchors & Benchmarks', blurb: 'Recall Dutch and EU numbers, and the typical margin of an industry.', defaultN: 15 },
    { key: 'cards', letter: 'G', title: 'Flashcards (self-graded)', blurb: 'Anchors, benchmarks, formulas. You grade yourself; not counted toward levels.', defaultN: 15, selfGraded: true }
  ];
  /* Pacing and promotion constants live in generators/levels.js (one source, also read by tools/progression.py). */
  var L = window.GymLevels;
  var TARGETS = L.TARGETS, PROMOTE_ACC = L.PROMOTE_ACC, DEMOTE_ACC = L.DEMOTE_ACC, SPRINT_SECONDS = L.SPRINT_SECONDS, MIN_ROUND = L.MIN_ROUND, C_DEMOTE_ROUNDS = L.DEMOTE_ROUNDS;
  var TAGS = [
    { tag: 'scale', key: 's', label: 'Scale (zeros, million/billion)' },
    { tag: '% base', key: 'b', label: '% base (wrong denominator)' },
    { tag: 'arithmetic slip', key: 'a', label: 'Arithmetic slip' },
    { tag: 'setup', key: 'u', label: 'Setup (wrong formula)' },
    { tag: 'misread', key: 'm', label: 'Misread the question' },
    { tag: 'order of magnitude', key: 'o', label: 'Order of magnitude (wrong k / m / bn)' },
    { tag: 'typo', key: 'y', label: 'Typo / submitted too early' },
    { tag: 'time pressure', key: 'p', label: 'Time pressure (rushed)' },
    { tag: 'too hard', key: 'h', label: "Too hard / didn't know how" },
    { tag: 'anchor', key: 'n', label: 'Anchor (did not know the number)' },
    { tag: 'insight', key: 'i', label: 'Insight (true detail, not the key message)' },
    { tag: 'misclick', key: 'c', label: 'Misclick (tapped wrong option)' }
  ];
  var AUTO_MS = 700;
  var KEY_STATE = 'casegym.trainer.state.v1', KEY_HISTORY = 'casegym.trainer.history.v1',
    KEY_PENDING = 'casegym.trainer.pending.v1', KEY_PREFS = 'casegym.trainer.prefs.v1', KEY_EXPORTED = 'casegym.trainer.exported.v1';
  var POCKET = !!window.CASE_GYM_POCKET;

  // ---- safe storage --------------------------------------------------------------------------
  function load(key, fallback) {
    try { var v = window.localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  var demo = false, demoSnap = null, demoMode = false;   // Demo (not saved): nothing is written to the browser, state is restored at the end
  function save(key, value) {
    if (demo) { return false; }
    try { window.localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }

  // ---- helpers -------------------------------------------------------------------------------
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text !== undefined && text !== null) { e.textContent = text; }
    return e;
  }
  function clear(node) { while (node.firstChild) { node.removeChild(node.firstChild); } }
  function median(xs) {
    if (!xs.length) { return 0; }
    var s = xs.slice().sort(function (a, b) { return a - b; }), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  function fmtSecs(s) { return (Math.round(s * 10) / 10).toFixed(1) + ' s'; }
  function fmtClock(s) {
    s = Math.max(0, Math.ceil(s));
    var m = Math.floor(s / 60), r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }
  function today() {
    try {
      var parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      var o = {};
      parts.forEach(function (p) { o[p.type] = p.value; });
      if (o.year && o.month && o.day) { return o.year + '-' + o.month + '-' + o.day; }
    } catch (e) { /* fall through */ }
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function moduleInfo(key) { for (var i = 0; i < MODULES.length; i++) { if (MODULES[i].key === key) { return MODULES[i]; } } return null; }
  function target(mod, level) { return TARGETS[mod][level - 1]; }
  function prettyKind(k) { return k.replace(/_/g, ' '); }

  // ---- answer parsing ------------------------------------------------------------------------
  var SCALE_WORDS = {
    k: 1e3, thousand: 1e3, duizend: 1e3,
    m: 1e6, mn: 1e6, mln: 1e6, mio: 1e6, million: 1e6, miljoen: 1e6,
    b: 1e9, bn: 1e9, billion: 1e9, mld: 1e9, mrd: 1e9, miljard: 1e9,
    t: 1e12, tn: 1e12, trillion: 1e12, biljoen: 1e12
  };
  var UNIT_SCALE = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12, duizend: 1e3, miljoen: 1e6, miljard: 1e9, biljoen: 1e12 };

  function parseDigits(s, lang) {
    var hasComma = s.indexOf(',') >= 0, hasDot = s.indexOf('.') >= 0;
    if (lang === 'nl') {
      if (hasComma) { s = s.replace(/\./g, '').replace(',', '.'); }
      else if (hasDot && /^\d{1,3}(\.\d{3})+$/.test(s)) { s = s.replace(/\./g, ''); }
    } else {
      if (hasComma && hasDot) { s = s.replace(/,/g, ''); }
      else if (hasComma && /^\d{1,3}(,\d{3})+$/.test(s)) { s = s.replace(/,/g, ''); }
      else if (hasComma) { s = s.replace(',', '.'); }
    }
    if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) { return NaN; }
    return parseFloat(s);
  }
  /* "€8.4m", "−12,5%", "3,5 miljard", "1,200", "40x" -> number in the item's unit, or NaN. */
  function parseAnswer(raw, item) {
    var s = String(raw || '').trim().toLowerCase().replace(/ /g, ' ');
    if (!s) { return NaN; }
    s = s.replace(/(\d)\s+(?=\d{3}(?!\d))/g, '$1');  // "1 200 000" -> "1200000"
    var m = /^([-−–+]|minus\s+)?\s*[€$]?\s*(\d[\d.,]*)\s*(%|×|x(?![a-z]))?\s*([a-z]+)?/.exec(s);
    if (!m) { return NaN; }
    var v = parseDigits(m[2].replace(/\s/g, ''), item.lang);
    if (!isFinite(v)) { return NaN; }
    var word = m[4] || '';
    var mult = Object.prototype.hasOwnProperty.call(SCALE_WORDS, word) ? SCALE_WORDS[word] : 1;
    if (mult !== 1) {
      var unitScale = UNIT_SCALE[item.unit];
      v = unitScale ? v * mult / unitScale : v * mult;
    }
    if (m[1] && m[1] !== '+') { v = -v; }
    return v;
  }
  function isCorrect(value, item) { return C.isCorrect(value, item); }
  /* Units: an item either names its unit ("unit given": printed as a fixed suffix, never typed) or the magnitude is the
   * point ("unit required": type k / m / bn or the full number; a wrong magnitude is a miss, tagged order of magnitude). */
  function unitRequired(item) { return item.unit_mode === 'required'; }
  function suggestTag(value, item, setupChoice) {
    if (setupChoice && !setupChoice.correct) { return setupChoice.error || 'setup'; }
    if (!isFinite(value) || value === 0) { return 'misread'; }
    var ratio = Math.abs(value / item.answer), k = Math.round(Math.log10(ratio));
    if (k !== 0 && Math.abs(ratio / Math.pow(10, k) - 1) <= 1e-6) { return 'typo'; }   // same digits, wrong zeros or unit: an entry error
    if (k !== 0 && Math.abs(ratio / Math.pow(10, k) - 1) <= Math.max(0.05, item.tolerance * 2)) { return unitRequired(item) ? 'order of magnitude' : 'scale'; }
    if (item.unit === '%' && item.tags && item.tags.indexOf('% base') >= 0) { return '% base'; }
    return 'arithmetic slip';
  }

  // ---- persistent state ------------------------------------------------------------------------
  var state = load(KEY_STATE, null) || {};
  MODULES.forEach(function (m) {
    var s = state[m.key];
    if (!s || typeof s !== 'object') { s = state[m.key] = {}; }
    if (!(s.level >= 1 && s.level <= 5)) { s.level = 1; }
    delete s.window;   // the old rolling window is gone: levels now change only at the end of a counted round
    if (!s.last || typeof s.last !== 'object') { s.last = null; }   // last counted round: {n, ok, median, level, target, result, to}
    if (typeof s.low !== 'number') { s.low = 0; }   // counted rounds in a row below the demote line
    if (!Array.isArray(s.queue)) { s.queue = []; }
    if (typeof s.served !== 'number') { s.served = 0; }
  });
  var prefs = load(KEY_PREFS, null) || {};
  if (prefs.mode !== 'time') { prefs.mode = 'items'; }
  if (typeof prefs.pressure !== 'boolean') { prefs.pressure = false; }
  if (typeof prefs.auto !== 'boolean') { prefs.auto = true; }
  if (!prefs.n || typeof prefs.n !== 'object') { prefs.n = {}; }
  var lastModule = prefs.last || 'arithmetic';

  function saveState() { save(KEY_STATE, state); }
  function savePrefs() { save(KEY_PREFS, prefs); }

  // ---- server / persistence of summaries -----------------------------------------------------------
  var server = { up: false, checked: false };
  function viaServer() { return !POCKET && /^https?:$/.test(window.location.protocol); }

  function ping(cb) {
    if (!viaServer() || !window.fetch) { server.checked = true; server.up = false; return cb(); }
    fetch('/api/ping', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      server.up = !!(j && j.ok); server.checked = true; cb();
    }).catch(function () { server.up = false; server.checked = true; cb(); });
  }
  function postRecord(rec) {
    return fetch('/api/log', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'gym-summary', record: rec })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { throw new Error((j && j.error) || ('HTTP ' + r.status)); }
        return j;
      });
    });
  }
  function addHistory(rec) {
    var h = load(KEY_HISTORY, []);
    if (!Array.isArray(h)) { h = []; }
    for (var i = 0; i < h.length; i++) { if (h[i].id === rec.id) { return; } }
    h.push(rec);
    if (h.length > 500) { h = h.slice(h.length - 500); }
    save(KEY_HISTORY, h);
  }
  function addPending(rec) {
    var p = load(KEY_PENDING, []);
    if (!Array.isArray(p)) { p = []; }
    if (!p.some(function (x) { return x.id === rec.id; })) { p.push(rec); }
    save(KEY_PENDING, p);
  }
  function flushPending(done) {
    var p = load(KEY_PENDING, []);
    if (!server.up || !Array.isArray(p) || !p.length) { return done && done(0, 0); }
    var sent = 0, failed = 0, left = [];
    var chain = Promise.resolve();
    p.forEach(function (rec) {
      chain = chain.then(function () {
        return postRecord(rec).then(function () { sent++; }).catch(function () { failed++; left.push(rec); });
      });
    });
    chain.then(function () { save(KEY_PENDING, left); if (done) { done(sent, failed); } });
  }
  /* Store locally always; send to the server when it is there, else keep it pending for later. */
  function persistSummary(rec, cb) {
    addHistory(rec);
    if (POCKET && U) {   // every finished round goes into the outbox, then up to the results repo when online
      U.add(rec);
      renderUpload();
      U.flush().then(function () { renderUpload(); refreshRemote(); });
      return cb('Saved on this device. ' + (U.hasToken() ? 'Uploading to your results repo\u2026 (status on the home screen)' : 'Upload is not set up yet (Settings); until then use Export a sync code (Results and backup).'));
    }
    if (!server.up) { addPending(rec); return cb(POCKET ? 'Saved in this browser. Export a sync code (Results and backup) to bring it home.' : viaServer() ? 'Server not reachable: saved in this browser; it will be sent next time.' : 'Opened as a file: saved in this browser. Use Export JSON to back it up.'); }
    postRecord(rec).then(function () { cb('Logged to gym_log.jsonl.'); })
      .catch(function (e) { addPending(rec); cb('The server refused the record (' + e.message + '). Saved in this browser instead.'); });
  }

  // ---- automatic upload (pocket only): outbox, status, settings ---------------------------------------------------
  var U = null;
  if (POCKET && window.GymUpload) {
    try {
      U = GymUpload.create({ storage: window.localStorage, fetch: function (u, o) { return window.fetch(u, o); },
        online: function () { return navigator.onLine !== false; }, hostname: window.location.hostname });
    } catch (e) { U = null; }
  }
  var remote = { state: 'idle', n: 0 };   // count of rounds in the results repo: idle | ok | failed
  function fmtWhen(t) {
    var d = new Date(t), mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
    return d.getDate() + ' ' + mo + ' ' + (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
  }
  function uploadLine() {
    var t = U.lastUpload(), head = 'Last upload: ' + (t ? fmtWhen(t) : 'none yet on this phone');
    if (remote.state === 'ok') { return head + ' \u00b7 ' + remote.n + ' round' + (remote.n === 1 ? '' : 's') + ' on GitHub'; }
    if (remote.state === 'failed') { return head + ' \u00b7 couldn\u2019t check GitHub'; }
    return U.hasToken() ? head + ' \u00b7 checking GitHub\u2026' : head;
  }
  function refreshRemote() {
    if (!U) { return; }
    U.remoteCount().then(function (r) { remote = r.ok ? { state: 'ok', n: r.n } : { state: U.hasToken() ? 'failed' : 'idle', n: 0 }; renderUpload(); });
  }
  function renderUpload() {
    $('upload-row').hidden = !U;
    if (!U) { return; }
    $('upload-last').textContent = uploadLine();
    if (POCKET) { $('conn').hidden = true; }   // the upload status replaces the old "saved in this browser" badge
    var s = U.status(), b = $('upload-status');
    b.textContent = s.text;
    b.className = 'upstat ' + s.kind;
    $('btn-upload-now').hidden = !(U.hasToken() && s.n > 0) || s.kind === 'auth';
    $('btn-upload-now').disabled = s.kind === 'uploading';
    if (!$('view-settings').hidden) { renderSettings(); }
    if (POCKET && U) { $('data-status').textContent = s.text + '.'; }
  }
  function uploadNow() { if (U) { U.flush().then(function () { renderUpload(); refreshRemote(); }); renderUpload(); } }
  function renderSettings() {
    if (!U) { return; }
    var ex = U.expiry();
    $('set-status').textContent = U.status().text + (ex && !ex.expired ? ' \u00b7 key valid until ' + ex.date + (ex.soon ? ' (soon: renew it)' : '') : '');
    $('set-masked').textContent = U.hasToken() ? 'Token saved: ' + U.maskedToken() : 'No token saved on this device.';
    $('set-label').value = U.label();
  }
  function setMsg(t, bad) { var m = $('set-msg'); m.textContent = t; m.className = 'verdict ' + (bad ? 'bad' : 'good'); }
  function openSettings() { show('settings'); renderSettings(); setMsg('', false); }
  function wireUpload() {
    $('btn-upload-now').onclick = uploadNow;
    $('btn-set-upload').onclick = function () { setMsg('Uploading\u2026', false); U.flush().then(function (s) { renderUpload(); setMsg(s.text, s.kind === 'auth' || s.kind === 'failed'); }); };
    $('btn-settings').onclick = openSettings;
    $('upload-status').onclick = function () { var k = U.status().kind; if (k === 'auth' || k === 'notoken') { openSettings(); } else { uploadNow(); } };
    $('btn-set-back').onclick = function () { show('home'); renderHome(); };
    $('set-label').onchange = function () { U.setLabel($('set-label').value); };
    $('btn-token-save').onclick = function () {
      var r = U.saveToken($('set-token').value, parseInt($('set-days').value, 10));
      $('set-token').value = '';
      if (!r.ok) { setMsg(r.error, true); return; }
      renderUpload(); renderSettings(); setMsg('Token saved on this device. Tap "Test connection".', false);
    };
    $('btn-test').onclick = function () { setMsg('Testing\u2026', false); U.testConnection().then(function (r) { renderUpload(); setMsg(r.text, !r.ok); }); };
    $('btn-forget').onclick = function () { U.forgetToken(); renderUpload(); renderSettings(); setMsg('Token removed from this device. Results waiting to upload stay here.', false); };
    $('btn-backup').onclick = function () {
      setMsg('Backing up\u2026', false);
      U.backupAll(load(KEY_HISTORY, [])).then(function (s) {
        renderUpload();
        setMsg(s.kind === 'ok' ? 'Backup done: all ' + (load(KEY_HISTORY, []).length) + ' stored result(s) are in the results repo.' : s.text + (s.added ? ' (' + s.added + ' queued)' : ''), s.kind !== 'ok');
      });
    };
    window.addEventListener('online', function () { renderUpload(); uploadNow(); });
    window.addEventListener('offline', renderUpload);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { uploadNow(); } });
  }

  // ---- views ---------------------------------------------------------------------------------
  var view = 'home';
  function show(name) {
    view = name;
    ['home', 'run', 'summary', 'settings'].forEach(function (v) { $('view-' + v).hidden = v !== name; });
    document.body.classList.toggle('running', name === 'run');
    if (name === 'home' && homeTab === 'levels') { renderLevels(); }   // phone layout: title, chips and badge only on home
  }

  function renderConn() {
    var b = $('conn');
    if (!server.checked) { b.textContent = 'checking…'; b.className = 'badge'; return; }
    if (server.up) { b.textContent = 'server: logging to data/'; b.className = 'badge ok'; }
    else if (POCKET) { b.textContent = 'pocket gym: saved in this browser'; b.className = 'badge ok'; }
    else if (viaServer()) { b.textContent = 'server offline: saving in browser'; b.className = 'badge warn'; }
    else { b.textContent = 'file mode: saving in browser'; b.className = 'badge warn'; }
    var p = load(KEY_PENDING, []), n = Array.isArray(p) ? p.length : 0;
    $('btn-flush').hidden = !(server.up && n);
    if (POCKET && U) { return; }   // the pocket gym shows the upload status instead (renderUpload)
    $('data-status').textContent = (n ? n + ' sprint result(s) not yet in data/gym_log.jsonl. ' : 'Nothing waiting to be sent. ') +
      (server.up ? '' : POCKET ? 'Tap "Export sync code" and paste it at home with: ./gym import <code>.' : 'Export JSON to keep a backup; import it later with the server running to merge it (duplicates are skipped).');
  }

  /* ---- Rounds: a level changes only at the END of a completed round, from that round's items alone (GymLevels.decideRound) ---- */
  function roundText(d) {
    if (!d.counted) {
      return 'Practice only, not counted: ' + d.n + ' item' + (d.n === 1 ? '' : 's') + (d.placement ? ' (placement sprint).' : !d.completed ? ' (ended early). A round counts when it is completed.' :
        ' (a round needs at least ' + d.min + ' items to count).') + ' The level stays at L' + d.level + '.';
    }
    var head = 'Round: ' + d.ok + '/' + d.n + ' (' + Math.round(d.accuracy * 100) + '%), median ' + Math.round(d.median) + ' s vs target ' + d.target + ' s → ';
    if (d.result === 'promoted') { return head + 'promoted to L' + d.to; }
    if (d.result === 'demoted') { return head + 'back to L' + d.to + ' (second round in a row below ' + Math.round(DEMOTE_ACC * 100) + '%)'; }
    var parts = [];
    if (d.accuracy < DEMOTE_ACC) {
      parts.push(d.low + ' of ' + C_DEMOTE_ROUNDS + ' low rounds in a row' + (d.level > 1 ? '; another round below ' + Math.round(DEMOTE_ACC * 100) + '% drops you to L' + (d.level - 1) : ''));
    }
    if (d.level < 5) {
      if (d.need_ok > 0) { parts.push(d.need_ok + ' more correct needed'); }
      if (d.too_slow > 0) { parts.push('median ' + d.too_slow + ' s too slow'); }
    } else { parts.push('top level'); }
    return head + 'stays at L' + d.level + (parts.length ? ' (' + parts.join('; ') + ')' : '');
  }
  function lastRoundText(mod) {
    var s = state[mod];
    return s.last ? 'Last counted round: ' + roundText(s.last).replace(/^Round: /, '') : 'No counted round yet at this level.';
  }
  function nextRoundText(mod) {
    var s = state[mod], min = MIN_ROUND[mod], lv = s.level;
    var t = 'Next round: complete at least ' + min + ' items. Up: ≥ ' + Math.ceil(PROMOTE_ACC * min - 1e-9) + '/' + min + ' correct and median ≤ ' + target(mod, lv) + ' s.';
    if (lv > 1) { t += ' Down: ' + (s.low ? 'one more round' : C_DEMOTE_ROUNDS + ' rounds in a row') + ' below ' + Math.round(DEMOTE_ACC * 100) + '%.'; }
    return t;
  }

  /* ---- Levels tab: every progression rule of the gym and where you are now (data from progression.js, built from the code) ---- */
  var homeTab = 'train';
  function setTab(t) {
    homeTab = t;
    $('pane-train').hidden = t !== 'train';
    $('pane-levels').hidden = t !== 'levels';
    ['train', 'levels'].forEach(function (k) {
      var b = $('tab-' + k);
      b.classList.toggle('on', k === t);
      b.setAttribute('aria-selected', k === t ? 'true' : 'false');
    });
    if (t === 'levels') { renderLevels(); }
  }
  function renderLevels() {
    var box = $('pane-levels'), P = window.GYM_PROGRESSION;
    clear(box);
    if (!P) { box.appendChild(el('p', 'muted', 'Level data is missing from this build.')); return; }
    var c = P.gym.constants;
    box.appendChild(el('p', 'muted small', P.note));
    MODULES.forEach(function (m) {
      if (m.selfGraded) { return; }
      var info = P.gym.modules[m.key], s = state[m.key];
      var card = el('section', 'module lvlcard');
      card.appendChild(el('strong', null, m.letter + '. ' + info.title));
      card.appendChild(el('p', 'lvlnow', 'Level ' + s.level + ' of 5 · target ' + target(m.key, s.level) + ' s per item'));
      card.appendChild(el('p', 'small', lastRoundText(m.key)));
      card.appendChild(el('p', 'small', nextRoundText(m.key)));
      card.appendChild(el('p', 'small muted', P.gym.rules.up + ' ' + P.gym.rules.down + ' ' + P.gym.rules.count));
      info.levels.forEach(function (lv) {
        var d = el('details', 'lvl' + (lv.level === s.level ? ' now' : ''));
        if (lv.level === s.level) { d.open = true; }
        d.appendChild(el('summary', null, 'L' + lv.level + ' · ' + lv.target_s + ' s' + (lv.level === s.level ? ' · you are here' : '')));
        d.appendChild(el('p', null, lv.note));
        d.appendChild(el('p', 'small', 'Example: ' + lv.example.prompt + '  →  ' + lv.example.answer_text + '  (' + lv.example.unit_note + ')'));
        card.appendChild(d);
      });
      box.appendChild(card);
    });
    box.appendChild(el('p', 'foot', 'Targets and thresholds are program heuristics (' + Math.round(c.PROMOTE_ACC * 100) + '% in one round to go up; below ' +
      Math.round(c.DEMOTE_ACC * 100) + '% in ' + c.DEMOTE_ROUNDS + ' rounds in a row to go down), not official standards.'));
  }

  function renderHome() {
    var box = $('modules');
    clear(box);
    MODULES.forEach(function (m, i) {
      var s = state[m.key];
      var card = el('div', 'module' + (m.key === lastModule ? ' last' : ''));
      card.setAttribute('role', 'listitem');
      var head = el('div', 'module-head');
      head.appendChild(el('kbd', null, String(i + 1)));
      head.appendChild(el('strong', null, m.letter + '. ' + m.title));
      card.appendChild(head);
      card.appendChild(el('p', 'muted small', m.blurb));
      var lv = el('div', 'levelrow');
      var minus = el('button', 'quiet small-btn', '−');
      minus.type = 'button'; minus.setAttribute('aria-label', 'Level down');
      var plus = el('button', 'quiet small-btn', '+');
      plus.type = 'button'; plus.setAttribute('aria-label', 'Level up');
      var lab = el('span', null, 'Level ' + s.level + ' · target ' + target(m.key, s.level) + ' s/item');
      minus.onclick = function () { setLevel(m.key, s.level - 1, true); renderHome(); };
      plus.onclick = function () { setLevel(m.key, s.level + 1, true); renderHome(); };
      lv.appendChild(minus); lv.appendChild(lab); lv.appendChild(plus);
      if (!m.selfGraded) { card.appendChild(lv); }
      if (m.key === 'anchors' && G.anchors && G.anchors.studyCards) {
        var ec = eCounts();
        card.appendChild(el('p', 'muted small', 'Cards: ' + ec.fresh + ' new · ' + ec.learning + ' learning · ' + ec.known + ' known. New cards are shown first (unscored) and quizzed from the next session.'));
      }
      if (!m.selfGraded) { card.appendChild(el('p', 'muted small', lastRoundText(m.key) + (s.queue.length ? ' · ' + s.queue.length + ' item type(s) queued for re-serve' : ''))); }
      var go = el('button', 'primary', demoMode ? 'Start demo' : 'Start');
      go.type = 'button';
      go.onclick = function () { startSprint(m.key); };
      card.appendChild(go);
      box.appendChild(card);
    });
    $('mode-items').classList.toggle('on', prefs.mode === 'items');
    $('mode-time').classList.toggle('on', prefs.mode === 'time');
    $('n-items').disabled = prefs.mode !== 'items';
    $('n-items').value = prefs.n[lastModule] || moduleInfo(lastModule).defaultN;
    var db = $('demo');
    db.textContent = demoMode ? 'on' : 'off';
    db.setAttribute('aria-pressed', demoMode ? 'true' : 'false');
    var pb = $('pressure');
    pb.textContent = prefs.pressure ? 'on' : 'off';
    pb.setAttribute('aria-pressed', prefs.pressure ? 'true' : 'false');
    pb.classList.toggle('on', prefs.pressure);
    var ab = $('autoadv');
    ab.textContent = prefs.auto ? 'on' : 'off';
    ab.setAttribute('aria-pressed', prefs.auto ? 'true' : 'false');
    ab.classList.toggle('on', prefs.auto);
    renderRecent();
    renderConn();
    renderUpload();
    if (window.GymFound) { GymFound.renderCard(); }
  }

  function renderRecent() {
    var ol = $('recent');
    clear(ol);
    var h = load(KEY_HISTORY, []);
    if (!Array.isArray(h) || !h.length) { ol.appendChild(el('li', 'muted', 'No sprints yet.')); return; }
    h.slice(-8).reverse().forEach(function (r) {
      var mi = moduleInfo(r.module), K = G.foundcore;
      ol.appendChild(el('li', null, K.recentLine(r, mi ? mi.letter + '. ' + mi.title : (r.module === 'quickfire' ? 'Quickfire' : r.module))));
    });
  }

  function setLevel(mod, level, manual) {
    level = Math.max(1, Math.min(5, level));
    var s = state[mod];
    if (level === s.level) { return; }
    s.level = level;
    s.low = 0;
    if (manual) { s.queue = []; }
    saveState();
  }

  // ---- sprint ----------------------------------------------------------------------------------
  var run = null;   // the active sprint
  var tick = null;

  // ---- module E: learn before test (study cards first, quizzed from the next session, then spaced) ----
  var KEY_E = 'casegym.trainer.estudy.v1';
  function loadE() { var e = load(KEY_E, {}); return (e && typeof e === 'object') ? e : {}; }
  function eCounts() {
    var es = loadE(), all = [], c = { fresh: 0, learning: 0, known: 0 }, seen = {};
    for (var L = 1; L <= 5; L++) { G.anchors.studyCards(L).forEach(function (x) { if (!seen[x.key]) { seen[x.key] = 1; all.push(x.key); } }); }
    all.forEach(function (k) { var e = es[k]; if (!e) { c.fresh += 1; } else if (e.right >= 2) { c.known += 1; } else { c.learning += 1; } });
    return c;
  }
  function eRecord(item, ok) {
    var k = item.params && (item.params.fact ? 'a:' + item.params.fact : item.params.bench ? 'b:' + item.params.bench : null);
    if (!k) { return; }
    var es = loadE(), e = es[k];
    if (!e) { return; }
    e.right = ok ? (e.right || 0) + 1 : 0;
    es[k] = e; save(KEY_E, es);
  }
  function startAnchors() {
    var es = loadE(), td = today(), rng = C.mulberry32(C.randomSeed());
    var fresh = C.shuffle(rng, G.anchors.studyCards(state.anchors.level).filter(function (x) { return !es[x.key]; })).slice(0, 5);
    function go() {
      var allow = {}, n = 0;
      Object.keys(es).forEach(function (k) { if (es[k].first < td) { allow[k] = true; n += 1; } });
      if (!n) { show('home'); renderHome(); toast('Studied ' + fresh.length + ' new card(s). Your quiz on them starts next session.'); return; }
      G.anchors.setAllow(allow);
      startSprint('anchors', true);
    }
    if (!fresh.length || !window.GymFound || !GymFound.study) { go(); return; }
    GymFound.study(fresh, function () {
      fresh.forEach(function (x) { es[x.key] = { first: td, right: 0 }; });
      save(KEY_E, es);
      go();
    });
  }

  function startSprint(mod, skipStudy) {
    if (!G[mod] || !C) { alert('Generators did not load (../generators/*.js).'); return; }
    if (demoMode) { skipStudy = true; }
    if (mod === 'anchors' && !skipStudy && G.anchors.studyCards) { return startAnchors(); }
    demo = demoMode; demoSnap = demo ? JSON.stringify(state) : null;
    lastModule = prefs.last = mod;
    var n = parseInt($('n-items').value, 10);
    if (!(n >= 3 && n <= 60)) { n = moduleInfo(mod).defaultN; }
    prefs.n[mod] = n;
    savePrefs();
    run = {
      demo: demo, mod: mod, gen: G[mod], rng: C.mulberry32(C.randomSeed()), mode: prefs.mode, n: n, pressure: prefs.pressure,
      started: Date.now(), levelStart: state[mod].level, levelChanges: [], results: [], item: null, phase: null,
      itemStart: 0, setupChoice: null, value: NaN, tag: null, timeUp: false, lastIds: {}, placement: null, placementRun: false
    };
    if (mod === 'exhibit' && !state.exhibit.placed) {   // placement check: samples L1-L4 so mastered levels are skipped; normal promotion after
      state.exhibit.placed = true;
      if (state.exhibit.level === 1 && !state.exhibit.last) { run.placement = { level: 1, done: [] }; run.placementRun = true; }
      saveState();
    }
    show('run');
    $('run-module').textContent = moduleInfo(mod).letter + '. ' + moduleInfo(mod).title;
    nextItem();
    if (tick) { clearInterval(tick); }
    tick = setInterval(onTick, 100);
  }

  function dueReserve(mod) {
    var s = state[mod];
    for (var i = 0; i < s.queue.length; i++) { if (s.queue[i].due <= s.served) { return s.queue[i]; } }
    return null;
  }


  // ---- exhibit rendering (module D): inline SVG or a table, drawn from item.exhibit ------------------
  var SVGNS = 'http://www.w3.org/2000/svg';
  function sv(name, attrs, text) {
    var n = document.createElementNS(SVGNS, name), k;
    for (k in attrs) { if (Object.prototype.hasOwnProperty.call(attrs, k)) { n.setAttribute(k, attrs[k]); } }
    if (text !== undefined) { n.textContent = text; }
    return n;
  }
  function fmtV(v) { return C.num(v, 'en', 2); }
  function renderExhibit(ex) {
    var box = $('exhibit');
    clear(box);
    if (!ex) { box.hidden = true; return; }
    box.hidden = false;
    box.appendChild(el('p', 'ex-title', ex.title));
    box.appendChild(el('p', 'ex-unit muted small', 'Unit: ' + ex.unit));
    if (ex.kind === 'table') {
      var tbl = el('table', 'ex-table'), hr = el('tr'), i, j;
      hr.appendChild(el('th', null, ''));
      if (ex.series.length > 1) { ex.series.forEach(function (s) { hr.appendChild(el('th', null, s.name)); }); }
      else { hr.appendChild(el('th', null, ex.unit)); }
      tbl.appendChild(hr);
      for (i = 0; i < ex.cats.length; i++) {
        var tr = el('tr');
        tr.appendChild(el('th', null, ex.cats[i]));
        for (j = 0; j < ex.series.length; j++) { tr.appendChild(el('td', null, fmtV(ex.series[j].values[i]))); }
        tbl.appendChild(tr);
      }
      box.appendChild(tbl);
    } else {
      box.appendChild(drawChart(ex));
    }
    box.appendChild(el('p', 'ex-src muted small', 'Source: ' + ex.source));
  }
  function drawChart(ex) {
    var W = 320, H = 190, padL = 8, padR = 8, padT = 14, padB = 34, svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'ex-svg', role: 'img', 'aria-label': ex.title }), n = ex.cats.length, i, j;
    var vals = [], hi = 0, lo = 0;
    ex.series.forEach(function (s) { s.values.forEach(function (v) { vals.push(v); }); });
    var plotH = H - padT - padB, plotW = W - padL - padR;
    function yOf(v, max, min) { return padT + plotH * (1 - (v - min) / ((max - min) || 1)); }
    var slot = plotW / n, bw = Math.min(46, slot * 0.62);
    if (ex.kind === 'bar') {
      hi = Math.max.apply(null, vals);
      for (i = 0; i < n; i++) {
        var v = ex.series[0].values[i], y = yOf(v, hi, 0), x = padL + slot * i + (slot - bw) / 2;
        svg.appendChild(sv('rect', { x: x, y: y, width: bw, height: padT + plotH - y, class: 'ex-bar s0' }));
        svg.appendChild(sv('text', { x: x + bw / 2, y: y - 3, class: 'ex-val', 'text-anchor': 'middle' }, fmtV(v)));
        svg.appendChild(sv('text', { x: x + bw / 2, y: H - 18, class: 'ex-cat', 'text-anchor': 'middle' }, ex.cats[i]));
      }
    } else if (ex.kind === 'stacked') {
      var tot = [];
      for (i = 0; i < n; i++) { var t = 0; ex.series.forEach(function (s) { t += s.values[i]; }); tot.push(t); }
      hi = Math.max.apply(null, tot);
      for (i = 0; i < n; i++) {
        var acc = 0, x2 = padL + slot * i + (slot - bw) / 2;
        for (j = 0; j < ex.series.length; j++) {
          var v2 = ex.series[j].values[i], y1 = yOf(acc + v2, hi, 0), y0 = yOf(acc, hi, 0);
          svg.appendChild(sv('rect', { x: x2, y: y1, width: bw, height: y0 - y1, class: 'ex-bar s' + j }));
          if (y0 - y1 > 12) { svg.appendChild(sv('text', { x: x2 + bw / 2, y: (y0 + y1) / 2 + 4, class: 'ex-val in', 'text-anchor': 'middle' }, fmtV(v2))); }
          acc += v2;
        }
        svg.appendChild(sv('text', { x: x2 + bw / 2, y: H - 18, class: 'ex-cat', 'text-anchor': 'middle' }, ex.cats[i]));
      }
      var lx = padL;
      ex.series.forEach(function (s, k) {
        svg.appendChild(sv('rect', { x: lx, y: H - 10, width: 8, height: 8, class: 'ex-bar s' + k }));
        svg.appendChild(sv('text', { x: lx + 11, y: H - 2, class: 'ex-cat' }, s.name));
        lx += 14 + s.name.length * 5.6;
      });
    } else if (ex.kind === 'line') {
      hi = Math.max.apply(null, vals); lo = Math.min.apply(null, vals);
      var span = hi - lo; hi += span * 0.1; lo = Math.max(0, lo - span * 0.1);
      var step = n > 1 ? plotW / (n - 1) : 0;
      ex.series.forEach(function (s, k) {
        var d = '';
        for (i = 0; i < n; i++) { d += (i ? 'L' : 'M') + (padL + 14 + (plotW - 28) / (n - 1) * i).toFixed(1) + ' ' + yOf(s.values[i], hi, lo).toFixed(1) + ' '; }
        svg.appendChild(sv('path', { d: d, class: 'ex-line s' + k, fill: 'none' }));
        for (i = 0; i < n; i++) {
          var px = padL + 14 + (plotW - 28) / (n - 1) * i, py = yOf(s.values[i], hi, lo);
          svg.appendChild(sv('circle', { cx: px, cy: py, r: 3, class: 'ex-dot s' + k }));
          svg.appendChild(sv('text', { x: px, y: py + (k === 0 ? -7 : 14), class: 'ex-val', 'text-anchor': 'middle' }, fmtV(s.values[i])));
        }
      });
      for (i = 0; i < n; i++) { svg.appendChild(sv('text', { x: padL + 14 + (plotW - 28) / (n - 1) * i, y: H - 18, class: 'ex-cat', 'text-anchor': 'middle' }, ex.cats[i])); }
      var lx2 = padL;
      ex.series.forEach(function (s, k) {
        svg.appendChild(sv('rect', { x: lx2, y: H - 10, width: 8, height: 8, class: 'ex-bar s' + k }));
        svg.appendChild(sv('text', { x: lx2 + 11, y: H - 2, class: 'ex-cat' }, s.name));
        lx2 += 14 + s.name.length * 5.6;
      });
    } else {   // waterfall: first and last are totals, the rest are signed steps
      var vs = ex.series[0].values, run2 = 0, levels = [], mx = 0;
      for (i = 0; i < n; i++) {
        if (i === 0 || i === n - 1) { levels.push([0, vs[i]]); run2 = vs[i]; }
        else { var a = run2, b = run2 + vs[i]; levels.push([Math.min(a, b), Math.max(a, b)]); run2 = b; }
        mx = Math.max(mx, levels[i][1]);
      }
      for (i = 0; i < n; i++) {
        var xw = padL + slot * i + (slot - Math.min(bw, 36)) / 2, ww = Math.min(bw, 36), yt = yOf(levels[i][1], mx, 0), yb = yOf(levels[i][0], mx, 0);
        var cls = (i === 0 || i === n - 1) ? 's0' : (vs[i] >= 0 ? 'pos' : 'neg');
        svg.appendChild(sv('rect', { x: xw, y: yt, width: ww, height: Math.max(1, yb - yt), class: 'ex-bar ' + cls }));
        svg.appendChild(sv('text', { x: xw + ww / 2, y: yt - 3, class: 'ex-val', 'text-anchor': 'middle' }, ((i > 0 && i < n - 1 && vs[i] > 0) ? '+' : '') + fmtV(vs[i])));
        var words = ex.cats[i].split(' '), line1 = words.slice(0, Math.ceil(words.length / 2)).join(' '), line2 = words.slice(Math.ceil(words.length / 2)).join(' ');
        svg.appendChild(sv('text', { x: xw + ww / 2, y: H - 22, class: 'ex-cat sm', 'text-anchor': 'middle' }, line1));
        if (line2) { svg.appendChild(sv('text', { x: xw + ww / 2, y: H - 12, class: 'ex-cat sm', 'text-anchor': 'middle' }, line2)); }
      }
    }
    return svg;
  }

  function nextItem() {
    var s = state[run.mod], q = dueReserve(run.mod), item;
    try {
      item = run.gen.generate(s.level, run.rng, q ? { kind: q.kind } : null);
    } catch (e) {
      item = run.gen.generate(s.level, run.rng);
      q = null;
    }
    run.item = item;
    run.reserve = q;
    run.setupChoice = null;
    run.rawOverride = null;
    run.value = NaN;
    run.tag = null;
    run.overtime = false;
    run.split = null;
    run.splitGrade = null;
    s.served += 1;
    saveState();
    $('run-level').textContent = 'Level ' + s.level;
    $('item-kind').textContent = prettyKind(item.kind) + (q ? ' · re-serve (you missed this type earlier)' : '');
    $('item-lang').hidden = item.lang !== 'nl';
    $('prompt').textContent = item.prompt;
    $('prompt').setAttribute('lang', item.lang);
    $('prompt').classList.toggle('long', item.prompt.length > 150);
    renderExhibit(item.exhibit || null);
    $('view-run').classList.toggle('has-exhibit', !!item.exhibit);
    if (run.autoTimer) { clearTimeout(run.autoTimer); run.autoTimer = null; }
    run.paused = 0;
    $('pause').hidden = true;
    $('feedback').hidden = true;
    $('feedback').classList.remove('quick');
    $('tagger').hidden = true;
    $('view-run').classList.remove('phase-feedback');
    configureKeypad(item);
    var t = target(run.mod, s.level);
    $('target').textContent = 'Target ' + t + ' s per item at L' + s.level + ' (program heuristic)' + (run.pressure ? ' · pressure mode: miss at ' + 2 * t + ' s' : '');
    var form = $('answer-form'), input = $('answer');
    input.value = '';
    input.disabled = false;
    input.placeholder = isTouch() ? (item.lang === 'nl' ? 'Gebruik het toetsenbord' : 'Use the keypad') : (item.lang === 'nl' ? 'antwoord (komma = decimaal)' : 'answer');
    $('unit-hint').textContent = [item.unit_note, item.unit_hint, item.lang === 'nl' ? 'decimal comma: 3,5 miljard' : '']
      .filter(function (x) { return x; }).join(' · ');
    var suffix = $('unit-suffix'), label = item.unit_mode === 'given' ? item.unit_label : '';
    suffix.hidden = !label;
    suffix.textContent = label;
    $('submit').disabled = false;
    $('cardbox').hidden = true;
    if (item.self_graded) {
      run.phase = 'card';
      $('setup').hidden = true; $('step2').hidden = true; form.hidden = true;
      $('card-back').hidden = true; $('card-grade').hidden = true; $('btn-reveal').hidden = false;
      $('card-back').textContent = item.answer_text;
      $('cardbox').hidden = false;
    } else if (item.setup_options) {
      run.phase = 'setup';
      var ol = $('setup-options');
      clear(ol);
      item.setup_options.forEach(function (o, i) {
        var li = el('li', 'option');
        var b = el('button', 'option-btn');
        b.type = 'button';
        b.appendChild(el('kbd', null, String(i + 1)));
        b.appendChild(document.createTextNode(' ' + o.text));
        b.onclick = function () { chooseSetup(i); };
        li.appendChild(b);
        ol.appendChild(li);
      });
      $('setup').hidden = false;
      $('step2').hidden = false;
      form.hidden = true;
    } else {
      run.phase = 'answer';
      $('setup').hidden = true;
      $('step2').hidden = true;
      form.hidden = false;
      if (item.split) { buildSplit(item); } else { input.focus(); }
    }
    if (!item.split) { $('split-panel').hidden = true; $('answer').parentNode.parentNode.hidden = false; $('submit').textContent = 'Enter'; }
    run.itemStart = Date.now();
    renderProgress();
    onTick();
    if (item.self_graded) { $('btn-reveal').focus(); }
  }

  function chooseSetup(i) {
    if (!run || run.phase !== 'setup') { return; }
    var opts = run.item.setup_options;
    run.setupChoice = opts[i];
    var buttons = $('setup-options').querySelectorAll('.option-btn');
    for (var k = 0; k < buttons.length; k++) {
      buttons[k].disabled = true;
      if (opts[k].correct) { buttons[k].classList.add('right'); }
      else if (k === i) { buttons[k].classList.add('wrong'); }
    }
    run.phase = 'answer';
    if (run.item.choice_only) {   // choose-only item: the tap is the whole answer
      run.rawOverride = opts[i].text;
      $('answer').value = String(run.item.answer);
      submitAnswer();
      return;
    }
    $('answer-form').hidden = false;
    if (isTouch()) { $('setup').hidden = true; } else { $('answer').focus(); }
  }

  function submitAnswer(forcedMiss, splitRes) {
    if (run && run.paused) { return; }
    if (!run || run.phase !== 'answer') {
      if (forcedMiss && run && run.phase === 'setup') { run.setupChoice = null; } else { return; }
    }
    if (run.item.split && !forcedMiss && !splitRes) { splitNext(); return; }
    var raw = splitRes ? splitRes.raw : (run.item.choice_only && run.rawOverride ? run.rawOverride : $('answer').value);
    var value = forcedMiss ? NaN : (splitRes ? splitRes.v.z : (run.item.choice_only ? run.item.answer : parseAnswer(raw, run.item)));
    if (splitRes) { run.splitGrade = splitRes.g; }
    if (!forcedMiss && !isFinite(value)) {
      $('unit-hint').textContent = 'Could not read that as a number. Examples: 450m, 1.2bn, 12.5%, 3,5 miljard.';
      return;
    }
    var secs = (Date.now() - run.itemStart) / 1000;
    var setupOk = run.item.setup_options ? !!(run.setupChoice && run.setupChoice.correct) : null;
    var numOk = splitRes ? splitRes.g.ok : isCorrect(value, run.item);
    var ok = numOk && setupOk !== false && !forcedMiss;
    var level = state[run.mod].level;
    var quick = !!(prefs.auto && ok && secs <= target(run.mod, level));
    run.value = value;
    run.phase = 'feedback';
    $('answer').disabled = true;
    $('submit').disabled = true;
    $('answer').blur();
    var res = { id: run.item.id, kind: run.item.kind, level: state[run.mod].level, lang: run.item.lang, ok: ok, seconds: Math.round(secs * 10) / 10,
      answer: run.item.answer, given: isFinite(value) ? value : null, tag: null, reserve: !!run.reserve, auto: quick, unit_mode: run.item.unit_mode };
    if (setupOk !== null) { res.setup_ok = setupOk; if (run.setupChoice) { res.setup_chosen = run.setupChoice.text; } }
    if (forcedMiss) { res.timeout = true; }
    if (splitRes) { res.split = splitLog(splitRes); }
    res.tags = []; res.head_correct = false;
    run.results.push(res);
    run.current = res;
    showFeedback(res, raw, forcedMiss, quick);
    if (run.mod === 'anchors') { eRecord(run.item, res.ok); }
    if (!placementStep(res)) { updateAdaptive(res); }
    renderProgress();
    $('btn-next').textContent = (run.mode === 'items' && run.results.length >= run.n) ? 'Finish' : 'Next';
    if (quick) {
      var cur = res;
      run.autoTimer = setTimeout(function () { if (run && run.current === cur && run.phase === 'feedback') { advance(); } }, AUTO_MS);
    } else { $('btn-next').focus(); }
  }

  function showFeedback(res, raw, forcedMiss, quick) {
    var item = run.item, ch = run.setupChoice, setupWrong = res.setup_ok === false;
    $('feedback').hidden = false;
    $('feedback').classList.toggle('quick', !!quick);
    $('view-run').classList.add('phase-feedback');
    var fbb = document.querySelector('#feedback .fbbody'); if (fbb) { fbb.scrollTop = 0; }   // a new feedback always starts at the verdict
    var v = $('verdict'), tgt = target(run.mod, res.level), ex = null;
    if (quick) { v.textContent = '✓ ' + fmtSecs(res.seconds); v.className = 'verdict good'; }
    else if (res.ok) { v.textContent = 'Correct · ' + fmtSecs(res.seconds); v.className = 'verdict good'; }
    else if (forcedMiss) { v.textContent = 'Out of time (2× target) · counted as a miss'; v.className = 'verdict bad'; }
    else if (run.splitGrade) {
      v.textContent = 'Split chain broken · ' + run.splitGrade.msg + ' · ' + fmtSecs(res.seconds) + ' · counted as a miss';
      v.className = 'verdict bad';
    } else {
      ex = C.explainMiss(run.value, item, raw);
      var lead;
      if (item.choice_only) { lead = 'Not the key insight'; }
      else if (setupWrong && isCorrect(run.value, item)) { lead = 'Right number, wrong setup'; }
      else if (setupWrong) { lead = 'Wrong setup'; }
      else if (item.setup_options) { lead = 'Setup right, number off'; }
      else { lead = 'Not quite'; }
      v.textContent = lead + (item.choice_only || (setupWrong && isCorrect(run.value, item)) ? '' : ' · ' + ex.text) + ' · ' + fmtSecs(res.seconds) + ' · counted as a miss';
      v.className = 'verdict bad';
    }
    if (res.ok && run.splitGrade && !run.splitGrade.easy) { v.textContent += " · Works, but there's an easier split"; }
    if (res.ok && item.sign_free) { v.textContent += ' · a fall of ' + Math.abs(item.answer) + '%'; }
    if (res.ok && res.seconds > tgt) { v.textContent += ' (over the ' + tgt + ' s target)'; }
    var cmp = $('compare');
    clear(cmp);
    if (!forcedMiss) { cmp.appendChild(el('div', res.ok ? null : 'cmp-you-bad', 'You: ' + raw.trim())); }
    cmp.appendChild(el('div', 'cmp-right', 'Answer: ' + item.answer_text));
    if (run.splitGrade && item.split && (!res.ok || !run.splitGrade.easy)) {
      C.splitEasyText(item.split).forEach(function (t) { cmp.appendChild(el('div', 'cmp-right', 'Easy split: ' + t)); });
    }
    if (setupWrong && item.setup_options) {
      var right = null;
      item.setup_options.forEach(function (o) { if (o.correct) { right = o; } });
      if (ch) { cmp.appendChild(el('div', 'cmp-you-bad', 'You chose: ' + ch.text)); }
      if (right) { cmp.appendChild(el('div', 'cmp-right', 'Right setup: ' + right.text)); }
      if (ch && ch.why) { cmp.appendChild(el('div', 'cmp-why', 'Why yours is wrong: ' + ch.why)); }
    }
    var sol = $('solution');
    clear(sol);
    (item.solution || []).forEach(function (line) { sol.appendChild(el('li', null, line)); });
    $('sowhat').textContent = item.sowhat ? 'So what: ' + item.sowhat : '';
    $('sowhat').hidden = !item.sowhat;
    if (!res.ok) {
      var suggested = suggestTag(run.value, item, ch);
      if (forcedMiss) { suggested = run.item.setup_options && !ch ? 'setup' : 'arithmetic slip'; }
      res.auto_guess = suggested;
      var tags = [suggested];
      if (!forcedMiss && res.seconds > tgt && tags.indexOf('time pressure') < 0) { tags.push('time pressure'); }
      if (forcedMiss) { tags = ['time pressure']; res.auto_guess = 'time pressure'; }
      renderTags(tags);
      setHeadRight(false);
      $('tagger').hidden = false;
    } else { $('tagger').hidden = true; }
  }

  function setHeadRight(on) {
    if (run && run.current) { run.current.head_correct = !!on; }
    var b = $('head-right');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.textContent = 'The answer in my head was right: ' + (on ? 'yes' : 'no');
  }
  $('head-right').onclick = function () { setHeadRight(!(run && run.current && run.current.head_correct)); };

  /* Tags are a set: tap to switch one on or off. tag = the first one (the main cause). */
  function renderTags(selected) {
    var set = Array.isArray(selected) ? selected.slice() : [selected];
    if (run.current) { run.current.tags = set; run.current.tag = set[0] || null; }
    run.tag = set[0] || null;
    var box = $('tags');
    clear(box);
    TAGS.forEach(function (t) {
      var on = set.indexOf(t.tag) >= 0;
      var b = el('button', 'tag' + (on ? ' on' : ''));
      b.type = 'button';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.appendChild(el('kbd', null, t.key.toUpperCase()));
      b.appendChild(document.createTextNode(' ' + t.label));
      b.onclick = function () { toggleTag(t.tag); };
      box.appendChild(b);
    });
  }
  function toggleTag(tag) {
    var cur = (run.current && run.current.tags) ? run.current.tags.slice() : [];
    var i = cur.indexOf(tag);
    if (i >= 0) { cur.splice(i, 1); } else { cur.push(tag); }
    renderTags(cur);
  }

  /* Spaced re-serve of missed kinds. Level changes are NOT decided here: only at the end of a round (endRound). */
  /* Placement (module D, first sprint): two right in a row at L1, L2, L3, L4 in turn; the first miss stops it. Passing L4 places at L4 (L5 is beyond interview level). */
  function placementStep(res) {
    var pl = run && run.placement;
    if (!pl) { return false; }
    var s = state[run.mod], from = pl.level, placed = null;
    pl.done.push(!!res.ok);
    if (!res.ok) { placed = from; }
    else if (pl.done.length >= 2) { if (from >= 4) { placed = 4; } else { pl.level = from + 1; pl.done = []; } }
    if (pl.level !== s.level && placed === null) { s.level = pl.level; s.low = 0; s.last = null; s.queue = []; saveState(); }
    if (placed !== null) {
      run.placement = null;
      var was = run.levelStart;
      s.level = placed; s.low = 0; s.last = null; s.queue = []; saveState();
      run.levelChanges.push({ from: was, to: placed, after: run.results.length, accuracy: 0, median_seconds: 0, placement: true });
      toast('Placement done: you start at level ' + placed + ' (normal promotion from here).');
    }
    return true;
  }
  function updateAdaptive(res) {
    if (moduleInfo(run.mod).selfGraded) { return; }
    var s = state[run.mod];
    // spaced re-serve: missed kind comes back after 3 items, then 8; two clean re-serves retire it
    var q = run.reserve;
    if (q) {
      var idx = s.queue.indexOf(q);
      if (res.ok) {
        q.step += 1;
        if (q.step >= 2 && idx >= 0) { s.queue.splice(idx, 1); } else { q.due = s.served + 8; }
      } else { q.step = 0; q.due = s.served + 3; }
    } else if (!res.ok) {
      var existing = null;
      s.queue.forEach(function (x) { if (x.kind === res.kind) { existing = x; } });
      if (existing) { existing.step = 0; existing.due = s.served + 3; }
      else { s.queue.push({ kind: res.kind, step: 0, due: s.served + 3 }); }
      if (s.queue.length > 30) { s.queue = s.queue.slice(s.queue.length - 30); }
    }
    saveState();
  }

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    setTimeout(function () { t.hidden = true; }, 6000);
  }

  function renderProgress() {
    if (!run) { return; }
    var done = run.results.length;
    var itemNo = Math.min(done + (run.phase === 'feedback' ? 0 : 1), run.n);
    $('btn-end').textContent = isTouch() ? 'Leave' : 'End';
    if (isTouch()) { $('run-progress').textContent = (run.mode === 'items' ? itemNo + '/' + run.n : String(done)) + (run.demo ? ' · demo' : ''); return; }
    $('run-progress').textContent = run.mode === 'items' ? 'Item ' + Math.min(done + (run.phase === 'feedback' ? 0 : 1), run.n) + ' / ' + run.n
      : done + ' done';
  }

  function onTick() {
    if (!run) { return; }
    var now = Date.now(), level = run.item ? run.item.level : state[run.mod].level, tgt = target(run.mod, level);
    if (run.mode === 'time') {
      var left = SPRINT_SECONDS - (now - run.started) / 1000;
      $('run-clock').textContent = left > 0 ? fmtClock(left) + ' left' : 'time up: finish this item';
      if (left <= 0) { run.timeUp = true; }
    } else { $('run-clock').textContent = fmtClock((now - run.started) / 1000); }
    if (run.paused) { return; }
    var frac = run.mode === 'items' ? run.results.length / run.n : Math.min(1, (now - run.started) / 1000 / SPRINT_SECONDS);
    $('pbar-fill').style.width = Math.round(frac * 100) + '%';
    if (run.phase === 'feedback') { return; }
    var secs = (now - run.itemStart) / 1000, t = $('timer');
    var left = Math.max(0, Math.min(1, 1 - secs / tgt)), fg = $('ring-fg');
    fg.style.strokeDashoffset = String(100.53 * (1 - left));
    fg.setAttribute('class', 'ring-fg' + (secs > tgt ? ' over' : (left < 0.25 ? ' near' : '')));
    $('ring').setAttribute('aria-label', fmtSecs(secs));
    if (run.pressure) {
      var rem = tgt - secs;
      t.textContent = rem >= 0 ? fmtSecs(rem) : '+' + fmtSecs(-rem);
      t.className = 'timer pressure' + (rem < 0 ? ' over' : (rem < tgt * 0.25 ? ' near' : ''));
      if (secs >= 2 * tgt && run.phase !== 'card') { submitAnswer(true); }
    } else {
      t.textContent = fmtSecs(secs);
      t.className = 'timer' + (secs > tgt ? ' over' : '');
    }
  }

  function revealCard() {
    if (!run || run.phase !== 'card' || run.paused) { return; }
    run.cardSecs = (Date.now() - run.itemStart) / 1000;
    $('card-back').hidden = false; $('card-grade').hidden = false; $('btn-reveal').hidden = true;
    var src = run.item.solution && run.item.solution[0];
    $('card-src').textContent = src || '';
    $('btn-got').focus();
  }
  function gradeCard(ok) {
    if (!run || run.phase !== 'card' || $('card-grade').hidden) { return; }
    var item = run.item, secs = Math.round((run.cardSecs || (Date.now() - run.itemStart) / 1000) * 10) / 10;
    run.phase = 'feedback';
    var res = { id: item.id, kind: item.kind, level: 1, lang: item.lang, ok: !!ok, seconds: secs, answer: item.answer, given: null, tag: ok ? null : 'anchor', tags: ok ? [] : ['anchor'],
      reserve: false, auto: false, unit_mode: item.unit_mode, self_graded: true, head_correct: false };
    run.results.push(res); run.current = res;
    $('cardbox').hidden = true;
    renderProgress();
    advance();
  }
  $('btn-reveal').onclick = revealCard;
  $('btn-got').onclick = function () { gradeCard(true); };
  $('btn-missed').onclick = function () { gradeCard(false); };

  function advance() {
    if (!run) { return; }
    if (run.autoTimer) { clearTimeout(run.autoTimer); run.autoTimer = null; }
    var finished = (run.mode === 'items' && run.results.length >= run.n) || (run.mode === 'time' && run.timeUp);
    if (finished) { endSprint(); } else { nextItem(); }
  }

  function endSprint() {
    if (!run) { return; }
    if (tick) { clearInterval(tick); tick = null; }
    var r = run;
    r.demo = demo;
    if (r.autoTimer) { clearTimeout(r.autoTimer); }
    $('pause').hidden = true;
    run = null;
    if (!r.results.length) { endDemo(); show('home'); renderHome(); return; }
    var items = r.results.length, correct = r.results.filter(function (x) { return x.ok; }).length;
    var secs = r.results.reduce(function (a, x) { return a + x.seconds; }, 0);
    var tags = {};
    r.results.forEach(function (x) { if (!x.ok) { (x.tags && x.tags.length ? x.tags : (x.tag ? [x.tag] : [])).forEach(function (t) { tags[t] = (tags[t] || 0) + 1; }); } });
    var completed = (r.mode === 'items' && r.results.length >= r.n) || (r.mode === 'time' && !!r.timeUp);
    var round = null;
    if (!moduleInfo(r.mod).selfGraded) {
      var st = state[r.mod];
      round = L.decideRound(r.mod, r.levelStart, r.results.map(function (x) { return { ok: x.ok, s: x.seconds }; }), completed && !r.placementRun, st.low);
      round.completed = completed; if (r.placementRun) { round.placement = true; }
      if (round.counted) {
        st.last = round; st.low = round.low;
        if (round.to !== round.level) {
          st.level = round.to; st.low = 0; st.queue = [];
          r.levelChanges.push({ from: round.level, to: round.to, after: r.results.length, accuracy: round.accuracy, median_seconds: round.median });
        }
      }
      saveState();
    }
    var headRight = r.results.filter(function (x) { return !x.ok && x.head_correct; }).length;
    var stamp = new Date();
    var rec = {
      id: 'gym-' + r.mod + '-' + stamp.getTime().toString(36) + '-' + C.uid(C.mulberry32(C.randomSeed())).slice(0, 4),
      date: today(), module: r.mod, items: items, correct: correct, seconds: Math.round(secs * 10) / 10,
      accuracy: Math.round(correct / items * 1000) / 1000,
      median_seconds: Math.round(median(r.results.map(function (x) { return x.seconds; })) * 10) / 10,
      level_start: r.levelStart, level_end: state[r.mod].level, level_changes: r.levelChanges, tags: tags, head_correct: headRight,
      completed: completed, round: round,
      self_graded: !!moduleInfo(r.mod).selfGraded, pressure: r.pressure, sprint: r.mode === 'time' ? '10min' : r.n + ' items', source: viaServer() ? 'trainer' : 'trainer-file',
      results: r.results.map(function (x) {
        var o = { id: x.id, kind: x.kind, level: x.level, ok: x.ok, s: x.seconds };
        if (x.tags && x.tags.length) { o.tags = x.tags; o.tag = x.tags[0]; } else if (x.tag) { o.tag = x.tag; }
        if (x.head_correct) { o.head_correct = true; }
        if (x.setup_chosen) { o.setup_chosen = x.setup_chosen; }
        if (x.auto_guess) { o.auto_guess = x.auto_guess; }
        if (x.split) { o.split = x.split; }
        o.item_kind = x.kind;
        if (x.setup_ok === false) { o.setup_ok = false; }
        if (x.timeout) { o.timeout = true; }
        if (x.reserve) { o.reserve = true; }
        if (x.unit_mode) { o.unit_mode = x.unit_mode; }
        o.auto = !!x.auto;
        if (x.self_graded) { o.self_graded = true; }
        return o;
      })
    };
    renderSummary(rec, r);
    show('summary');
    if (r.demo) { endDemo(); $('sum-saved').textContent = 'Demo: nothing was saved. It is not in the sync code and counts for no level.'; return; }
    $('sum-saved').textContent = 'Saving…';
    persistSummary(rec, function (msg) { $('sum-saved').textContent = msg; renderConn(); });
  }

  function endDemo() {
    if (!demo) { return; }
    try { state = JSON.parse(demoSnap) || {}; } catch (e) { /* keep */ }
    demo = false; demoSnap = null;
  }

  function stat(label, value) {
    var d = el('div', 'stat');
    d.appendChild(el('div', 'stat-value', value));
    d.appendChild(el('div', 'stat-label', label));
    return d;
  }

  function renderSummary(rec, r) {
    var st = $('sum-stats');
    clear(st);
    var tgt = target(r.mod, rec.level_end);
    st.appendChild(stat('accuracy', Math.round(rec.accuracy * 100) + '% (' + rec.correct + '/' + rec.items + ')'));
    st.appendChild(stat('median time', fmtSecs(rec.median_seconds)));
    st.appendChild(stat('target at L' + rec.level_end, tgt + ' s'));
    st.appendChild(stat('level', rec.level_start === rec.level_end ? 'L' + rec.level_start : 'L' + rec.level_start + ' → L' + rec.level_end));
    var tg = $('sum-tags');
    clear(tg);
    var keys = Object.keys(rec.tags).sort(function (a, b) { return rec.tags[b] - rec.tags[a]; });
    tg.appendChild(el('h3', null, 'Error tags'));
    if (!keys.length) { tg.appendChild(el('p', 'muted', rec.correct === rec.items ? 'No misses.' : 'Misses were not tagged.')); }
    else {
      var ul = el('ul', 'taglist');
      keys.forEach(function (k) { ul.appendChild(el('li', null, k + ': ' + rec.tags[k])); });
      tg.appendChild(ul);
      tg.appendChild(el('p', 'hint', 'Most frequent: "' + keys[0] + '". Those item types come back in the next sprints until you get them right twice.'));
    }
    var misses = rec.items - rec.correct;
    if (misses > 0 && rec.head_correct > 0) {
      tg.appendChild(el('p', null, rec.head_correct + ' of ' + misses + ' miss' + (misses === 1 ? ' was an entry error' : 'es were entry errors') + ' with the right answer in your head. They still count as misses for accuracy and promotion.'));
    }
    var lv = $('sum-levels');
    clear(lv);
    if (moduleInfo(r.mod).selfGraded) { lv.appendChild(el('p', 'muted', 'Self-graded: this sprint is not counted toward levels or gates.')); }
    else { lv.appendChild(el('h3', null, 'Level changes'));
    if (rec.round) { lv.appendChild(el('p', rec.round.counted ? 'sumround' : 'muted', roundText(rec.round))); }
    rec.level_changes.forEach(function (c) { if (c.placement) { lv.appendChild(el('p', null, 'Placement: L' + c.from + ' → L' + c.to + ' (normal rounds from here).')); } });
    } 
    var ol = $('sum-items');
    clear(ol);
    r.results.forEach(function (x) {
      ol.appendChild(el('li', x.ok ? 'good' : 'bad', (x.ok ? '✓ ' : '✗ ') + prettyKind(x.kind) + ' · L' + x.level + ' · ' + fmtSecs(x.seconds) +
        (x.tag ? ' · ' + x.tag : '') + (x.timeout ? ' · out of time' : '')));
    });
  }

  // ---- export / import -------------------------------------------------------------------------
  function exportJson() {
    var h = load(KEY_HISTORY, []);
    var data = { app: 'case-gym-trainer', format: 1, kind: 'gym-summary', exported: new Date().toISOString(), records: Array.isArray(h) ? h : [] };
    var blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'case-gym-trainer-' + today() + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function exportCode() {
    var h = load(KEY_HISTORY, []), done = load(KEY_EXPORTED, []);
    if (!Array.isArray(h)) { h = []; }
    if (!Array.isArray(done)) { done = []; }
    var fresh = h.filter(function (r) { return done.indexOf(r.id) < 0; });
    var box = $('code-box'), st = $('code-status');
    if (!fresh.length) { box.hidden = true; st.textContent = 'Nothing new since the last export.'; return; }
    if (!window.GymSync) { st.textContent = 'sync code module missing; use Export JSON.'; return; }
    GymSync.encode(fresh).then(function (code) {
      box.value = code; box.hidden = false; $('btn-copy').hidden = false;
      save(KEY_EXPORTED, done.concat(fresh.map(function (r) { return r.id; })).slice(-2000));
      st.textContent = fresh.length + ' sprint(s) in this code. Copy it, then at home run: ./gym import <code>  (importing twice is safe).';
    }).catch(function (e) { st.textContent = String(e.message || e); });
  }
  function copyCode() {
    var box = $('code-box');
    box.select();
    try { document.execCommand('copy'); } catch (e) { /* the text is selected; the user can copy by hand */ }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(box.value).catch(function () {}); }
    $('code-status').textContent = 'Copied. Paste it at home: ./gym import <code>';
  }
  function validRecord(r) {
    return r && typeof r === 'object' && typeof r.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && typeof r.module === 'string' &&
      Number.isInteger(r.items) && Number.isInteger(r.correct) && r.correct <= r.items && typeof r.seconds === 'number' && isFinite(r.seconds);
  }
  function importJson(file) {
    var reader = new FileReader();
    reader.onload = function () {
      var data;
      try { data = JSON.parse(reader.result); } catch (e) { $('data-status').textContent = 'Import failed: not valid JSON.'; return; }
      var recs = Array.isArray(data) ? data : (data && data.records);
      if (!Array.isArray(recs)) { $('data-status').textContent = 'Import failed: no "records" list in that file.'; return; }
      var good = recs.filter(validRecord);
      var known = {};
      (load(KEY_HISTORY, []) || []).forEach(function (x) { known[x.id] = true; });
      var fresh = good.filter(function (x) { return !known[x.id]; });
      good.forEach(addHistory);
      good.forEach(addPending);
      var msg = 'Imported ' + good.length + ' record(s) (' + fresh.length + ' new to this browser)' + (recs.length - good.length ? ', skipped ' + (recs.length - good.length) + ' invalid' : '') + '.';
      if (server.up) {
        flushPending(function (sent, failed) {
          renderHome();
          $('data-status').textContent = msg + ' Sent to the server: ' + sent + (failed ? ', failed: ' + failed : '') + ' (the server skips ids it already has).';
        });
      } else { renderHome(); $('data-status').textContent = msg; }
    };
    reader.readAsText(file);
  }


  // ---- Split it: fill-in fields ---------------------------------------------------------------------
  function splitOrder(sp) { return (sp.shift ? ['s'] : []).concat(['a', 'b', 'x', 'y', 'z']); }
  function buildSplit(item) {
    var sp = item.split, lang = item.lang, u = sp.unit_text || '', n = function (x) { return C.num(x, lang, 4); };
    run.split = { vals: {}, op: '+', active: splitOrder(sp)[0], btn: {}, opBtn: [], opTxt: [] };
    var panel = $('split-panel');
    clear(panel);
    panel.hidden = false;
    $('answer').parentNode.parentNode.hidden = true;   // the single-number field is not used here
    function field(f) {
      var b = el('button', 'sf', '·'); b.type = 'button'; b.setAttribute('data-f', f);
      b.onclick = function () { if (run && run.split && run.phase === 'answer') { run.split.active = f; renderSplit(); } };
      run.split.btn[f] = b;
      return b;
    }
    function pair(f) { var w = el('span', 'split-pair'); w.appendChild(field(f)); if (u) { w.appendChild(el('span', 'su', u)); } return w; }
    function t(x) { return el('span', null, x); }
    function opBtn(tappable) {
      var b = el('button', tappable ? 'sop' : 'sop static', '+'); b.type = 'button';
      if (tappable) { b.setAttribute('aria-label', 'Plus or minus: tap to switch'); b.onclick = function () { if (run && run.split && run.phase === 'answer') { run.split.op = run.split.op === '+' ? '-' : '+'; renderSplit(); } }; run.split.opBtn.push(b); }
      else { b.disabled = true; run.split.opTxt.push(b); }
      return b;
    }
    var r;
    if (sp.shift) { r = el('div', 'split-row'); r.appendChild(t(n(sp.dividend) + u + ' ÷ ' + n(sp.divisor) + ' =')); r.appendChild(pair('s')); r.appendChild(t('÷ ' + n(sp.d))); panel.appendChild(r); }
    r = el('div', 'split-row'); r.appendChild(t(n(sp.D) + u + ' =')); r.appendChild(pair('a')); r.appendChild(opBtn(true)); r.appendChild(pair('b')); panel.appendChild(r);
    r = el('div', 'split-row');
    var p1 = el('span', 'split-pair'); p1.appendChild(t('a ÷ ' + n(sp.d) + ' =')); p1.appendChild(pair('x'));
    var p2 = el('span', 'split-pair'); p2.appendChild(t('b ÷ ' + n(sp.d) + ' =')); p2.appendChild(pair('y'));
    r.appendChild(p1); r.appendChild(p2); panel.appendChild(r);
    r = el('div', 'split-row'); r.appendChild(t('x')); r.appendChild(opBtn(false)); r.appendChild(t('y =')); r.appendChild(pair('z')); panel.appendChild(r);
    renderSplit();
  }
  function renderSplit() {
    var S = run && run.split; if (!S) { return; }
    var order = splitOrder(run.item.split);
    order.forEach(function (f) {
      var b = S.btn[f], val = S.vals[f] || '';
      b.textContent = val === '' ? '·' : val;
      b.classList.toggle('on', S.active === f);
    });
    var sym = S.op === '-' ? '−' : '+';
    S.opBtn.concat(S.opTxt).forEach(function (b) { b.textContent = sym; });
    var last = S.active === order[order.length - 1];
    $('key-enter').textContent = last ? 'Submit' : 'Next field';
    $('submit').textContent = last ? 'Enter' : 'Next field';
  }
  function splitKey(k) {
    var S = run.split, f = S.active, v = S.vals[f] || '';
    if (k === 'back') { S.vals[f] = v.slice(0, -1); }
    else if (k === 'sep') { var sep = run.item.lang === 'nl' ? ',' : '.'; if (v.indexOf(sep) < 0 && v.length < 8) { S.vals[f] = v + (v === '' ? '0' : '') + sep; } }
    else if (/^\d$/.test(k)) { if (v.length < 8) { S.vals[f] = v + k; } }
    else if (k === 'neg') { S.op = S.op === '-' ? '+' : '-'; }   // the minus key flips +/−, as the tap on the sign does
    else { return; }
    renderSplit();
  }
  function splitValues() {
    var S = run.split, lang = run.item.lang, v = { op: S.op };
    splitOrder(run.item.split).forEach(function (f) { var x = S.vals[f]; v[f] = x ? parseDigits(x, lang) : null; });
    return v;
  }
  function splitNext() {
    var S = run.split, order = splitOrder(run.item.split), i = order.indexOf(S.active);
    if (i < order.length - 1) { S.active = order[i + 1]; renderSplit(); return; }
    var v = splitValues(), g = C.gradeSplit(run.item.split, v);
    if (g.msg === 'Fill every field.' && g.wrong) { S.active = g.wrong; renderSplit(); $('unit-hint').textContent = 'Fill every field first.'; return; }
    var sg = v.op === '-' ? '−' : '+';
    var raw = [v.s !== undefined && v.s !== null ? 's ' + S.vals.s : '', S.vals.a + ' ' + sg + ' ' + S.vals.b, '→ ' + S.vals.x + ' ' + sg + ' ' + S.vals.y + ' = ' + S.vals.z].filter(function (x) { return x; }).join(' ');
    S.graded = g;
    splitOrder(run.item.split).forEach(function (f) { S.btn[f].disabled = true; S.btn[f].classList.remove('on'); });
    if (g.wrong && !g.ok) { S.btn[g.wrong].classList.add('bad'); }
    S.opBtn.forEach(function (b) { b.disabled = true; });
    submitAnswer(false, { v: v, g: g, raw: raw });
  }
  function splitLog(r) {
    var v = r.v, o = { a: v.a, op: v.op, b: v.b, x: v.x, y: v.y, z: v.z, easy: !!r.g.easy };
    if (v.s !== undefined && v.s !== null) { o.s = v.s; }
    if (r.g.wrong) { o.wrong = r.g.wrong; }
    return o;
  }

  // ---- on-screen keypad (touch devices) ---------------------------------------------------------
  function isTouch() { try { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) { return false; } }
  function configureKeypad(item) {
    var nl = item.lang === 'nl', touch = isTouch(), need = item.unit_mode === 'required';
    $('key-sep').textContent = nl ? ',' : '.';
    $('key-m').textContent = nl ? 'mln' : 'm';
    $('key-bn').textContent = nl ? 'mld' : 'bn';
    $('key-m').setAttribute('data-k', nl ? 'mln' : 'm');
    $('key-bn').setAttribute('data-k', nl ? 'mld' : 'bn');
    var pct = $('key-pct');   // the % slot holds × only for an item whose answer is a multiple
    pct.textContent = item.unit === '×' ? '×' : '%';
    pct.setAttribute('data-k', item.unit === '×' ? '×' : '%');
    // unit keys take part only when the magnitude is the point; otherwise the unit is a fixed suffix
    ['key-k', 'key-m', 'key-bn'].forEach(function (id) { $(id).disabled = !need; $(id).classList.toggle('need', need); });
    pct.disabled = true;
    $('answer').setAttribute('inputmode', touch ? 'none' : 'decimal');
    $('key-enter').textContent = 'Submit';
  }
  function pressKey(k) {
    var inp = $('answer');
    if (!run) { return; }
    if (run.split && run.phase === 'answer') { if (k === 'enter') { splitNext(); } else { splitKey(k); } return; }
    if (inp.disabled) { return; }
    var v = inp.value;
    if (k === 'enter') { if (run.phase === 'answer') { submitAnswer(false); } return; }
    if (k === 'back') { inp.value = v.slice(0, -1); return; }
    if (k === 'neg') { inp.value = v.charAt(0) === '-' ? v.slice(1) : '-' + v; return; }
    if (k === 'sep') {
      var sep = run.item.lang === 'nl' ? ',' : '.';
      if (/[a-z%×]$/i.test(v)) { return; }
      var num = v.replace(/^-/, '');
      if (num.indexOf(sep) >= 0) { return; }
      inp.value = v + (num === '' ? '0' : '') + sep;
      return;
    }
    if (/^\d$/.test(k)) { inp.value = v + k; return; }
    // unit keys replace a unit that is already there (tap m, then bn: bn wins)
    inp.value = v.replace(/[a-z%×]+$/i, '') + k;
  }
  Array.prototype.forEach.call($('keypad').querySelectorAll('.key'), function (b) {
    b.onclick = function () { pressKey(b.getAttribute('data-k')); };
  });

  // ---- keyboard --------------------------------------------------------------------------------
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) { return; }
    var k = e.key, inInput = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    if (view === 'home') {
      if (inInput) { return; }
      if (k >= '1' && k <= String(MODULES.length)) { e.preventDefault(); startSprint(MODULES[Number(k) - 1].key); }
      else if (k === 'p' || k === 'P') { prefs.pressure = !prefs.pressure; savePrefs(); renderHome(); }
      else if (k === 't' || k === 'T') { prefs.mode = prefs.mode === 'items' ? 'time' : 'items'; savePrefs(); renderHome(); }
      return;
    }
    if (view === 'summary') {
      if (k === 'Enter') { e.preventDefault(); startSprint(lastModule); }
      else if (k === 'Escape') { e.preventDefault(); show('home'); renderHome(); }
      return;
    }
    if (view !== 'run' || !run) { return; }
    if (k === 'Escape') { e.preventDefault(); endSprint(); return; }
    if (run.split && run.phase === 'answer') {
      if (k === 'Enter') { e.preventDefault(); splitNext(); return; }
      if (k === 'Backspace') { e.preventDefault(); splitKey('back'); return; }
      if (k === '.' || k === ',') { e.preventDefault(); splitKey('sep'); return; }
      if (k === '+' || k === '-') { e.preventDefault(); run.split.op = k; renderSplit(); return; }
      if (/^\d$/.test(k)) { e.preventDefault(); splitKey(k); return; }
      if (k === 'Tab') { e.preventDefault(); var o = splitOrder(run.item.split), j = o.indexOf(run.split.active); run.split.active = o[(j + 1) % o.length]; renderSplit(); return; }
    }
    if (run.phase === 'card') {
      if (k === 'Enter' || k === ' ') { e.preventDefault(); if ($('card-grade').hidden) { revealCard(); } else { gradeCard(true); } return; }
      if (!$('card-grade').hidden && (k === 'g' || k === 'G')) { e.preventDefault(); gradeCard(true); return; }
      if (!$('card-grade').hidden && (k === 'x' || k === 'X')) { e.preventDefault(); gradeCard(false); return; }
    }
    if (run.phase === 'setup' && k >= '1' && k <= '4') { e.preventDefault(); chooseSetup(Number(k) - 1); return; }
    if (run.phase === 'feedback') {
      if (k === 'Enter') { e.preventDefault(); advance(); return; }
      if (run.results.length && !run.current.ok) {
        for (var i = 0; i < TAGS.length; i++) {
          if (k.toLowerCase() === TAGS[i].key) { e.preventDefault(); toggleTag(TAGS[i].tag); return; }
        }
      }
    }
  });

  // ---- wiring ----------------------------------------------------------------------------------
  $('answer-form').addEventListener('submit', function (e) { e.preventDefault(); submitAnswer(false); });
  $('btn-end').onclick = function () { endSprint(); };
  $('btn-pause').onclick = function () {
    if (!run || run.paused || run.phase === 'feedback') { return; }
    run.paused = Date.now();
    $('pause').hidden = false;
  };
  $('btn-resume').onclick = function () {
    if (!run || !run.paused) { return; }
    var d = Date.now() - run.paused;
    run.itemStart += d; run.started += d; run.paused = 0;
    $('pause').hidden = true;
  };
  $('btn-next').onclick = function () { if (run && run.phase === 'feedback') { advance(); } };
  $('btn-again').onclick = function () { startSprint(lastModule); };
  $('btn-home').onclick = function () { show('home'); renderHome(); };
  $('mode-items').onclick = function () { prefs.mode = 'items'; savePrefs(); renderHome(); };
  $('mode-time').onclick = function () { prefs.mode = 'time'; savePrefs(); renderHome(); };
  $('n-items').addEventListener('change', function () {
    var n = parseInt($('n-items').value, 10);
    if (n >= 3 && n <= 60) { prefs.n[lastModule] = n; savePrefs(); }
  });
  $('pressure').onclick = function () { prefs.pressure = !prefs.pressure; savePrefs(); renderHome(); };
  $('demo').onclick = function () { demoMode = !demoMode; renderHome(); };
  $('autoadv').onclick = function () { prefs.auto = !prefs.auto; savePrefs(); renderHome(); };
  $('btn-export').onclick = exportJson;
  $('btn-code').onclick = exportCode;
  $('tab-train').onclick = function () { setTab('train'); };
  $('tab-levels').onclick = function () { setTab('levels'); };
  $('btn-copy').onclick = copyCode;
  $('file-import').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (f) { importJson(f); }
    e.target.value = '';
  });
  $('btn-flush').onclick = function () {
    flushPending(function (sent, failed) {
      renderConn();
      $('data-status').textContent = 'Sent ' + sent + ' result(s)' + (failed ? ', ' + failed + ' failed (kept in this browser)' : '') + '.';
    });
  };

  if (!C || !G.arithmetic || !G.casemath || !G.scale || !G.exhibit || !G.anchors || !G.cards) {
    document.querySelector('main').insertBefore(el('p', 'verdict bad', 'The generators did not load. Keep trainer/static and trainer/generators side by side.'), document.querySelector('main').firstChild);
  }
  if (window.GymFound) {
    GymFound.init({ el: el, today: today, history: function () { var h = load(KEY_HISTORY, []); return Array.isArray(h) ? h : []; },
      reports: function () { try { var r = JSON.parse(window.localStorage.getItem('casegym.qf.reports.v1') || '{}'); return r && typeof r === 'object' ? r : {}; } catch (e) { return {}; } },
      report: function (rep) {   // kept locally (the item leaves this device's rounds) and sent through the same outbox as rounds
        try { var r = JSON.parse(window.localStorage.getItem('casegym.qf.reports.v1') || '{}'); r[rep.item] = Math.max(r[rep.item] || 0, rep.v || 1); window.localStorage.setItem('casegym.qf.reports.v1', JSON.stringify(r)); } catch (e) { /* storage full: the report still goes to the outbox */ }
        if (demoMode) { return; }
        if (POCKET && U) { U.add(rep); renderUpload(); U.flush().then(function () { renderUpload(); refreshRemote(); }); }
      },
      persist: function (rec, cb) { if (demoMode) { (cb || function () {})('Demo: nothing was saved. It is not in the sync code and counts for no level.'); return; } persistSummary(rec, cb || function () {}); }, conn: renderConn, home: function () { show('home'); renderHome(); },
      rng: function () { return C.mulberry32(C.randomSeed()); },
      newId: function (mod) { return 'gym-' + mod + '-' + new Date().getTime().toString(36) + '-' + C.uid(C.mulberry32(C.randomSeed())).slice(0, 4); } });
  }
  if (U) { wireUpload(); }
  show('home');
  renderHome();
  if (U) { uploadNow(); }   // on app open
  function followHash() {   // deep links: #quickfire starts the round, #settings opens Settings
    var h = window.location.hash;
    if (h !== '#quickfire' && h !== '#settings') { return; }
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) { /* ignore */ }
    if (h === '#quickfire' && window.GymFound && GymFound.startQuickfire) { GymFound.startQuickfire(); }
    if (h === '#settings' && U) { openSettings(); }
  }
  window.addEventListener('hashchange', followHash);
  followHash();
  ping(function () {
    if (server.up) { flushPending(function () { renderConn(); }); }
    renderConn();
  });

  // exposed for quick checks in the console (no globals otherwise)
  window.GymApp = { reserve: function (mod, kind) { if (state[mod]) { state[mod].queue.unshift({ kind: kind, step: 0, due: 0 }); saveState(); } },
    parseAnswer: parseAnswer, isCorrect: isCorrect, suggestTag: suggestTag,
    currentItem: function () { return run && run.item ? { item: run.item, phase: run.phase, level: state[run.mod].level, target: target(run.mod, state[run.mod].level) } : null; } };
})();
