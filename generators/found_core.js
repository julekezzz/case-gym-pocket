/* Case Gym module H (Foundations): spaced repetition and the openings ladder, pure logic (no DOM, no network).
 * State is always REPLAYED from the gym-summary records (module "foundations", "ladder-spot", "ladder-choose",
 * "ladder-complete"), in the browser from its own history and at home (tools/foundations.py) from data/gym_log.jsonl.
 * tools/foundations.py mirrors this file; tests/test_foundations.py runs both on the same fixture and compares.
 * Rules (program design, not official):
 *   interval after an answer = INTERVALS[min(streak, 4)] days, streak = consecutive correct answers (a miss resets it to 0);
 *   a miss returns in the same session (a "retry" result, which never changes the schedule) and again after 1, then 3, then 7 days;
 *   right twice in a row means the 7-day step or longer (14, then 30 days).
 *   A lesson can "schedule" items: they become due the next day without counting as seen right or wrong.
 *   Ladder: Spot -> Choose -> Complete -> Produce. The next level unlocks when the last 2 sessions of the top level are both >= 85%
 *   (a session needs at least MIN_ITEMS questions). "Stuck" drops the top level by one and clears the evidence for the level above. */
(function (root, factory) {
  var mod = factory();
  if (typeof module === 'object' && module.exports) { module.exports = mod; }
  else { root.GymGen = root.GymGen || {}; root.GymGen.foundcore = mod; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var INTERVALS = [1, 3, 7, 14, 30];
  var MASTERED_STREAK = 3;
  var LADDER = ['spot', 'choose', 'complete', 'produce'];
  var UNLOCK_ACC = 0.85, UNLOCK_SESSIONS = 2, MIN_ITEMS = 6;
  var MOD_FOUND = 'foundations', MOD_CARDS = 'foundations-cards', MOD_QUICK = 'quickfire';   // cards are self-graded: they feed the schedule, never the accuracy

  function addDays(dateStr, n) {
    var p = dateStr.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
  }
  function sortedRecords(records) {
    return records.map(function (r, i) { return { r: r, i: i }; })
      .sort(function (a, b) { return a.r.date < b.r.date ? -1 : a.r.date > b.r.date ? 1 : a.i - b.i; })
      .map(function (x) { return x.r; });
  }

  /* item id -> { streak, misses, due, last, n } from all foundations records. */
  function replay(records) {
    var st = {};
    sortedRecords(records).forEach(function (rec) {
      if ((rec.module !== MOD_FOUND && rec.module !== MOD_CARDS && rec.module !== MOD_QUICK) || !Array.isArray(rec.results)) { return; }
      rec.results.forEach(function (x) {
        if (!x || typeof x.id !== 'string' || x.retry) { return; }
        var s = st[x.id];
        if (x.sched) {
          if (!s) { st[x.id] = { streak: 0, misses: 0, due: addDays(rec.date, 1), last: rec.date, n: 0 }; }
          return;
        }
        if (!s) { s = st[x.id] = { streak: 0, misses: 0, due: rec.date, last: rec.date, n: 0 }; }
        if (x.ok) { s.streak += 1; } else { s.streak = 0; s.misses += 1; }
        s.n += 1;
        s.last = rec.date;
        s.due = addDays(rec.date, INTERVALS[Math.min(s.streak, INTERVALS.length - 1)]);
      });
    });
    return st;
  }
  /* The review queue: due items (most overdue first), then new items in bank order. */
  function queue(ids, st, today) {
    var due = [], fresh = [];
    ids.forEach(function (id) {
      var s = st[id];
      if (!s) { fresh.push(id); } else if (s.due <= today) { due.push(id); }
    });
    due.sort(function (a, b) { return st[a].due < st[b].due ? -1 : st[a].due > st[b].due ? 1 : 0; });
    return { due: due, fresh: fresh };
  }
  function summary(ids, st, today) {
    var q = queue(ids, st, today), seen = 0, mastered = 0;
    ids.forEach(function (id) { if (st[id] && st[id].n > 0) { seen += 1; } if (st[id] && st[id].streak >= MASTERED_STREAK) { mastered += 1; } });
    return { due: q.due.length, fresh: q.fresh.length, seen: seen, mastered: mastered, total: ids.length };
  }
  /* Accuracy of the most recent foundations session (the "90%+" goal of the Foundations day). */
  function lastAccuracy(records) {
    var best = null;
    sortedRecords(records).forEach(function (r) { if (r.module === MOD_FOUND && r.items >= MIN_ITEMS) { best = r.correct / r.items; } });
    return best;
  }
  /* Generic ladder: records with module prefix+level; the last level is produced out loud (never scored here). */
  function ladderOf(records, prefix, levels) {
    var top = levels.length - 1, unlocked = 1, hist = levels.slice(0, top).map(function () { return []; });
    var re = new RegExp('^' + prefix + '-(' + levels.slice(0, top).join('|') + ')$');
    sortedRecords(records).forEach(function (rec) {
      var m = re.exec(rec.module || '');
      if (!m) { return; }
      var lv = levels.indexOf(m[1]);
      if (/^stuck/.test(rec.notes || '')) {
        unlocked = Math.max(1, Math.min(unlocked, lv));
        hist[lv] = [];
        return;
      }
      if (!(rec.items >= MIN_ITEMS)) { return; }
      hist[lv].push(rec.correct / rec.items);
      var h = hist[lv];
      if (lv === unlocked - 1 && unlocked < levels.length && h.length >= UNLOCK_SESSIONS &&
        h.slice(-UNLOCK_SESSIONS).every(function (a) { return a >= UNLOCK_ACC; })) { unlocked += 1; }
    });
    return { unlocked: unlocked, current: levels[unlocked - 1], levels: levels.map(function (name, i) {
      var h = i < top ? hist[i] : [];
      return { name: name, open: i < unlocked, last: h.length ? h[h.length - 1] : null, sessions: h.length };
    }) };
  }

  /* ---- Quickfire (situation questions, module "quickfire"): schedule shares replay() above (same 1/3/7 day spacing) ---- */
  var QTYPES = ['structure', 'exhibit', 'math', 'brainstorm', 'synthesis'];
  var TESTOUT_ACC = 0.85, TESTOUT_MIN = 4, QUICK_ROUND = 10, QUICK_WEAK = 5;
  function quickRounds(records) {   // counted rounds only: not early-ended, at least 5 items
    return sortedRecords(records).filter(function (r) { return r.module === MOD_QUICK && Array.isArray(r.results) && r.items >= 5 && !/ended early|demo/.test(r.notes || ''); });
  }
  function byId(items) { var m = {}; items.forEach(function (it) { m[it.id] = it; }); return m; }
  /* qtype -> { n, ok } over first attempts (retries never count). */
  function qtypeStats(records, items) {
    var m = byId(items), out = {};
    QTYPES.forEach(function (t) { out[t] = { n: 0, ok: 0 }; });
    quickRounds(records).forEach(function (r) { r.results.forEach(function (x) {
      var it = m[x.id]; if (!it || x.retry || x.sched || !out[it.qtype]) { return; }
      out[it.qtype].n += 1; if (x.ok) { out[it.qtype].ok += 1; }
    }); });
    return out;
  }
  /* The question type to drill hardest: lowest accuracy; types with under 3 answers count as 0.5 so they get tried. */
  function weakestQtype(records, items) {
    var st = qtypeStats(records, items), best = null, bestA = 2;
    QTYPES.forEach(function (t) { var a = st[t].n >= 3 ? st[t].ok / st[t].n : 0.5; if (a < bestA) { bestA = a; best = t; } });
    return best;
  }
  /* lesson id -> true when the latest round with >= 4 first-attempt answers on that lesson scored >= 85% on it. */
  function testedOut(records, items) {
    var m = byId(items), out = {};
    quickRounds(records).forEach(function (r) {
      var per = {};
      r.results.forEach(function (x) { var it = m[x.id]; if (!it || x.retry || x.sched) { return; } var p = per[it.lesson] || (per[it.lesson] = { n: 0, ok: 0 }); p.n += 1; if (x.ok) { p.ok += 1; } });
      Object.keys(per).forEach(function (l) { if (per[l].n >= TESTOUT_MIN) { out[l] = per[l].ok / per[l].n >= TESTOUT_ACC; } });
    });
    return out;
  }
  /* One round: about half from the weakest question type, the rest interleaved over the others; due items first (most overdue),
   * then new ones from the easiest tier up, then the shakiest. rng() in [0,1) breaks ties. */
  function pickRound(items, st, today, weak, rng, n) {
    n = n || QUICK_ROUND;
    function rank(it) {
      var s = st[it.id];
      if (s && s.due <= today) { return [0, s.due, rng()]; }
      if (!s) { return [1, it.tier || 1, rng()]; }
      return [2, s.streak, rng()];
    }
    function cmp(a, b) { for (var i = 0; i < 3; i++) { if (a[i] < b[i]) { return -1; } if (a[i] > b[i]) { return 1; } } return 0; }
    function sorted(list) { return list.map(function (it) { return { it: it, k: rank(it) }; }).sort(function (a, b) { return cmp(a.k, b.k); }).map(function (x) { return x.it; }); }
    var weakList = sorted(items.filter(function (it) { return it.qtype === weak; })).slice(0, Math.min(QUICK_WEAK, n));
    var chosen = {}; weakList.forEach(function (it) { chosen[it.id] = true; });
    var rest = sorted(items.filter(function (it) { return !chosen[it.id]; })), perType = {}, others = [];
    rest.forEach(function (it) { (perType[it.qtype] = perType[it.qtype] || []).push(it); });
    var keys = QTYPES.filter(function (t) { return t !== weak && perType[t]; });
    while (others.length < n - weakList.length && keys.some(function (t) { return perType[t].length; })) {
      keys.forEach(function (t) { if (perType[t].length && others.length < n - weakList.length) { others.push(perType[t].shift()); } });
    }
    var all = weakList.concat(others), out = [];   // interleave: shuffle order so the weak type is not one block
    while (all.length) { out.push(all.splice(Math.floor(rng() * all.length), 1)[0]); }
    return out;
  }
  var MENU_LADDER = ['type', 'buckets', 'subs', 'start', 'produce'];
  function ladder(records) { return ladderOf(records, 'ladder', LADDER); }
  function menuLadder(records) { return ladderOf(records, 'menu', MENU_LADDER); }
  return { INTERVALS: INTERVALS, LADDER: LADDER, UNLOCK_ACC: UNLOCK_ACC, UNLOCK_SESSIONS: UNLOCK_SESSIONS, MIN_ITEMS: MIN_ITEMS,
    MASTERED_STREAK: MASTERED_STREAK, QTYPES: QTYPES, qtypeStats: qtypeStats, weakestQtype: weakestQtype, testedOut: testedOut, pickRound: pickRound, QUICK_ROUND: QUICK_ROUND, QUICK_TESTOUT: TESTOUT_ACC, addDays: addDays, replay: replay, queue: queue, summary: summary, lastAccuracy: lastAccuracy, ladder: ladder, menuLadder: menuLadder, MENU_LADDER: MENU_LADDER };
});
