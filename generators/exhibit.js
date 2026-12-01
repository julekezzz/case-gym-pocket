/* Case Gym trainer, module D: Exhibit Sprint.
 * generate(level 1..5, rng[, {kind}]) -> item. Node: module.exports; browser: window.GymGen.exhibit.
 * An item carries item.exhibit = {kind: bar|line|stacked|waterfall|table, title, unit, cats[], series[{name, values[]}], source}
 * that app.js draws as an inline SVG chart (or a table). Three item kinds per exhibit:
 *   read_value   read one value off the exhibit (numeric)
 *   derived      compute a share, growth, margin, ... from the displayed values (numeric)
 *   insight      choose THE most important insight of 4 statements (one correct, one true-but-irrelevant, one misread,
 *                one over-claim); choice only, item.choice_only = true, answer = index (1-4) of the right statement.
 * Answers are exact functions of item.exhibit and item.params (tests recompute them). English only. All data is fictional. */
(function (root, factory) {
  var C = (typeof module === 'object' && module.exports) ? require('./common.js') : root.GymGen.common;
  var mod = factory(C);
  if (typeof module === 'object' && module.exports) { module.exports = mod; }
  else { root.GymGen = root.GymGen || {}; root.GymGen.exhibit = mod; }
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  var ri = C.ri, pick = C.pick, clean = C.clean, shuffle = C.shuffle;
  var SOURCE = 'Fictional client data';
  var TAGS = ['misread', 'arithmetic slip', '% base'];

  function n1(x) { return C.num(x, 'en', 1); }
  function n0(x) { return C.num(Math.round(x), 'en', 0); }
  function pctText(x) { return n1(x) + '%'; }
  function money(x, unit) { return n1(x) + ' ' + unit; }

  var CAT_SETS = [
    { what: 'Revenue by region', unit: '€m', cats: ['North', 'South', 'East', 'West', 'Abroad'] },
    { what: 'Revenue by product line', unit: '€m', cats: ['Fresh', 'Dry goods', 'Drinks', 'Household', 'Own brand'] },
    { what: 'Operating cost by category', unit: '€m', cats: ['Labour', 'Materials', 'Energy', 'Logistics', 'Other'] },
    { what: 'Customers by channel', unit: 'k customers', cats: ['Store', 'Web', 'App', 'Partner', 'Phone'] },
    { what: 'Installed capacity by site', unit: 'MW', cats: ['Site A', 'Site B', 'Site C', 'Site D', 'Site E'] },
    { what: 'Orders by country', unit: 'k orders', cats: ['Netherlands', 'Belgium', 'Germany', 'France', 'Other'] }
  ];
  var TIME_SETS = [
    { client: 'a regional grocery chain', a: 'Revenue', b: 'Costs', unit: '€m' },
    { client: 'a software company', a: 'Subscription revenue', b: 'Operating costs', unit: '€m' },
    { client: 'a logistics provider', a: 'Revenue', b: 'Operating costs', unit: '€m' },
    { client: 'a greenhouse grower', a: 'Sales', b: 'Costs', unit: '€m' },
    { client: 'an energy retailer', a: 'Revenue', b: 'Cost of supply', unit: '€m' }
  ];
  var SEG_SETS = [
    { what: 'Revenue by segment', unit: '€m', segs: ['Core', 'Services', 'New ventures'] },
    { what: 'Energy sold by product', unit: 'GWh', segs: ['Standard tariff', 'Green tariff', 'Business'] },
    { what: 'Parcels by service', unit: 'm parcels', segs: ['Home delivery', 'Pick-up points', 'Express'] },
    { what: 'Subscribers by plan', unit: 'k subscribers', segs: ['Basic', 'Plus', 'Family'] }
  ];
  var WF_SETS = [
    { what: 'Profit bridge', unit: '€m', start: 'Profit 2024', end: 'Profit 2025',
      pos: ['Price increase', 'New customers', 'Efficiency programme', 'Cost cuts'], neg: ['Wage increases', 'Energy costs', 'Lost volume', 'Raw materials'] },
    { what: 'Operating profit bridge', unit: '€m', start: 'Profit year 1', end: 'Profit year 2',
      pos: ['Higher prices', 'Mix shift', 'Procurement savings'], neg: ['Inflation', 'Competitor discounts', 'Lost contracts'] }
  ];

  function periodsEnd(n) { var y = 2025, out = [], i; for (i = n - 1; i >= 0; i--) { out.push(String(y - i)); } return out; }

  // ---- shape builders: each returns {exhibit, data} -------------------------------------------------
  /* S1: one series over 4-5 categories, shares in steps of 5 %, the top share at least 40 % and clearly ahead. */
  function buildCats(rng, L) {
    var set = pick(rng, CAT_SETS), k = L >= 4 ? 5 : 4, i, shares;
    var T = L === 1 ? 100 : (L === 2 ? pick(rng, [200, 400]) : (L === 3 ? pick(rng, [200, 250, 400, 500]) : pick(rng, [240, 360, 480, 600, 720])));
    for (var guard = 0; guard < 200; guard++) {
      var top = 5 * ri(rng, 8, 12), rest = 100 - top, parts = [];
      for (i = 0; i < k - 1; i++) { parts.push(5); }
      rest -= 5 * (k - 1);
      while (rest > 0) { parts[ri(rng, 0, k - 2)] += 5; rest -= 5; }
      shares = [top].concat(parts);
      shares.sort(function (a, b) { return b - a; });
      if (shares[0] - shares[1] >= 15 && shares[k - 1] >= 5 && new Set(shares).size >= 3) { break; }
    }
    var order = shuffle(rng, set.cats.slice(0, k)), values = shares.map(function (s) { return clean(T * s / 100); });
    var idx = shuffle(rng, shares.map(function (_, j) { return j; }));
    var cats = [], vals = [];
    idx.forEach(function (j, pos) { cats.push(order[pos]); vals.push(values[j]); });
    var kinds = L <= 2 ? ['bar', 'table'] : ['bar', 'table'];
    return { exhibit: { kind: pick(rng, kinds), title: set.what + ', 2025', unit: set.unit, cats: cats, series: [{ name: set.what, values: vals }], source: SOURCE },
      data: { shape: 'cats', total: T } };
  }

  /* S2: two series (a, b) over 4-5 years. First -> last growth of each is set so the percentages are clean, and a margin
   * that is a clean percentage in the last year. */
  function buildTime(rng, L, wantSqueeze) {
    var set = pick(rng, TIME_SETS), n = L >= 4 ? 5 : 4, years = periodsEnd(n), i;
    var squeeze = wantSqueeze === undefined ? ri(rng, 0, 2) > 0 : wantSqueeze;
    var gr = pick(rng, squeeze ? [10, 20, 25] : [20, 25, 30]);   // revenue growth first -> last
    var base = pick(rng, [100, 200, 400]);
    var rev0 = base, rev1 = clean(base * (1 + gr / 100));
    var m0 = pick(rng, [20, 25, 30]), m1 = squeeze ? m0 - pick(rng, [5, 10]) : m0 + pick(rng, [5, 10]);
    var c0 = clean(rev0 * (1 - m0 / 100)), c1 = clean(rev1 * (1 - m1 / 100));
    if (c0 !== Math.round(c0) || c1 !== Math.round(c1) || rev1 !== Math.round(rev1)) { return null; }
    function lerp(a, b, j) { return Math.round(a + (b - a) * j / (n - 1)); }
    var rev = [], cost = [];
    for (i = 0; i < n; i++) { rev.push(i === 0 ? rev0 : (i === n - 1 ? rev1 : lerp(rev0, rev1, i))); cost.push(i === 0 ? c0 : (i === n - 1 ? c1 : lerp(c0, c1, i))); }
    return { exhibit: { kind: pick(rng, ['line', 'table']), title: set.a + ' and ' + set.b.toLowerCase() + ' of ' + set.client + ', ' + years[0] + '-' + years[n - 1], unit: set.unit,
      cats: years, series: [{ name: set.a, values: rev }, { name: set.b, values: cost }], source: SOURCE },
      data: { shape: 'time', squeeze: m1 < m0, client: set.client } };
  }

  /* S3: stacked bars, 3 segments x 3 periods. The biggest segment is flat; one other segment drives the growth. */
  function buildStacked(rng, L) {
    var set = pick(rng, SEG_SETS), names = shuffle(rng, set.segs.slice()), years = periodsEnd(3);
    var T = pick(rng, [200, 400, 500]);
    var bigShare = pick(rng, [50, 60]), drvShare = 5 * ri(rng, 4, 6), othShare = 100 - bigShare - drvShare;
    var big = [T * bigShare / 100], drv = [], oth = [];
    var T0 = T * 0.8;   // total grows 25 % over the two years, almost all in the driver
    var drv0 = clean(T * drvShare / 100 - T * 0.15), oth0 = clean(T0 - T * bigShare / 100 - drv0);
    if (!(drv0 > 0) || !(oth0 > 0)) { return null; }
    var drvMid = clean(Math.round((drv0 + T * drvShare / 100) / 2 / 5) * 5), bigVal = clean(T * bigShare / 100), othVal = clean(T * othShare / 100);
    var othMid = clean(Math.round((oth0 + othVal) / 2));
    var bigSeries = [bigVal, bigVal, bigVal], drvSeries = [drv0, drvMid, clean(T * drvShare / 100)], othSeries = [oth0, othMid, othVal];
    // the first column must sum to T0, so adjust other to absorb rounding
    othSeries[0] = clean(T0 - bigVal - drv0);
    if (!(othSeries[0] > 0)) { return null; }
    var order = shuffle(rng, [0, 1, 2]), all = [{ name: names[0], values: bigSeries }, { name: names[1], values: drvSeries }, { name: names[2], values: othSeries }];
    return { exhibit: { kind: 'stacked', title: set.what + ', ' + years[0] + '-' + years[2], unit: set.unit, cats: years, series: order.map(function (j) { return all[j]; }), source: SOURCE },
      data: { shape: 'stacked', big: names[0], driver: names[1], other: names[2] } };
  }

  /* S4: waterfall: start, signed steps, end. One big negative step. */
  function buildWaterfall(rng, L) {
    var set = pick(rng, WF_SETS), S = pick(rng, [100, 200, 400]), k = ri(rng, 3, 4), i;
    var pos = shuffle(rng, set.pos.slice()), neg = shuffle(rng, set.neg.slice());
    var bigNeg = -clean(S * pick(rng, [0.2, 0.25, 0.3]));
    var steps = [{ name: neg[0], v: bigNeg }];
    var small = [ri(rng, 1, 3) * S / 20, -ri(rng, 1, 2) * S / 20, ri(rng, 1, 3) * S / 20];
    for (i = 0; i < k - 1; i++) { steps.push({ name: i % 2 === 0 ? pos[i >> 1] : neg[1], v: clean(Math.abs(small[i]) * (i % 2 === 0 ? 1 : -1)) }); }
    var seen = {};
    for (i = 0; i < steps.length; i++) { if (seen[steps[i].name]) { return null; } seen[steps[i].name] = 1; }
    steps = shuffle(rng, steps);
    var end = S, cats = [set.start], vals = [S];
    steps.forEach(function (s) { end = clean(end + s.v); cats.push(s.name); vals.push(s.v); });
    cats.push(set.end); vals.push(end);
    return { exhibit: { kind: 'waterfall', title: set.what + ', ' + set.start.replace('Profit ', '') + ' to ' + set.end.replace('Profit ', ''), unit: set.unit, cats: cats,
      series: [{ name: set.what, values: vals }], source: SOURCE }, data: { shape: 'waterfall', start: S, end: end, bigNeg: neg[0], steps: steps } };
  }

  // ---- item kinds --------------------------------------------------------------------------------
  function readValue(rng, L) {
    var b = L <= 2 ? pick(rng, [buildCats, buildTime]) : pick(rng, [buildStacked, buildWaterfall, buildTime]);
    var s = b(rng, L);
    if (!s) { return null; }
    var ex = s.exhibit, ci = ri(rng, 0, ex.cats.length - 1), si = ri(rng, 0, ex.series.length - 1);
    if (s.data.shape === 'waterfall') { ci = ex.cats.length - 1; si = 0; }
    var v = ex.series[si].values[ci], what = ex.series[si].name;
    var prompt = 'Exhibit: ' + ex.title + '. ' + (s.data.shape === 'waterfall' ? 'What is ' + ex.cats[ci] + '?'
      : 'What was ' + (ex.series.length > 1 || s.data.shape === 'stacked' ? what + ' in ' : '') + ex.cats[ci] + (ex.series.length > 1 || s.data.shape === 'stacked' ? '' : '') + '?');
    if (s.data.shape === 'cats') { prompt = 'Exhibit: ' + ex.title + '. What is the value for ' + ex.cats[ci] + '?'; }
    return { params: { shape: s.data.shape, ci: ci, si: si, value: v }, exhibit: ex, prompt: prompt, answer: v, unit: ex.unit, any_digits: true,
      unit_hint: 'read it off the exhibit', tags: TAGS,
      solution: ['Find ' + (s.data.shape === 'stacked' ? what + ' and ' : '') + ex.cats[ci] + ' on the exhibit and read the label: ' + n1(v) + ' ' + ex.unit + '.'],
      sowhat: 'Always read the title, the unit (' + ex.unit + ') and the source before the numbers: ' + ex.cats[ci] + ' is ' + n1(v) + ' ' + ex.unit + '.' };
  }

  function derived(rng, L) {
    var kinds = L <= 2 ? ['share', 'growth'] : (L === 3 ? ['share', 'growth', 'margin', 'drag'] : ['growth', 'margin', 'drag', 'cagr', 'mix']);
    var kind = pick(rng, kinds), s, ex, d;
    if (kind === 'share') {
      s = buildCats(rng, L); ex = s.exhibit; var ci = ri(rng, 0, ex.cats.length - 1), vals = ex.series[0].values;
      var tot = vals.reduce(function (a, b) { return a + b; }, 0), v = vals[ci], ans = clean(100 * v / tot);
      return { params: { shape: 'cats', subkind: 'share', ci: ci, value: v, total: tot }, exhibit: ex,
        prompt: 'Exhibit: ' + ex.title + '. What share of the total is ' + ex.cats[ci] + '?', answer: ans, unit: '%', unit_hint: 'share of the total, in %', tags: TAGS,
        solution: ['Total = ' + vals.map(n1).join(' + ') + ' = ' + n1(tot) + ' ' + ex.unit + '.', 'Share = ' + n1(v) + ' ÷ ' + n1(tot) + ' ' + ex.unit + ' = ' + n1(ans) + '%.'],
        sowhat: ex.cats[ci] + ' is ' + n1(ans) + '% of the ' + n1(tot) + ' ' + ex.unit + ' total: the share, not the absolute value, tells you how much it matters.' };
    }
    if (kind === 'growth' || kind === 'cagr') {
      s = buildTime(rng, L); if (!s) { return null; } ex = s.exhibit; var si = ri(rng, 0, 1), vv = ex.series[si].values, n = vv.length;
      var a0 = vv[0], a1 = vv[n - 1];
      if (kind === 'growth') {
        var g = clean(100 * (a1 / a0 - 1));
        return { params: { shape: 'time', subkind: 'growth', si: si, from: a0, to: a1 }, exhibit: ex,
          prompt: 'Exhibit: ' + ex.title + '. By what % did ' + ex.series[si].name + ' grow from ' + ex.cats[0] + ' to ' + ex.cats[n - 1] + '?', answer: g, unit: '%',
          unit_hint: 'total growth over the period, in %', tags: TAGS,
          solution: ['Change = ' + n1(a1) + ' − ' + n1(a0) + ' = ' + n1(clean(a1 - a0)) + ' ' + ex.unit + '.', 'Growth = ' + n1(clean(a1 - a0)) + ' ÷ ' + n1(a0) + ' ' + ex.unit + ' (the starting value) = ' + n1(g) + '%.'],
          sowhat: ex.series[si].name + ' grew ' + n1(g) + '% over the period; compare it with the other line before you draw any conclusion.' };
      }
      var yrs = n - 1, rate = clean((Math.pow(a1 / a0, 1 / yrs) - 1) * 100);
      return { params: { shape: 'time', subkind: 'cagr', si: si, from: a0, to: a1, years: yrs }, exhibit: ex,
        prompt: 'Exhibit: ' + ex.title + '. What was the average yearly growth (CAGR) of ' + ex.series[si].name + ' from ' + ex.cats[0] + ' to ' + ex.cats[n - 1] + '?', answer: rate, unit: '%',
        unit_hint: 'per year, in %; approximate is fine', tags: TAGS, tolerance: 0.08,
        solution: ['Total growth = ' + n1(a1) + ' ÷ ' + n1(a0) + ' = ×' + n1(clean(a1 / a0)) + ' over ' + yrs + ' years.', 'CAGR (compound annual growth rate) = ' + yrs + 'th root of ×' + n1(clean(a1 / a0)) + ' − 1 ≈ ' + n1(rate) + '% a year.'],
        sowhat: 'About ' + n1(rate) + '% a year; averaging the growth over years never means the same percent every year, so say "about" and name the period.' };
    }
    if (kind === 'margin') {
      s = buildTime(rng, L); if (!s) { return null; } ex = s.exhibit; var last = ex.cats.length - 1, R = ex.series[0].values[last], Cc = ex.series[1].values[last], m = clean(100 * (R - Cc) / R);
      return { params: { shape: 'time', subkind: 'margin', rev: R, cost: Cc, ci: last }, exhibit: ex,
        prompt: 'Exhibit: ' + ex.title + '. What was the margin (profit as a % of ' + ex.series[0].name.toLowerCase() + ') in ' + ex.cats[last] + '?', answer: m, unit: '%',
        unit_hint: '(' + ex.series[0].name.toLowerCase() + ' − ' + ex.series[1].name.toLowerCase() + ') ÷ ' + ex.series[0].name.toLowerCase(), tags: TAGS,
        solution: ['Profit = ' + n1(R) + ' − ' + n1(Cc) + ' = ' + n1(clean(R - Cc)) + ' ' + ex.unit + '.', 'Margin = ' + n1(clean(R - Cc)) + ' ÷ ' + n1(R) + ' ' + ex.unit + ' (the ' + ex.series[0].name.toLowerCase() + ') = ' + n1(m) + '%.'],
        sowhat: 'Margin ' + n1(m) + '% in ' + ex.cats[last] + ': every ' + ex.unit.replace('€m', '€1') + ' of ' + ex.series[0].name.toLowerCase() + ' leaves ' + n1(m) + ' cents of profit; it is the profit, not the revenue, that the client keeps.' };
    }
    if (kind === 'mix') {
      s = buildStacked(rng, L); if (!s) { return null; } ex = s.exhibit; var last2 = 2, tot2 = 0, tot0 = 0, j;
      for (j = 0; j < ex.series.length; j++) { tot2 += ex.series[j].values[last2]; tot0 += ex.series[j].values[0]; }
      var dj = 0; ex.series.forEach(function (x, k) { if (x.name === s.data.driver) { dj = k; } });
      var dDelta = clean(ex.series[dj].values[last2] - ex.series[dj].values[0]), share = clean(100 * dDelta / (tot2 - tot0));
      return { params: { shape: 'stacked', subkind: 'mix', seg: s.data.driver, delta: dDelta, total_delta: clean(tot2 - tot0) }, exhibit: ex,
        prompt: 'Exhibit: ' + ex.title + '. What % of the total growth from ' + ex.cats[0] + ' to ' + ex.cats[last2] + ' comes from ' + s.data.driver + '?', answer: share, unit: '%',
        unit_hint: "the segment's growth as a % of the total growth", tags: TAGS,
        solution: ['Total ' + ex.cats[0] + ' = ' + n1(tot0) + ' ' + ex.unit + ', total ' + ex.cats[last2] + ' = ' + n1(tot2) + ' ' + ex.unit + ', so total growth = ' + n1(clean(tot2 - tot0)) + ' ' + ex.unit + '.',
          s.data.driver + ' grew by ' + n1(dDelta) + ' ' + ex.unit + '. Share of growth = ' + n1(dDelta) + ' ÷ ' + n1(clean(tot2 - tot0)) + ' = ' + n1(share) + '%.'],
        sowhat: s.data.driver + ' delivers ' + n1(share) + '% of the growth: growth is not spread evenly, so look at where it comes from, not only at the total.' };
    }
    // drag: the biggest negative step of a waterfall as a % of the starting value
    s = buildWaterfall(rng, L); if (!s) { return null; } ex = s.exhibit;
    var big = clean(Math.abs(Math.min.apply(null, s.data.steps.map(function (x) { return x.v; })))), pc = clean(100 * big / s.data.start);
    return { params: { shape: 'waterfall', subkind: 'drag', big: big, start: s.data.start }, exhibit: ex,
      prompt: 'Exhibit: ' + ex.title + '. The biggest negative step equals what % of the starting ' + ex.cats[0].toLowerCase() + '?', answer: pc, unit: '%',
      unit_hint: 'size of the biggest drop ÷ the start value', tags: TAGS,
      solution: ['Biggest drop = ' + s.data.bigNeg + ' at −' + n1(big) + ' ' + ex.unit + '; start = ' + n1(s.data.start) + ' ' + ex.unit + '.', 'Share = ' + n1(big) + ' ÷ ' + n1(s.data.start) + ' = ' + n1(pc) + '%.'],
      sowhat: 'The single biggest drag costs ' + n1(pc) + '% of the starting profit; that is where an improvement plan starts.' };
  }

  // ---- insight (choose the key message) -------------------------------------------------------------
  function insightOptions(rng, correct, irrelevant, misread, overclaim, whys) {
    var o = C.setupOptions(rng, correct, [
      { text: irrelevant, error: 'insight', why: whys.irrelevant },
      { text: misread, error: 'misread', why: whys.misread },
      { text: overclaim, error: 'insight', why: whys.overclaim }]);
    return o;
  }

  function insight(rng, L) {
    var b = pick(rng, L <= 1 ? [buildCats, buildTime] : [buildCats, buildTime, buildStacked, buildWaterfall]), s = b(rng, L), ex, o, ct, ir, mr, oc, why, p;
    if (!s) { return null; }
    ex = s.exhibit;
    if (s.data.shape === 'cats') {
      var vals = ex.series[0].values, tot = vals.reduce(function (a, c) { return a + c; }, 0), pairs = vals.map(function (v, i) { return { c: ex.cats[i], v: v }; });
      pairs.sort(function (a, c) { return c.v - a.v; });
      var top = pairs[0], sec = pairs[1], small = pairs[pairs.length - 1], sh = clean(100 * top.v / tot);
      ct = top.c + ' is ' + n1(sh) + '% of the total, far ahead of ' + sec.c + ' (' + n1(clean(100 * sec.v / tot)) + '%): the result depends mostly on ' + top.c + '.';
      ir = small.c + ' is the smallest item, at ' + n1(small.v) + ' ' + ex.unit + '.';
      mr = sec.c + ' is the largest item, at ' + n1(sec.v) + ' ' + ex.unit + '.';
      oc = top.c + ' dominates, so the client can ignore the other items.';
      why = { irrelevant: 'True, but a small item is not the message; the concentration in ' + top.c + ' is.', misread: 'Misread: ' + top.c + ' (' + n1(top.v) + ' ' + ex.unit + ') is larger than ' + sec.c + ' (' + n1(sec.v) + ' ' + ex.unit + ').', overclaim: 'Over-claim: the exhibit shows size, not that the others do not matter; they are still ' + n1(clean(100 - sh)) + '% of the total.' };
      p = { shape: 'cats', top: top.c, second: sec.c, share: sh };
    } else if (s.data.shape === 'time') {
      var n = ex.cats.length, r = ex.series[0].values, c = ex.series[1].values, rg = Math.round(100 * (r[n - 1] / r[0] - 1)), cg = Math.round(100 * (c[n - 1] / c[0] - 1));
      var m0 = Math.round(100 * (r[0] - c[0]) / r[0]), m1 = Math.round(100 * (r[n - 1] - c[n - 1]) / r[n - 1]), sq = m1 < m0;
      var fast = sq ? ex.series[1].name.toLowerCase() : ex.series[0].name.toLowerCase(), slow = sq ? ex.series[0].name.toLowerCase() : ex.series[1].name.toLowerCase();
      ct = (sq ? ex.series[1].name : ex.series[0].name) + ' grew faster than ' + slow.replace(/^./, function (x) { return x; }) + ' (+' + (sq ? cg : rg) + '% vs +' + (sq ? rg : cg) + '%), so the margin ' + (sq ? 'fell from ' + m0 + '% to ' + m1 + '%' : 'rose from ' + m0 + '% to ' + m1 + '%') + '.';
      ir = 'Both ' + ex.series[0].name.toLowerCase() + ' and ' + ex.series[1].name.toLowerCase() + ' are higher in ' + ex.cats[n - 1] + ' than in ' + ex.cats[0] + '.';
      mr = 'The margin ' + (sq ? 'improved' : 'worsened') + ' because ' + ex.series[0].name.toLowerCase() + ' kept growing.';
      oc = 'At this pace, ' + (sq ? ex.series[1].name.toLowerCase() + ' will overtake ' + ex.series[0].name.toLowerCase() + ' within two years' : ex.series[0].name.toLowerCase() + ' will double by 2030') + '.';
      why = { irrelevant: 'True, but both lines rise in any growing business; the message is the gap in speed between them.', misread: 'Misread: the margin moved from ' + m0 + '% to ' + m1 + '%, the other way round.', overclaim: 'Over-claim: that extrapolates a few years of data into a forecast the exhibit does not support.' };
      p = { shape: 'time', rev_growth: rg, cost_growth: cg, m0: m0, m1: m1, squeeze: sq, fast: fast };
    } else if (s.data.shape === 'stacked') {
      var tot0 = 0, tot2 = 0, byName = {};
      ex.series.forEach(function (x) { byName[x.name] = x.values; tot0 += x.values[0]; tot2 += x.values[2]; });
      var drvD = clean(byName[s.data.driver][2] - byName[s.data.driver][0]), totD = clean(tot2 - tot0), shd = Math.round(100 * drvD / totD);
      ct = s.data.driver + ' delivers ' + shd + '% of the growth (+' + n1(drvD) + ' of +' + n1(totD) + ' ' + ex.unit + '); ' + s.data.big + ' did not grow.';
      ir = s.data.big + ' is still the largest segment, at ' + n1(byName[s.data.big][2]) + ' ' + ex.unit + ' in ' + ex.cats[2] + '.';
      mr = s.data.big + ' is driving the growth.';
      oc = s.data.driver + ' will overtake ' + s.data.big + ' next year.';
      why = { irrelevant: 'True, but the question is where the growth comes from; the biggest segment is not it.', misread: 'Misread: ' + s.data.big + ' is flat at ' + n1(byName[s.data.big][0]) + ' ' + ex.unit + '.', overclaim: 'Over-claim: ' + s.data.driver + ' is at ' + n1(byName[s.data.driver][2]) + ' vs ' + n1(byName[s.data.big][2]) + ' ' + ex.unit + '; a forecast needs more than one trend line.' };
      p = { shape: 'stacked', driver: s.data.driver, big: s.data.big, share: shd };
    } else {
      var st = s.data.steps.slice().sort(function (a, c) { return a.v - c.v; }), worst = st[0], bestPos = st.filter(function (x) { return x.v > 0; }).pop();
      var wpct = Math.round(100 * Math.abs(worst.v) / s.data.start);
      var otherNeg = st.filter(function (x) { return x.v < 0 && x !== worst; })[0];
      ct = worst.name + ' is the biggest drag (' + n1(worst.v) + ' ' + ex.unit + ', ' + wpct + '% of the start value); that is where the profit is lost.';
      ir = (bestPos ? bestPos.name + ' adds ' + n1(bestPos.v) + ' ' + ex.unit + '.' : 'The profit changed from ' + n1(s.data.start) + ' to ' + n1(s.data.end) + ' ' + ex.unit + '.');
      mr = (otherNeg ? otherNeg.name : bestPos.name) + ' is the biggest drag.';
      oc = 'Fixing ' + worst.name.toLowerCase() + ' alone would more than double the profit.';
      why = { irrelevant: 'True, but a small positive step is not the message; the drag is.', misread: 'Misread: ' + worst.name + ' (' + n1(worst.v) + ') is bigger than that step.', overclaim: 'Over-claim: recovering ' + n1(Math.abs(worst.v)) + ' ' + ex.unit + ' on a ' + n1(s.data.start) + ' ' + ex.unit + ' start would not double profit (and it assumes it can be fully recovered).' };
      p = { shape: 'waterfall', worst: worst.name, worst_v: worst.v, start: s.data.start };
    }
    o = insightOptions(rng, ct, ir, mr, oc, why);
    return { params: p, exhibit: ex, prompt: 'Exhibit: ' + ex.title + '. Which statement is the most important insight for the client?', answer: o.correct + 1, unit: '', any_digits: true, choice_only: true,
      answer_text: ct, unit_mode: 'given', unit_hint: 'tap the best statement', tags: ['insight', 'misread'], setup: o,
      solution: ['Test each statement: is it true, is it the key message, is it supported by the data? Right one: ' + ct],
      sowhat: 'A good insight is true, important for the client and supported by the exhibit; a true detail is not yet an insight.' };
  }

  var GEN = { read_value: readValue, derived: derived, insight: insight };
  function kindsFor(L) {
    if (L === 1) { return ['read_value', 'read_value', 'derived', 'insight']; }
    if (L === 2) { return ['read_value', 'derived', 'derived', 'insight']; }
    if (L === 3) { return ['read_value', 'derived', 'derived', 'insight', 'insight']; }
    return ['derived', 'derived', 'derived', 'insight', 'insight'];
  }

  var levelNotes = [
    'Read one value off a simple bar or table, work out a share of a 100-total, or pick the key message from 4 statements. Interview level.',
    'Two lines or a bigger total: read a value, compute a share or a growth rate, pick the insight. Interview level.',
    'Stacked bars and waterfalls added; margins and shares of a clean total; insights where the biggest item is not the story. Interview level.',
    'Beyond typical interview level: five categories or years, CAGR, share of growth, bigger and less round totals; insights need two numbers each.',
    'Beyond typical interview level: the same, with less round numbers and the true-but-irrelevant distractors closer to the real message.'
  ];

  return {
    title: 'Exhibit Sprint', levelNotes: levelNotes, GEN: GEN, kindsFor: kindsFor,
    generate: C.makeGenerate('exhibit', GEN, kindsFor), mulberry32: C.mulberry32
  };
});
