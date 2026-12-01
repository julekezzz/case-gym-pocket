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
  return {
    TARGETS: { arithmetic: [30, 25, 20, 15, 12], casemath: [150, 120, 90, 75, 60], scale: [30, 25, 20, 15, 12], exhibit: [75, 60, 50, 40, 30], anchors: [20, 18, 15, 12, 10], cards: [15, 15, 15, 15, 15] },
    WINDOW: 20,          // items at the current level that the promotion check looks at
    PROMOTE_ACC: 0.9,    // up one level: at least this share of the window correct ...
    DEMOTE_ACC: 0.75,    // down one level: below this share correct
    SPRINT_SECONDS: 600  // length of a timed sprint
  };
});
