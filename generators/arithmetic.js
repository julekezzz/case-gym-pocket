/* Case Gym trainer, module A: Arithmetic Sprint.
 * generate(level 1..5, rng[, {kind}]) -> item. Node: module.exports; browser: window.GymGen.arithmetic.
 * Answers are exact functions of item.params (tests/test_generators.py recomputes them in Python). */
(function (root, factory) {
  var C = (typeof module === 'object' && module.exports) ? require('./common.js') : root.GymGen.common;
  var mod = factory(C);
  if (typeof module === 'object' && module.exports) { module.exports = mod; }
  else { root.GymGen = root.GymGen || {}; root.GymGen.arithmetic = mod; }
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  var ri = C.ri, pick = C.pick, clean = C.clean, num = C.num, pow10 = C.pow10;
  var TAG_NUM = ['scale', 'arithmetic slip', 'misread'];
  var TAG_PCT = ['% base', 'arithmetic slip', 'scale', 'misread'];

  function en(x) { return num(x, 'en'); }
  function big(x, style) { return C.scaled(x, 'en', style || 'word'); }
  function eur(x, style, min) { return C.money(x, 'en', style || 'word', min); }
  function zerosText(e) {
    if (e === 0) { return 'no shift'; }
    return 'shift the decimal point ' + Math.abs(e) + (Math.abs(e) === 1 ? ' place ' : ' places ') + (e > 0 ? 'right (×10^' + e + ')' : 'left (×10^' + e + ')');
  }

  // ---- × with zeros and units --------------------------------------------------------------
  function mult(rng, L) {
    var a, b, sa, sb, isMoney = false;
    if (L === 1) {
      a = ri(rng, 2, 9) * pow10(ri(rng, 1, 3)); b = ri(rng, 2, 9) * pow10(ri(rng, 0, 2));
      sa = en(a); sb = en(b);
    } else if (L === 2) {
      a = ri(rng, 11, 99) * pow10(ri(rng, 2, 4)); b = ri(rng, 2, 9) * pow10(ri(rng, 0, 1));
      sa = en(a); sb = en(b);
    } else if (L === 3) {
      a = clean(ri(rng, 11, 99) / 10 * 1e6); b = ri(rng, 12, 99);
      isMoney = C.chance(rng, 0.5);
      sa = isMoney ? eur(a) : big(a); sb = en(b);
    } else if (L === 4) {
      a = clean(ri(rng, 11, 99) / 10 * pick(rng, [1e6, 1e9]));
      b = pick(rng, [0.05, 0.07, 0.15, 0.25, 0.4, 1.5, 2.5, 350, 450, 1200, 2500]);
      isMoney = true; sa = eur(a, 'abbr'); sb = en(b);
    } else {
      a = clean(ri(rng, 101, 999) / 100 * pick(rng, [1e6, 1e8, 1e9]));
      b = pick(rng, [0.035, 0.012, 0.08, 0.65, 1.8, 24, 36, 480, 7500, 15000]);
      isMoney = true; sa = eur(a, 'abbr'); sb = en(b);
    }
    var ans = clean(a * b), sa1 = C.sigSplit(a), sb1 = C.sigSplit(b);
    var digits = sa1[0] * sb1[0], e = sa1[1] + sb1[1];
    return {
      params: { a: a, b: b }, prompt: sa + ' × ' + sb + ' = ?', answer: ans, unit: isMoney ? '€' : '',
      unit_hint: 'type e.g. 144m, 2.4bn or the full number', tags: TAG_NUM,
      solution: [
        'Split digits from zeros: ' + en(a) + ' = ' + sa1[0] + ' × 10^' + sa1[1] + ', ' + en(b) + ' = ' + sb1[0] + ' × 10^' + sb1[1] + '.',
        'Digits: ' + sa1[0] + ' × ' + sb1[0] + ' = ' + en(digits) + '.',
        'Zeros: 10^' + sa1[1] + ' × 10^' + sb1[1] + ' = 10^' + e + ', so ' + zerosText(e) + '.',
        'Answer: ' + en(ans) + (Math.abs(ans) >= 1e6 ? ' = ' + big(ans) : '') + '.'
      ],
      sowhat: 'Say the unit out loud with the number ("' + (Math.abs(ans) >= 1e6 ? big(ans) : en(ans)) + (isMoney ? ' euros' : '') + '"): most interview slips are a lost zero, not a wrong digit.'
    };
  }

  // ---- ÷ with zeros and decimals ------------------------------------------------------------
  function div(rng, L) {
    var q, b, isMoney = false, style = 'word';
    if (L === 1) { q = ri(rng, 2, 9) * pow10(ri(rng, 1, 3)); b = ri(rng, 2, 9) * pow10(ri(rng, 0, 1)); }
    else if (L === 2) { q = ri(rng, 2, 9) * pow10(ri(rng, 2, 4)); b = ri(rng, 11, 25); }
    else if (L === 3) { q = ri(rng, 11, 99) * pow10(ri(rng, 4, 6)); b = pick(rng, [4, 5, 6, 8, 12, 15, 20, 25, 40]); isMoney = true; }
    else if (L === 4) { q = ri(rng, 2, 9) * pow10(ri(rng, 8, 10)); b = pick(rng, [0.02, 0.04, 0.05, 0.07, 0.08, 0.25, 0.4, 1.5, 2.5]); isMoney = true; style = 'abbr'; }
    else { q = ri(rng, 11, 99) * pow10(ri(rng, 0, 2)); b = clean(ri(rng, 11, 99) / 10 * pick(rng, [1e6, 1e7])); isMoney = true; style = 'abbr'; }
    var a = clean(q * b);
    var sa = isMoney ? eur(a, style) : en(a);
    var sb = (L === 5) ? big(b) + ' people' : en(b);
    var ans = clean(a / b), s1 = C.sigSplit(a), s2 = C.sigSplit(b), e = s1[1] - s2[1];
    return {
      params: { a: a, b: b }, prompt: sa + ' ÷ ' + sb + ' = ?' + (L === 5 ? ' (per person)' : ''),
      answer: ans, unit: isMoney ? '€' : '', unit_hint: 'type e.g. 70m, 12bn or the full number', tags: TAG_NUM,
      solution: [
        'Split digits from zeros: ' + en(a) + ' = ' + s1[0] + ' × 10^' + s1[1] + ', ' + en(b) + ' = ' + s2[0] + ' × 10^' + s2[1] + '.',
        'Digits: ' + s1[0] + ' ÷ ' + s2[0] + ' = ' + en(clean(s1[0] / s2[0])) + '.',
        'Zeros: 10^' + s1[1] + ' ÷ 10^' + s2[1] + ' = 10^' + e + ', so ' + zerosText(e) + '.',
        'Answer: ' + en(ans) + (Math.abs(ans) >= 1e6 ? ' = ' + big(ans) : '') + '.'
      ],
      sowhat: (b < 1 ? 'Dividing by a number below 1 makes the result BIGGER: sanity-check the direction before you say it.'
        : 'Sanity check: ' + en(ans) + ' × ' + en(b) + ' should give back ' + en(a) + '.')
    };
  }

  // ---- % of ---------------------------------------------------------------------------------
  function pctOf(rng, L) {
    var p, x, sx;
    if (L === 1) { p = pick(rng, [10, 20, 25, 50, 75]); x = ri(rng, 2, 9) * pow10(ri(rng, 2, 4)); sx = en(x); }
    else if (L === 2) { p = pick(rng, [5, 15, 30, 40, 60, 12.5]); x = ri(rng, 11, 99) * pow10(ri(rng, 2, 4)); sx = en(x); }
    else if (L === 3) { p = ri(rng, 2, 95); x = clean(ri(rng, 11, 99) / 10 * 1e6); sx = big(x); }
    else if (L === 4) { p = pick(rng, [2.5, 0.5, 17.5, 7.5, 1.5, 33, 12.5, 4.5]); x = clean(ri(rng, 11, 99) / 10 * pick(rng, [1e6, 1e9])); sx = eur(x, 'abbr'); }
    else { p = pick(rng, [0.8, 3.75, 120, 250, 0.25, 6.5, 135, 2.4]); x = clean(ri(rng, 101, 999) / 100 * pick(rng, [1e6, 1e9])); sx = eur(x, 'abbr'); }
    var ans = clean(p * x / 100), one = clean(x / 100);
    return {
      params: { p: p, x: x }, prompt: C.pct(p) + ' of ' + sx + ' = ?', answer: ans, unit: L >= 4 ? '€' : '',
      unit_hint: 'type e.g. 3.6m or the full number', tags: TAG_PCT,
      solution: [
        '1% of ' + en(x) + ' = ' + en(one) + ' (drop two zeros).',
        C.pct(p) + ' = ' + en(p) + ' × ' + en(one) + ' = ' + en(ans) + (Math.abs(ans) >= 1e6 ? ' = ' + big(ans) : '') + '.'
      ],
      sowhat: 'Anchor on 10% and 1% (move the decimal point), then build the rest: ' + C.pct(p) + ' is quick from those blocks.'
    };
  }

  // ---- % change -----------------------------------------------------------------------------
  function pctChange(rng, L) {
    var o, c, n, so, sn;
    if (L === 1) { o = ri(rng, 2, 9) * pow10(ri(rng, 2, 3)); c = pick(rng, [10, 20, 25, 50, 100]); }
    else if (L === 2) { o = ri(rng, 2, 9) * pow10(ri(rng, 2, 4)); c = pick(rng, [-50, -25, -20, -10, 5, 15, 30, 40, 60]); }
    else if (L === 3) { o = ri(rng, 11, 99) * pow10(ri(rng, 2, 4)); c = ri(rng, -60, 150); if (c === 0) { c = 7; } }
    else if (L === 4) { o = ri(rng, 3, 9) * 1e5; c = pick(rng, [50, 75, 100, 150, 140, 125, 160]); }
    else { o = clean(ri(rng, 11, 49) / 10 * 1e9); c = ri(rng, -85, 300); if (Math.abs(c) < 3) { c = 12; } }
    n = clean(o * (1 + c / 100));
    if (L >= 4) { so = eur(o, 'abbr', 1e3); sn = eur(n, 'abbr', 1e3); }
    else { so = en(o); sn = en(n); }
    var ans = clean((n - o) / o * 100), d = clean(n - o);
    return {
      params: { old: o, 'new': n }, prompt: 'From ' + so + ' to ' + sn + ': % change?', answer: ans, unit: '%',
      unit_hint: 'in %, negative for a fall (e.g. -20)', tags: TAG_PCT,
      solution: [
        'Change = new − old = ' + en(n) + ' − ' + en(o) + ' = ' + en(d) + '.',
        'Divide by the OLD value (the base): ' + en(d) + ' ÷ ' + en(o) + ' = ' + num(ans / 100, 'en', 4) + ' = ' + num(ans, 'en', 2) + '%.'
      ],
      sowhat: 'Always divide by the starting value. A fall from 100 to 50 is −50%, but the rise back from 50 to 100 is +100%.'
    };
  }

  // ---- fraction <-> % -----------------------------------------------------------------------
  var FDEN = { 1: [2, 4, 5, 10], 2: [3, 8, 20, 25, 50], 3: [6, 8, 9, 12, 16, 40], 4: [7, 9, 11, 12, 15, 30], 5: [13, 14, 17, 19, 24, 60, 70] };
  function fracToPct(rng, L) {
    var den = pick(rng, FDEN[L]), n = ri(rng, 1, den - 1);
    if (L >= 4 && C.chance(rng, 0.3)) { n = ri(rng, den + 1, 2 * den - 1); }
    var ans = clean(n / den * 100), unitPct = clean(100 / den);
    return {
      params: { num: n, den: den }, prompt: n + '/' + den + ' as a percentage = ?', answer: ans, unit: '%',
      unit_hint: 'in %, one decimal is enough', tags: ['arithmetic slip', 'misread'],
      solution: [
        '1/' + den + ' = ' + num(unitPct, 'en', 2) + '%.',
        n + '/' + den + ' = ' + n + ' × ' + num(unitPct, 'en', 2) + '% = ' + num(ans, 'en', 2) + '%.'
      ],
      sowhat: 'Know 1/2 to 1/12 as percentages by heart (1/7 ≈ 14.3%, 1/8 = 12.5%, 1/9 ≈ 11.1%): it turns many divisions into lookups.'
    };
  }
  var PDEN = { 2: [4, 5, 10, 20], 3: [8, 20, 25], 4: [16, 40, 25], 5: [16, 40, 80, 125] };
  function pctToFrac(rng, L) {
    var den = pick(rng, PDEN[Math.max(2, L)]), n = ri(rng, 1, den - 1), p = clean(n / den * 100);
    return {
      params: { p: p, den: den }, prompt: C.pct(p) + ' = ? / ' + den, answer: clean(p * den / 100), unit: '',
      unit_hint: 'the numerator', tags: ['arithmetic slip', 'misread'],
      solution: [
        '1/' + den + ' = ' + num(100 / den, 'en', 3) + '%.',
        C.pct(p) + ' ÷ ' + num(100 / den, 'en', 3) + '% = ' + n + ', so ' + C.pct(p) + ' = ' + n + '/' + den + '.'
      ],
      sowhat: 'Fractions are faster than percentages for mental maths: 37.5% of 640 is 3/8 × 640 = 240.'
    };
  }

  // ---- reverse % ----------------------------------------------------------------------------
  var RP = { 1: [10, 25, 50, 100], 2: [20, 25, -20, -50, -25], 3: [5, 15, 30, 40, -10, -25, -40, 60],
    4: [21, 9, 12.5, -15, -30, 60, -60], 5: [-35, 8, 17, 45, -12, 21, 150] };
  function reversePct(rng, L) {
    var p = pick(rng, RP[L]), before, what = pick(rng, ['price', 'revenue', 'units']);
    if (L <= 2) { before = ri(rng, 2, 9) * pow10(ri(rng, 1, 2)); }
    else if (L === 3) { before = ri(rng, 2, 9) * pow10(ri(rng, 3, 5)); }
    else { before = ri(rng, 11, 99) * pow10(ri(rng, 3, 6)); }
    if (L >= 4 && (p === 21 || p === 9)) { what = 'vat'; }
    var after = clean(before * (1 + p / 100));
    var sAfter = (what === 'units') ? en(after) : eur(after, 'word');
    var change = (p > 0 ? 'a ' + C.pct(p) + ' increase' : 'a ' + C.pct(-p) + ' decrease');
    var prompt;
    if (what === 'vat') { prompt = 'A price including ' + C.pct(p) + ' VAT (sales tax) is ' + sAfter + '. Price before VAT?'; }
    else if (what === 'price') { prompt = 'After ' + change + ', the price is ' + sAfter + '. Price before?'; }
    else if (what === 'revenue') { prompt = 'After ' + change + ', revenue is ' + sAfter + '. Revenue before?'; }
    else { prompt = 'After ' + change + ', unit sales are ' + sAfter + '. Unit sales before?'; }
    var f = clean(1 + p / 100), ans = clean(after / f);
    return {
      params: { after: after, p: p }, prompt: prompt, answer: ans, unit: what === 'units' ? 'units' : '€',
      unit_hint: 'type the number', tags: TAG_PCT,
      solution: [
        'after = before × (1 ' + (p > 0 ? '+ ' : '− ') + C.pct(Math.abs(p)) + ') = before × ' + en(f) + '.',
        'So before = ' + en(after) + ' ÷ ' + en(f) + ' = ' + en(ans) + '.'
      ],
      sowhat: 'The trap is taking ' + C.pct(Math.abs(p)) + ' of the NEW number (that gives ' + en(clean(after * (1 - p / 100))) + '): the % was applied to the OLD base.'
    };
  }

  // ---- weighted averages --------------------------------------------------------------------
  function splitShares(rng, k, step) {
    // k positive shares (multiples of step) summing to 100: pick k-1 distinct cut points
    var units = 100 / step, cuts = [], w = [], prev = 0;
    for (var i = 1; i < units; i++) { cuts.push(i); }
    cuts = C.shuffle(rng, cuts).slice(0, k - 1).sort(function (x, y) { return x - y; });
    cuts.push(units);
    for (var j = 0; j < cuts.length; j++) { w.push((cuts[j] - prev) * step); prev = cuts[j]; }
    return w;
  }
  function weightedAvg(rng, L) {
    var k = L <= 2 ? 2 : (L <= 4 ? 3 : 4), ctx = pick(rng, ['margin', 'price']), w, v = [], labels = ['A', 'B', 'C', 'D'];
    var counts = (L === 4);
    if (counts) { w = []; for (var i = 0; i < k; i++) { w.push(ri(rng, 1, 9) * 100); } }
    else { w = splitShares(rng, k, L === 1 ? 25 : (L <= 3 ? 10 : 5)); if (w.indexOf(0) >= 0) { return null; } }
    for (var j = 0; j < k; j++) {
      if (ctx === 'margin') { v.push(L <= 2 ? ri(rng, 1, 9) * 5 : ri(rng, 4, 45)); }
      else { v.push(L <= 2 ? ri(rng, 1, 10) * 10 : (L === 5 ? ri(rng, 25, 180) / 2 : ri(rng, 5, 60))); }
    }
    var sw = 0, swv = 0, parts = [];
    for (var m = 0; m < k; m++) { sw += w[m]; swv += w[m] * v[m]; }
    var ans = clean(swv / sw);
    for (var n = 0; n < k; n++) {
      var val = ctx === 'margin' ? C.pct(v[n]) + ' margin' : eur(v[n]) + ' per unit';
      var wt = counts ? en(w[n]) + (ctx === 'margin' ? ' stores' : ' units') : C.pct(w[n]) + (ctx === 'margin' ? ' of revenue' : ' of units');
      parts.push('segment ' + labels[n] + ': ' + wt + ' at ' + val);
    }
    var q = ctx === 'margin' ? 'Blended margin (%)?' : 'Average price per unit?';
    if (counts && ctx === 'margin') { q = 'Average margin across all stores (%), assuming stores are equal in size?'; }
    return {
      params: { weights: w, values: v }, prompt: parts.join('; ') + '. ' + q, answer: ans,
      unit: ctx === 'margin' ? '%' : '€', unit_hint: ctx === 'margin' ? 'in %' : 'in €', tags: ['% base', 'arithmetic slip', 'misread'],
      solution: [
        'Multiply each value by its weight: ' + w.map(function (x, i2) { return en(x) + ' × ' + en(v[i2]); }).join(' + ') + ' = ' + en(clean(swv)) + '.',
        'Divide by the total weight ' + en(sw) + ': ' + en(clean(swv)) + ' ÷ ' + en(sw) + ' = ' + num(ans, 'en', 2) + '.'
      ],
      sowhat: 'The average sits closer to the heavier segment. A plain average of the values (' + num(clean(v.reduce(function (s, x) { return s + x; }, 0) / k), 'en', 2) + ') ignores the mix: mix shifts are a classic reason why margins move.'
    };
  }

  // ---- rule of 72 ---------------------------------------------------------------------------
  function rule72(rng, L) {
    var mode = L <= 2 ? 'years' : pick(rng, ['years', 'rate']), x, times = 2;
    if (L <= 2) { x = pick(rng, [2, 3, 4, 6, 8, 9, 12]); }
    else if (L === 3) { x = pick(rng, [3, 4, 6, 8, 9, 12, 18, 24]); }
    else if (L === 4) { x = pick(rng, [3, 4, 6, 8, 9, 12]); times = pick(rng, [2, 4]); }
    else { x = pick(rng, [5, 7, 9, 11, 14, 15, 16]); times = pick(rng, [2, 4, 8]); }
    var verb = times === 2 ? 'double' : (times === 4 ? 'quadruple (×4)' : 'grow eightfold (×8)');
    var dbl = Math.round(Math.log(times) / Math.log(2)), ans = clean(72 / x * dbl), prompt;
    if (mode === 'years') { prompt = 'At ' + x + '% growth a year, roughly how many years for revenue to ' + verb + '? (rule of 72)'; }
    else { prompt = 'Revenue took ' + x + ' years to ' + verb + '. Roughly what annual growth rate? (rule of 72)'; }
    return {
      params: { mode: mode, x: x, times: times }, prompt: prompt, answer: ans, unit: mode === 'years' ? 'years' : '%',
      unit_hint: mode === 'years' ? 'in years' : 'in % per year', tolerance: 0.05, tags: ['arithmetic slip', 'misread'],
      solution: [
        'Rule of 72: doubling time (years) × growth rate (%) ≈ 72.',
        (mode === 'years' ? 'One doubling: 72 ÷ ' + x + ' = ' + num(72 / x, 'en', 2) + ' years.' : 'One doubling in ' + x + ' years: 72 ÷ ' + x + ' = ' + num(72 / x, 'en', 2) + '% a year.'),
        times === 2 ? 'Answer ≈ ' + num(ans, 'en', 2) + '.' : '×' + times + ' is ' + dbl + ' doublings: ' + (mode === 'years' ? dbl + ' × ' + num(72 / x, 'en', 2) + ' = ' + num(ans, 'en', 2) + ' years.' : 'each doubling takes ' + num(x / dbl, 'en', 2) + ' years, so 72 ÷ ' + num(x / dbl, 'en', 2) + ' = ' + num(ans, 'en', 2) + '%.')
      ],
      sowhat: 'Rule of 72 is good to a few % for rates between about 2% and 20%: use it to sanity-check any growth story in seconds.'
    };
  }

  // ---- compound growth ----------------------------------------------------------------------
  function growth(rng, L) {
    var r, n, s;
    if (L <= 3) { r = pick(rng, [5, 10, 20]); n = ri(rng, 2, 3); s = ri(rng, 2, 9) * pow10(ri(rng, 6, 8)); }
    else if (L === 4) { r = pick(rng, [3, 5, 8, 10, 15]); n = ri(rng, 2, 5); s = ri(rng, 11, 99) * pow10(ri(rng, 5, 7)); }
    else {
      // combinations that are doable on paper or with the rule of 72 (r × n ≈ 72 or 144, or short horizons)
      var rn = pick(rng, [[7, 10], [8, 9], [9, 8], [12, 6], [6, 12], [4, 18], [8, 18], [12, 12], [15, 5], [6, 6], [3, 24]]);
      r = rn[0]; n = rn[1]; s = ri(rng, 11, 99) * pow10(ri(rng, 5, 8));
    }
    var ans = clean(s * Math.pow(1 + r / 100, n)), steps = [], v = s;
    if (n <= 4) {
      for (var i = 1; i <= n; i++) { v = clean(v * (1 + r / 100)); steps.push('Year ' + i + ': ' + big(v) + '.'); }
    } else {
      steps.push('Growth factor (1 + ' + r + '%)^' + n + ' = ' + num(Math.pow(1 + r / 100, n), 'en', 3) + ' (rule of 72: doubling every ≈' + num(72 / r, 'en', 1) + ' years).');
    }
    steps.push('Answer: ' + big(s) + ' × ' + num(Math.pow(1 + r / 100, n), 'en', 3) + ' ≈ ' + big(C.roundSig(ans, 3)) + '.');
    return {
      params: { start: s, rate: r, years: n },
      prompt: 'Revenue of ' + eur(s, L >= 4 ? 'abbr' : 'word') + ' grows ' + r + '% a year for ' + n + ' years. Revenue at the end?',
      answer: ans, unit: '€', unit_hint: 'type e.g. 2.6m', tolerance: 0.03, tags: ['arithmetic slip', 'scale', '% base'],
      solution: steps,
      sowhat: 'Compounding beats simple addition: ' + n + ' × ' + r + '% = ' + (n * r) + '% simple, but the true increase is ' + num((Math.pow(1 + r / 100, n) - 1) * 100, 'en', 1) + '%.'
    };
  }

  // ---- CAGR ---------------------------------------------------------------------------------
  function cagr(rng, L) {
    var g, n, s;
    if (L <= 3) { g = pick(rng, [10, 20]); n = ri(rng, 2, 3); s = ri(rng, 2, 9) * pow10(ri(rng, 6, 7)); }
    else if (L === 4) { g = pick(rng, [5, 8, 10, 12, 15]); n = ri(rng, 3, 5); s = ri(rng, 11, 99) * pow10(ri(rng, 5, 7)); }
    else { g = pick(rng, [3, 6, 7, 9, 12, 18, -5, -8]); n = ri(rng, 4, 10); s = ri(rng, 11, 99) * pow10(ri(rng, 5, 8)); }
    var e = C.roundSig(s * Math.pow(1 + g / 100, n), 2);
    var ratio = e / s, ans = clean((Math.pow(ratio, 1 / n) - 1) * 100);
    if (Math.abs(ans) < 0.5) { return null; }
    return {
      params: { start: s, end: e, years: n },
      prompt: 'Revenue went from ' + eur(s, 'abbr') + ' to ' + eur(e, 'abbr') + ' in ' + n + ' years. Average annual growth rate (CAGR: the constant yearly % that gets you there)?',
      answer: ans, unit: '%', unit_hint: 'in % per year', tolerance: 0.06, tags: ['% base', 'arithmetic slip', 'misread'],
      solution: [
        'Total change: ' + num(e, 'en') + ' ÷ ' + num(s, 'en') + ' = ×' + num(ratio, 'en', 3) + ' (' + num((ratio - 1) * 100, 'en', 1) + '% in total).',
        'Find r with (1 + r)^' + n + ' = ' + num(ratio, 'en', 3) + ': try a round rate and compound it (or use the rule of 72 if the total is near ×2).',
        'CAGR ≈ ' + num(ans, 'en', 1) + '% a year.'
      ],
      sowhat: 'Dividing the total growth by the number of years (' + num((ratio - 1) * 100 / n, 'en', 1) + '%) ' + (ratio > 1 ? 'overstates' : 'misstates') + ' the yearly rate, because growth compounds.'
    };
  }

  var GEN = {
    mult: mult, div: div, pct_of: pctOf, pct_change: pctChange, frac_to_pct: fracToPct, pct_to_frac: pctToFrac,
    reverse_pct: reversePct, weighted_avg: weightedAvg, rule72: rule72, growth: growth, cagr: cagr
  };
  /* What changes per level, in plain words (shown in the Levels view; checked against the code by tests). */
  var LEVEL_NOTES = [
    'Round numbers: one digit times one digit with a few zeros (3,000 × 40), plus simple %, % change and fraction to %. You can lean on tidy zeros.',
    'Two-digit numbers (45,000 × 6). Adds undoing a percentage to find the starting value, weighted averages and the rule of 72 (years for money to double).',
    'Millions with decimals (4.8 million × 36), sometimes in euros. Adds growth over several years and CAGR (the steady yearly growth rate that links a start and an end value).',
    'Euro amounts in millions or billions times awkward multipliers (0.15, 2.5, 1,200), written the way slides write them (€4.8bn). Fewer tidy shortcuts.',
    'Three-digit numbers times fiddly rates (€4.37bn × 0.035). Same kinds as level 4; the cause of slower answers is that rounding smartly is now required.'
  ];
  function kindsFor(level) {
    var k = ['mult', 'div', 'pct_of', 'pct_change', 'frac_to_pct'];
    if (level >= 2) { k = k.concat(['pct_to_frac', 'reverse_pct', 'weighted_avg', 'rule72']); }
    if (level >= 3) { k = k.concat(['growth', 'cagr']); }
    return k;
  }
  return {
    module: 'arithmetic', title: 'Arithmetic Sprint', kinds: Object.keys(GEN), kindsFor: kindsFor, levelNotes: LEVEL_NOTES,
    generate: C.makeGenerate('arithmetic', GEN, kindsFor), mulberry32: C.mulberry32
  };
});
