/* Case Gym level constants: the ONE place the gym's pacing and promotion numbers live.
 * app.js reads them; tools/progression.py reads them through trainer/dump_progression.js and publishes them in the Levels view.
 * Everything here is a program heuristic (this program's own pacing), not an official standard.
 * Seconds per item by level 1..5: only the L3 values for Arithmetic (20 s) and Case Math (90 s) come from the spec;
 * the others are this program's own steps around them. */
(function (root, factory) {
  var mod = factory();
  if (typeof module === 'object' && module.exports) { module.exports = mod; }
  else { root.GymLevels = mod; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var C = {
    TARGETS: { arithmetic: [30, 25, 20, 15, 12], casemath: [150, 120, 90, 75, 60], scale: [30, 25, 20, 15, 12], exhibit: [75, 60, 50, 40, 30], anchors: [20, 18, 15, 12, 10], cards: [15, 15, 15, 15, 15] },
    MIN_ROUND: { arithmetic: 20, casemath: 8, scale: 20, exhibit: 8, anchors: 15 },   // items a completed round needs to count (= the module's default sprint size)
    PROMOTE_ACC: 0.9,    // up one level: one counted round with at least this share correct (and median <= target)
    DEMOTE_ACC: 0.75,    // a counted round below this share is a "low" round
    DEMOTE_ROUNDS: 2,    // down one level: this many counted rounds in a row that were low
    SPRINT_SECONDS: 600, // length of a timed sprint
    decideRound: decideRound
  };
  return C;

  function median(a) {
    var b = a.slice().sort(function (x, y) { return x - y; }), n = b.length;
    return !n ? 0 : (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2);
  }
  /* The ONE rule for level changes. Called once, at the end of a round, with that round's items only:
   *   results = [{ok, s}], completed = the round ran to its end (item count reached, or the timer ran out),
   *   low = counted rounds in a row so far that were below DEMOTE_ACC (at this level).
   * A round counts only if it was completed AND has at least MIN_ROUND items. Others are practice and change nothing.
   * tools/levels.py mirrors this function; tests/test_progression.py checks both give the same answer. */
  function decideRound(mod, level, results, completed, low) {
    var n = results.length, ok = results.filter(function (x) { return x.ok; }).length;
    var acc = n ? ok / n : 0, med = median(results.map(function (x) { return x.s; })), tgt = C.TARGETS[mod][level - 1], MIN = C.MIN_ROUND;
    var d = { counted: !!completed && n >= MIN[mod], n: n, ok: ok, min: MIN[mod], level: level, target: tgt,
      accuracy: Math.round(acc * 1000) / 1000, median: Math.round(med * 10) / 10, result: 'practice', to: level, low: low || 0 };
    if (!d.counted) { return d; }
    var needOk = Math.ceil(C.PROMOTE_ACC * n - 1e-9);
    if (acc >= C.PROMOTE_ACC - 1e-9 && med <= tgt && level < 5) { d.result = 'promoted'; d.to = level + 1; d.low = 0; }
    else if (acc < C.DEMOTE_ACC - 1e-9) {
      d.low = (low || 0) + 1;
      if (d.low >= C.DEMOTE_ROUNDS && level > 1) { d.result = 'demoted'; d.to = level - 1; d.low = 0; } else { d.result = 'stay'; }
    } else { d.result = 'stay'; d.low = 0; }
    d.need_ok = Math.max(0, needOk - ok);
    d.too_slow = med > tgt ? Math.ceil(med - tgt) : 0;
    return d;
  }
});
