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
        if (x.ok && !x.unsure) { s.streak += 1; } else if (x.ok) { s.streak = 0; } else { s.streak = 0; s.misses += 1; }   // right but unsure: scheduled like a miss (back after 1 day), not counted as a miss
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

  /* ---- Quickfire (module "quickfire"): ONE combined multiple-choice round of 10 = 5 "say it" items (tag = moment of a case) + 5 situation items
   * (tag = style). Multiple choice only: no recall card, no self-grading, no reveal. Schedule shares replay() above (1, 3, 7 days). ---- */
  var QUICK_ROUND = 10, KINDS = ['say', 'situation'];
  function quickRounds(records) {   // counted rounds only: not early-ended, at least 5 items
    return sortedRecords(records).filter(function (r) { return r.module === MOD_QUICK && Array.isArray(r.results) && r.items >= 5 && !/ended early|demo/.test(r.notes || ''); });
  }
  function byId(items) { var m = {}; items.forEach(function (it) { m[it.id] = it; }); return m; }
  function tagsOf(items, kind) { var seen = {}, out = []; items.forEach(function (it) { if (it.kind === kind && !seen[it.tag]) { seen[it.tag] = true; out.push(it.tag); } }); return out; }
  /* tag -> { n, ok } over first attempts of items of that kind (retries never count). */
  function tagStats(records, items, kind) {
    var m = byId(items), out = {};
    tagsOf(items, kind).forEach(function (t) { out[t] = { n: 0, ok: 0 }; });
    quickRounds(records).forEach(function (r) { r.results.forEach(function (x) {
      var it = m[x.id]; if (!it || it.kind !== kind || x.retry || x.sched || !out[it.tag]) { return; }
      out[it.tag].n += 1; if (x.ok) { out[it.tag].ok += 1; }
    }); });
    return out;
  }
  /* The moment (say) or style (situation) to drill hardest: lowest accuracy; tags with under 3 answers count as 0.5 so they get tried. */
  function weakestTag(records, items, kind) {
    var st = tagStats(records, items, kind), best = null, bestA = 2;
    Object.keys(st).forEach(function (t) { var a = st[t].n >= 3 ? st[t].ok / st[t].n : 0.5; if (a < bestA) { bestA = a; best = t; } });
    return best;
  }
  /* Difficulty by mastery (per kind: say it / situation), replayed from the counted rounds, never from "items left":
   *   start at the lowest tier; a round's score is its first-attempt answers (retries and scheduled marks excluded) on items of the CURRENT tier;
   *   promote when the latest rounds at this tier (at least 2, extended back until they hold >= TIER_MIN_ITEMS items of the tier) score >= 85%,
   *   even if unseen items of the tier remain; demote one tier when the latest 2 rounds at this tier were each < 60% (each with >= 2 items).
   *   A tier change starts a fresh window. Returns { tier, top, window: [{n, ok}] }. */
  var TIER_UP = 0.85, TIER_DOWN = 0.6, TIER_MIN_ITEMS = 10, OTHER_SHARE = 0.2;
  function tierState(records, items, kind) {
    var m = byId(items), tiers = items.filter(function (it) { return it.kind === kind; }).map(function (it) { return it.tier || 1; });
    var lo = tiers.length ? Math.min.apply(null, tiers) : 1, top = tiers.length ? Math.max.apply(null, tiers) : 1, tier = lo, win = [];
    quickRounds(records).forEach(function (r) {
      var n = 0, ok = 0;
      r.results.forEach(function (x) {
        var it = m[x.id]; if (!it || it.kind !== kind || x.retry || x.sched || (it.tier || 1) !== tier) { return; }
        n += 1; if (x.ok) { ok += 1; }
      });
      if (!n) { return; }
      win.push({ n: n, ok: ok });
      var last2 = win.slice(-2);
      if (last2.length === 2 && tier > lo && last2.every(function (w) { return w.n >= 2 && w.ok / w.n < TIER_DOWN; })) { tier -= 1; win = []; return; }
      var k = Math.min(2, win.length), tn = 0, tok = 0, i;
      for (i = win.length - 1; i >= 0; i--) {
        tn += win[i].n; tok += win[i].ok;
        if (win.length - i >= k && tn >= TIER_MIN_ITEMS) { break; }
      }
      if (win.length >= 2 && tier < top && tn >= TIER_MIN_ITEMS && tok / tn >= TIER_UP) { tier += 1; win = []; }
    });
    return { tier: tier, top: top, window: win };
  }
  function tiersOf(records, items) { var o = {}; KINDS.forEach(function (k) { o[k] = tierState(records, items, k).tier; }); return o; }
  /* One round: half "say it", half situation. In each half about 80% comes from the current tier of that kind and about 20% from the other
   * tiers (lower ones first: still unseen or due; a higher one only when no lower item is left). Inside the current tier the weakest tag fills
   * about half (3 of 5 say, 2 of 5 situation = 5 of 10), the rest is interleaved over the other tags. Due items first (most overdue), then new
   * ones, then the shakiest. rng() in [0,1) breaks ties. weak = { say: tag, situation: tag }, tiers = { say: n, situation: n } (default 1). */
  var MENU_STYLES = { areas: 1, start: 1, subareas: 1 };   // the 540 menu-ladder items: at most 1 of the 5 situation slots (2 when one is the weakest style)
  function pickRound(items, st, today, weak, rng, n, tiers) {
    n = n || QUICK_ROUND; tiers = tiers || {};
    function rank(it) {
      var s = st[it.id];
      if (s && s.due <= today) { return [0, s.due, rng()]; }
      if (!s) { return [1, it.tier || 1, rng()]; }
      return [2, s.streak, rng()];
    }
    function cmp(a, b) { for (var i = 0; i < 3; i++) { if (a[i] < b[i]) { return -1; } if (a[i] > b[i]) { return 1; } } return 0; }
    function sorted(list) { return list.map(function (it) { return { it: it, k: rank(it) }; }).sort(function (a, b) { return cmp(a.k, b.k); }).map(function (x) { return x.it; }); }
    var all = [], chosen = {};
    KINDS.forEach(function (kind, ki) {
      var quota = ki === 0 ? Math.ceil(n / 2) : n - Math.ceil(n / 2), wq = ki === 0 ? Math.ceil(n / 4) : Math.floor(n / 4), cur = tiers[kind] || 1;
      var pool = items.filter(function (it) { return it.kind === kind; }), part = [];
      var curPool = pool.filter(function (it) { return (it.tier || 1) === cur; }), othPool = pool.filter(function (it) { return (it.tier || 1) !== cur; });
      var nOther = othPool.length ? Math.max(1, Math.round(quota * OTHER_SHARE)) : 0;
      var menuN = 0, menuMax = kind === 'situation' ? (MENU_STYLES[weak[kind]] ? Math.floor(quota * 0.4) : Math.max(1, Math.floor(quota * 0.25))) : 99;
      function allowed(it) { return kind !== 'situation' || !MENU_STYLES[it.tag] || menuN < menuMax; }
      function pick(it, got) { chosen[it.id] = true; if (kind === 'situation' && MENU_STYLES[it.tag]) { menuN += 1; } got.push(it); }
      function take(list, count, weakFirst) {
        var got = [];
        if (weakFirst) {
          sorted(list.filter(function (it) { return it.tag === weak[kind] && !chosen[it.id]; })).forEach(function (it) { if (got.length < Math.min(wq, count) && allowed(it)) { pick(it, got); } });
        }
        var perTag = {};
        sorted(list.filter(function (it) { return !chosen[it.id]; })).forEach(function (it) { (perTag[it.tag] = perTag[it.tag] || []).push(it); });
        var keys = tagsOf(list, kind).filter(function (t) { return perTag[t] && !(weakFirst && t === weak[kind]); });
        while (got.length < count && keys.some(function (t) { return perTag[t].length; })) {
          keys.forEach(function (t) {
            while (perTag[t].length && got.length < count) {
              var it = perTag[t].shift();
              if (allowed(it)) { pick(it, got); break; }
            }
          });
        }
        return got;
      }
      part = take(curPool, quota - nOther, true);
      var lower = othPool.filter(function (it) { return (it.tier || 1) < cur; }), higher = othPool.filter(function (it) { return (it.tier || 1) > cur; });
      part = part.concat(take(lower, quota - part.length > nOther ? nOther : quota - part.length, false));
      if (part.length < quota) { part = part.concat(take(higher, Math.min(nOther, quota - part.length), false)); }
      if (part.length < quota) { part = part.concat(take(curPool, quota - part.length, false)); }
      if (part.length < quota) { part = part.concat(take(othPool, quota - part.length, false)); }
      all = all.concat(part);
    });
    var out = [];   // interleave: shuffle order so neither the kind nor the weak tag comes as one block
    while (all.length) { out.push(all.splice(Math.floor(rng() * all.length), 1)[0]); }
    return out;
  }
  /* One line of the "Recent sprints" list. Quickfire and foundations records keep per-item times in results[].s: the median
   * is read from there when the record has no median_seconds, and levels read "say it L1 · situation L1" (nothing at all
   * when a record has none, never "Lundefined"). */
  function medianOf(xs) {
    if (!xs.length) { return null; }
    var s = xs.slice().sort(function (a, b) { return a - b; }), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  function recentLine(r, label) {
    var times = (r.results || []).filter(function (x) { return !x.retry && typeof x.s === 'number'; }).map(function (x) { return x.s; });
    var med = r.median_seconds > 0 ? r.median_seconds : medianOf(times);
    var parts = [r.date, label || r.module, r.correct + '/' + r.items];
    if (med !== null && med !== undefined) { parts.push('median ' + (Math.round(med * 10) / 10).toFixed(1) + ' s'); }
    if (r.levels && typeof r.levels === 'object') {
      var lv = [];
      if (r.levels.say) { lv.push('say it L' + r.levels.say); }
      if (r.levels.situation) { lv.push('situation L' + r.levels.situation); }
      if (lv.length) { parts.push(lv.join(' \u00b7 ')); }
    } else if (typeof r.level_start === 'number') {
      parts.push('L' + r.level_start + (typeof r.level_end === 'number' && r.level_end !== r.level_start ? '\u2192' + r.level_end : ''));
    }
    return parts.join(' \u00b7 ');
  }
  var MENU_LADDER = ['type', 'buckets', 'subs', 'start', 'produce'];
  function ladder(records) { return ladderOf(records, 'ladder', LADDER); }
  function menuLadder(records) { return ladderOf(records, 'menu', MENU_LADDER); }
  return { INTERVALS: INTERVALS, LADDER: LADDER, UNLOCK_ACC: UNLOCK_ACC, UNLOCK_SESSIONS: UNLOCK_SESSIONS, MIN_ITEMS: MIN_ITEMS,
    MASTERED_STREAK: MASTERED_STREAK, KINDS: KINDS, tierState: tierState, tiersOf: tiersOf, tagStats: tagStats, weakestTag: weakestTag, pickRound: pickRound, QUICK_ROUND: QUICK_ROUND, recentLine: recentLine, addDays: addDays, replay: replay, queue: queue, summary: summary, lastAccuracy: lastAccuracy, ladder: ladder, menuLadder: menuLadder, MENU_LADDER: MENU_LADDER };
});
