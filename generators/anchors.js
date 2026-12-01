/* Case Gym trainer, module E: Anchors & Benchmarks.
 * generate(level 1..5, rng[, {kind}]) -> item. Data: facts_data.js (built from content/facts/*.json, each entry has a source and a year).
 *   anchor     recall one number (population, GDP, cars ...): numeric, "about" is fine (tolerance 10 % at L1-3, 5 % at L4-5)
 *   benchmark  pick the typical range of a ratio (margin, capex share ...) for an industry: choice only, 4 ranges, one right
 * Level sets the region: L1 NL, L2 NL+DE, L3 + EU, L4-5 + world and every benchmark. */
(function (root, factory) {
  var C = (typeof module === 'object' && module.exports) ? require('./common.js') : root.GymGen.common;
  var D = (typeof module === 'object' && module.exports) ? require('./facts_data.js') : root.GymGen.factsdata;
  var mod = factory(C, D);
  if (typeof module === 'object' && module.exports) { module.exports = mod; }
  else { root.GymGen = root.GymGen || {}; root.GymGen.anchors = mod; }
})(typeof self !== 'undefined' ? self : this, function (C, D) {
  'use strict';
  var pick = C.pick, clean = C.clean;
  var REGION_NAME = { NL: 'the Netherlands', DE: 'Germany', EU: 'the EU', World: 'the world' };
  var REGIONS_BY_LEVEL = [['NL'], ['NL', 'DE'], ['NL', 'DE', 'EU'], ['NL', 'DE', 'EU', 'World'], ['NL', 'DE', 'EU', 'World']];

  function nn(x) { return C.num(x, 'en', 2); }
  var ALLOW = null;   // optional {key: true} (keys 'a:<fact id>' / 'b:<benchmark id>'): the app restricts the quiz to cards already studied
  function setAllow(a) { ALLOW = a || null; }
  function allowed(key) { return !ALLOW || !!ALLOW[key]; }
  function pool(level) {
    var ok = REGIONS_BY_LEVEL[level - 1];
    return D.facts.filter(function (f) { return ok.indexOf(f.region) >= 0 && typeof f.value === 'number' && f.value > 0 && allowed('a:' + f.id); });
  }
  function benchPool() { return D.benchmarks.filter(function (b) { return allowed('b:' + b.id); }); }
  function anchor(rng, L) {
    var P = pool(L);
    if (!P.length) { return null; }
    var f = pick(rng, P), label = f.label.replace(/\s+$/, '');
    return { params: { fact: f.id }, prompt: 'Anchor: ' + label + ' in ' + REGION_NAME[f.region] + ' (about ' + f.year + '). What is it?',
      answer: f.value, unit: f.unit, any_digits: true, tolerance: L >= 4 ? 0.05 : 0.1, unit_mode: 'given', unit_hint: 'in ' + f.unit + '; about is fine', tags: ['anchor', 'misread'],
      solution: [label + ', ' + REGION_NAME[f.region] + ', ' + f.year + ': ' + nn(f.value) + ' ' + f.unit + '.', 'Source: ' + f.source_url],
      sowhat: 'Keep ' + nn(f.value) + ' ' + f.unit + ' as an anchor: it lets you sanity-check any estimate that touches "' + label.toLowerCase() + '".' };
  }
  function range(lo, hi, unit) {
    var u = unit.indexOf('%') === 0 ? '%' : '';
    var s = (lo === hi) ? '≈ ' + nn(lo) : nn(lo) + '–' + nn(hi);
    return s + (u || ' ' + unit);
  }
  function scaledRange(b, f) {
    var lo = Number((b.low * f).toPrecision(2)), hi = Number((b.high * f).toPrecision(2));
    return [lo, hi];
  }
  function disjoint(a, b) { return a[1] < b[0] || b[1] < a[0]; }
  function benchmark(rng, L) {
    var BP = benchPool();
    if (!BP.length) { return null; }
    var b = pick(rng, BP), pct = b.unit.indexOf('%') === 0, cand = [0.25, 0.4, 0.5, 2, 2.5, 4], opts = [], correct = [b.low, b.high], i;
    cand = C.shuffle(rng, cand);
    for (i = 0; i < cand.length && opts.length < 3; i++) {
      var r = scaledRange(b, cand[i]);
      if (!disjoint(r, correct) || (pct && r[1] > 100) || r[0] <= 0) { continue; }
      var clash = false;
      opts.forEach(function (o) { if (!disjoint(o.r, r)) { clash = true; } });
      if (!clash) { opts.push({ r: r, f: cand[i] }); }
    }
    if (opts.length < 3) { return null; }
    var ct = range(b.low, b.high, b.unit);
    var o = C.setupOptions(rng, ct, opts.map(function (x) {
      return { text: range(x.r[0], x.r[1], b.unit), error: 'anchor', why: 'That is ' + (x.f > 1 ? 'about ' + x.f + '× too high' : 'about ' + nn(1 / x.f) + '× too low') + ': the sourced range is ' + ct + '.' };
    }));
    return { params: { bench: b.id }, prompt: 'Benchmark: what is the typical ' + b.metric + ' for ' + b.industry + ' (' + b.unit + ')?', answer: o.correct + 1, unit: '', any_digits: true,
      choice_only: true, answer_text: ct, unit_mode: 'given', unit_hint: 'tap the typical range', tags: ['anchor'], setup: o,
      solution: [b.industry + ' · ' + b.metric + ': ' + ct + ' (' + b.year + '). ' + (b.caveat || ''), 'Source: ' + b.source_url],
      sowhat: b.why };
  }
  /* Study cards (module E, learn before test): value, unit, source, one line of why. Unscored. */
  function studyCards(level) {
    var out = pool0(level).map(function (f) {
      var label = f.label.replace(/\s+$/, '');
      return { key: 'a:' + f.id, title: label + ' · ' + REGION_NAME[f.region] + ' (' + f.year + ')', value: nn(f.value) + ' ' + f.unit, source: f.source_url,
        why: 'An anchor to sanity-check any estimate that touches "' + label.toLowerCase() + '".' };
    });
    if (level >= 2) {
      D.benchmarks.forEach(function (b) {
        out.push({ key: 'b:' + b.id, title: 'Typical ' + b.metric + ' · ' + b.industry + ' (' + b.year + ')', value: range(b.low, b.high, b.unit), source: b.source_url, why: b.why });
      });
    }
    return out;
  }
  function pool0(level) {
    var ok = REGIONS_BY_LEVEL[level - 1];
    return D.facts.filter(function (f) { return ok.indexOf(f.region) >= 0 && typeof f.value === 'number' && f.value > 0; });
  }
  var GEN = { anchor: anchor, benchmark: benchmark };
  function kindsFor(L) { return L === 1 ? ['anchor'] : (L === 2 ? ['anchor', 'anchor', 'benchmark'] : ['anchor', 'benchmark']); }
  var levelNotes = [
    'Recall Dutch anchors (population, households, GDP, cars ...) to within 10 %. Interview level.',
    'Dutch and German anchors, plus the typical margin or cost share of an industry as a choice of ranges. Interview level.',
    'EU anchors added; roughly half the items are industry benchmarks. Interview level.',
    'Beyond typical interview level: world anchors too, and recall must be within 5 %.',
    'Beyond typical interview level: the same, at the 5 % tolerance with the full benchmark set.'
  ];
  return { title: 'Anchors & Benchmarks', setAllow: setAllow, studyCards: studyCards, levelNotes: levelNotes, GEN: GEN, kindsFor: kindsFor, generate: C.makeGenerate('anchors', GEN, kindsFor), mulberry32: C.mulberry32 };
});
