/* Case Gym trainer, module G: flashcards, self-graded (the learner taps "Got it" or "Missed").
 * Cards come from the sourced anchors, the sourced benchmarks and a fixed formula list. No levels, never counted toward gates. */
(function (root, factory) {
  var C = (typeof module === 'object' && module.exports) ? require('./common.js') : root.GymGen.common;
  var D = (typeof module === 'object' && module.exports) ? require('./facts_data.js') : root.GymGen.factsdata;
  var mod = factory(C, D);
  if (typeof module === 'object' && module.exports) { module.exports = mod; }
  else { root.GymGen = root.GymGen || {}; root.GymGen.cards = mod; }
})(typeof self !== 'undefined' ? self : this, function (C, D) {
  'use strict';
  var pick = C.pick;
  var REGION_NAME = { NL: 'the Netherlands', DE: 'Germany', EU: 'the EU', World: 'the world' };
  function nn(x) { return C.num(x, 'en', 2); }
  var FORMULAS = [
    ['Profit', 'Revenue − costs.'],
    ['Margin (%)', 'Profit ÷ revenue × 100. The base is revenue, not cost.'],
    ['Growth (%)', '(new − old) ÷ old × 100. The base is the OLD value.'],
    ['CAGR (compound annual growth rate)', '(end ÷ start)^(1 ÷ years) − 1. Growth per year, assuming the same rate every year.'],
    ['Break-even volume', 'Fixed costs ÷ (price − variable cost per unit). The units where profit is zero.'],
    ['Payback period', 'Up-front investment ÷ yearly profit (or savings) it produces.'],
    ['Market share', 'Your sales ÷ total market sales.'],
    ['Weighted average', 'Sum of (value × weight) ÷ sum of weights. A big group pulls the average more.'],
    ['Market sizing, top-down', 'Population × the share who are relevant × how often × price.'],
    ['Contribution margin per unit', 'Price − variable cost per unit. What each extra unit adds towards fixed costs and profit.'],
    ['Return on investment (ROI)', '(Gain − cost) ÷ cost. Check the time period too.'],
    ['Rule of 72', 'Years to double ≈ 72 ÷ growth rate in %.'],
    ['Per month to per year', '× 12. Check whether the question asks per month or per year before you start.'],
    ['Percentage point vs percent', 'From 10 % to 12 % is +2 percentage points but +20 %.']
  ];
  function anchorCard(rng) {
    var f = pick(rng, D.facts);
    return { params: { fact: f.id }, prompt: f.label + ' in ' + REGION_NAME[f.region] + ' (' + f.year + ')?', back: nn(f.value) + ' ' + f.unit, source: f.source_url, tags: ['card'] };
  }
  function benchCard(rng) {
    var b = pick(rng, D.benchmarks), r = b.low === b.high ? '≈ ' + nn(b.low) : nn(b.low) + '–' + nn(b.high);
    return { params: { bench: b.id }, prompt: 'Typical ' + b.metric + ' for ' + b.industry + '?', back: r + ' ' + b.unit + '. ' + b.why, source: b.source_url, tags: ['card'] };
  }
  function formulaCard(rng) {
    var f = pick(rng, FORMULAS);
    return { params: { formula: f[0] }, prompt: 'Formula: ' + f[0] + '?', back: f[1], source: '', tags: ['card'] };
  }
  function wrap(fn) {
    return function (rng) {
      var c = fn(rng);
      return { params: c.params, prompt: c.prompt, answer: 1, unit: '', any_digits: true, unit_mode: 'given', tags: c.tags, solution: c.source ? ['Source: ' + c.source] : [],
        sowhat: '', self_graded: true, answer_text: c.back };
    };
  }
  var GEN = { anchor_card: wrap(anchorCard), bench_card: wrap(benchCard), formula_card: wrap(formulaCard) };
  function kindsFor() { return ['anchor_card', 'anchor_card', 'bench_card', 'formula_card']; }
  var levelNotes = ['Self-graded flashcards: anchors, benchmarks and formulas. No levels; never counted toward gates.', '', '', '', ''];
  return { title: 'Flashcards (self-graded)', levelNotes: levelNotes, GEN: GEN, kindsFor: kindsFor, generate: C.makeGenerate('cards', GEN, kindsFor), mulberry32: C.mulberry32 };
});
