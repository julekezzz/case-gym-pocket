/* Case Gym trainer, module A: Arithmetic Sprint.
 * generate(level 1..5, rng[, {kind}]) -> item. Node: module.exports; browser: window.GymGen.arithmetic.
 * Answers are exact functions of item.params (tests/test_generators.py recomputes them in Python).
 *
 * Calibration (spec/gym.md): L1-3 = interview level, clean numbers whose answers come out exact (<= 2 significant digits or a
 * known fraction). L4-5 = deliberate overtraining with SEMI-AWKWARD numbers: not round, but exact in <= 3 mental steps via a
 * split, a known fraction or a zero shift; answers <= 3 significant digits. No fully awkward numbers anywhere: every L4-5
 * item is built backwards from a clean answer. */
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
  function E(x) { return C.money(x, 'en', 'abbr', 1e3); }          // €840M, €4.4bn, €45k, €12
  function eur(x, style, min) { return C.money(x, 'en', style || 'word', min); }
  function U(isMoney) { return isMoney ? E : en; }                  // unit-aware formatter for solution steps
  var SIGN = { '+': '+', '-': '−' };

  // ---- split helpers shared by the worked solutions ----------------------------------------------------
  /* "€13.32m = €12m + €1.32m → €1m + €0.11m = €1.11m" for a split item (dividend D, divisor d, amounts shown by fmt). */
  function splitLines(sp, fmt) {
    var sg = SIGN[sp.op], x = clean(sp.a / sp.d), y = clean(sp.b / sp.d), z = clean(sp.op === '-' ? x - y : x + y);
    return [
      'Split ' + fmt(sp.D) + ' into two parts that divide easily: ' + fmt(sp.D) + ' = ' + fmt(sp.a) + ' ' + sg + ' ' + fmt(sp.b) + '.',
      'Divide each part by ' + en(sp.d) + ': ' + fmt(sp.a) + ' ÷ ' + en(sp.d) + ' = ' + fmt(x) + ' and ' + fmt(sp.b) + ' ÷ ' + en(sp.d) + ' = ' + fmt(y) + '.',
      'Put them back together: ' + fmt(x) + ' ' + sg + ' ' + fmt(y) + ' = ' + fmt(z) + '.'
    ];
  }
  /* The percentage building blocks of p: 17.5 -> [10, 5, 2.5]. Returns null if it needs more than 3. */
  function pctBlocks(p) {
    var left = clean(p), out = [], B = [50, 25, 20, 10, 5, 2.5, 1, 0.5, 0.25];
    for (var i = 0; i < B.length && left > 1e-9; i++) { while (left >= B[i] - 1e-9) { out.push(B[i]); left = clean(left - B[i]); } }
    return (left < 1e-9 && out.length <= 3) ? out : null;
  }
  /* Split a multiplier into leading digit + rest: 36 -> [30, 6]; 15 -> [10, 5]; 2.5 -> [2, 0.5]. */
  function splitFactor(b) {
    var s = C.sigSplit(b), digits = String(s[0]), lead = Number(digits.charAt(0)) * Math.pow(10, s[1] + digits.length - 1);
    lead = clean(lead);
    return [lead, clean(b - lead)];
  }

  // ---- × with zeros and units --------------------------------------------------------------
  var CONV_CTX = [['per month', 'a year', 12], ['a quarter', 'a year', 4]];
  function mult(rng, L) {
    var a, b, isMoney = false, ctx = null;
    if (L === 1) { a = ri(rng, 2, 9) * pow10(ri(rng, 1, 3)); b = ri(rng, 2, 9) * pow10(ri(rng, 0, 2)); }
    else if (L === 2) {
      if (C.chance(rng, 0.5)) { a = pick(rng, [1.5, 2.5, 3.5, 4.5, 2, 3, 4, 5, 6, 8]) * pick(rng, [1e5, 1e6]); b = 12; isMoney = true; ctx = 'month'; }
      else { a = ri(rng, 11, 99) * pow10(ri(rng, 2, 4)); b = ri(rng, 2, 9) * pow10(ri(rng, 0, 1)); }
    } else if (L === 3) {
      if (C.chance(rng, 0.5)) { a = clean(ri(rng, 11, 99) / 10 * 1e6); b = pick(rng, [12, 4, 20, 25, 50, 40, 5, 15]); isMoney = true; ctx = (b === 12) ? 'month' : null; }
      else { a = clean(ri(rng, 11, 99) / 10 * pick(rng, [1e5, 1e6])); b = pick(rng, [12, 15, 20, 25, 30, 40, 50, 60]); isMoney = C.chance(rng, 0.5); ctx = (b === 12 && isMoney) ? 'month' : null; }
    } else if (L === 4) {
      a = clean(ri(rng, 11, 99) / 10 * pick(rng, [1e6, 1e9])); b = pick(rng, [15, 25, 35, 45, 1.5, 2.5, 12, 18, 24, 36, 75, 0.15, 0.25]); isMoney = true;
    } else {
      a = clean(ri(rng, 11, 99) / 10 * pick(rng, [1e6, 1e8, 1e9])); b = pick(rng, [15, 25, 35, 45, 1.5, 2.5, 18, 24, 36, 48, 75, 125, 0.35, 0.45]); isMoney = true;
    }
    var f = U(isMoney), ans = clean(a * b), sa1 = C.sigSplit(a), sb1 = C.sigSplit(b), steps = [], prompt;
    if (ctx === 'month') { prompt = 'A product earns ' + eur(a, 'abbr', 1e3) + ' a month. What is that in a year?'; }
    else { prompt = (isMoney ? eur(a, L >= 4 ? 'abbr' : 'word') : en(a)) + ' × ' + en(b) + ' = ?'; }
    if (String(sb1[0]).length === 1) {
      steps.push('Digits and zeros apart: ' + f(a) + ' = ' + sa1[0] + ' × 10^' + sa1[1] + ' and ' + en(b) + ' = ' + sb1[0] + ' × 10^' + sb1[1] + '.');
      steps.push('Digits: ' + sa1[0] + ' × ' + sb1[0] + ' = ' + en(sa1[0] * sb1[0]) + '. Zeros: 10^' + sa1[1] + ' × 10^' + sb1[1] + ' = 10^' + (sa1[1] + sb1[1]) + '.');
      steps.push('So ' + en(sa1[0] * sb1[0]) + ' × 10^' + (sa1[1] + sb1[1]) + ' = ' + f(ans) + '.');
    } else {
      var sp = splitFactor(b), p1 = clean(a * sp[0]), p2 = clean(a * sp[1]);
      steps.push('Split the multiplier: ' + en(b) + ' = ' + en(sp[0]) + ' + ' + en(sp[1]) + '.');
      steps.push(f(a) + ' × ' + en(sp[0]) + ' = ' + f(p1) + ' and ' + f(a) + ' × ' + en(sp[1]) + ' = ' + f(p2) + '.');
      steps.push(f(p1) + ' + ' + f(p2) + ' = ' + f(ans) + '.');
    }
    var so = ctx === 'month'
      ? ('At ' + f(ans) + ' a year, a ' + E(100 * Math.round(ans / 1e6) * 1e6 > 0 ? clean(Math.round(ans / 1e6) * 2 * 1e6) : ans) + ' project would pay back (earn its money back) in about 2 years.')
      : ('In an interview you would say "' + f(ans) + '": the unit and the zeros are what gets lost, not the digits.');
    return {
      params: { a: a, b: b }, prompt: prompt, answer: ans, unit: isMoney ? '€' : '',
      unit_hint: 'type e.g. 144m, 2.4bn or the full number', tags: TAG_NUM, solution: steps, sowhat: so
    };
  }

  // ---- ÷ with zeros, small decimal divisors and per-unit margins -------------------------------------------
  var DEC_DIV = [0.1, 0.5, 0.2, 0.25, 0.05, 0.02];
  function div(rng, L) {
    var q, b, a, isMoney = false, steps, prompt, ans, so, sp = null, shiftNote = '';
    if (L === 1) {
      q = ri(rng, 2, 9) * pow10(ri(rng, 1, 3)); b = ri(rng, 2, 9); a = clean(q * b);
    } else if (L <= 3) {
      var mode = pick(rng, L === 2 ? ['dec', 'dec', 'whole'] : ['dec', 'margin', 'whole']);
      if (mode === 'dec') { b = pick(rng, DEC_DIV); q = ri(rng, 2, 9) * pick(rng, [1e6, 1e7, 1e8]) / (b < 0.1 ? 1 : 1); a = clean(q * b); }
      else if (mode === 'margin') { b = pick(rng, [0.1, 0.05, 0.2, 0.25, 0.5]); q = ri(rng, 2, 9) * pick(rng, [1e6, 1e7]); a = clean(q * b); }
      else { b = pick(rng, [4, 5, 6, 8, 15, 20, 25, 40]); q = ri(rng, 11, 99) * pow10(ri(rng, 4, 6)); a = clean(q * b); }
      isMoney = mode !== 'whole' || C.chance(rng, 0.5);
      if (mode === 'margin') {
        var price = pick(rng, [0.6, 0.7, 0.8, 1.2, 1.5, 2.5]), vc = clean(price - b);
        ans = clean(a / b);
        var f0 = E;
        prompt = 'Each unit sells for ' + eur(price, 'word') + ' and costs ' + eur(vc, 'word') + ' to make. Total profit is ' + eur(a, 'word') + '. How many units were sold?';
        steps = ['Profit per unit = price − cost = ' + E(price) + ' − ' + E(vc) + ' = ' + E(b) + '.',
          'Units = total profit ÷ profit per unit = ' + f0(a) + ' ÷ ' + E(b) + '.',
          'Dividing by ' + en(b) + ' is the same as multiplying by ' + en(clean(1 / b)) + ': ' + f0(a) + ' × ' + en(clean(1 / b)) + ' = ' + en(ans) + ' units' + (ans >= 1e6 ? ' (' + big(ans) + ')' : '') + '.'];
        so = 'At ' + E(b) + ' profit per unit, ' + f0(a) + ' of profit needs ' + big(ans) + ' units: that is the volume the plan has to deliver.';
        return { params: { a: a, b: b }, prompt: prompt, answer: ans, unit: '', unit_hint: 'type e.g. 400m or the full number', tags: ['setup', 'scale', 'arithmetic slip'], solution: steps, sowhat: so };
      }
    } else {
      // L4-5 semi-awkward: built backwards from a split quotient; plain answer field, the worked solution shows the split
      b = pick(rng, L === 4 ? [6, 7, 8, 15, 25, 0.07] : [6, 7, 8, 15, 25, 0.07, 0.06, 0.15]);
      var base = b === 0.07 ? 7 : (b === 0.06 ? 6 : (b === 0.15 ? 15 : b));
      sp = C.makeSplit(rng, base, { semi: true, eMin: 0, eMax: 1 });
      if (!sp) { return null; }
      isMoney = true;
      q = clean(sp.z); a = clean(sp.dividend * (base === b ? 1 : base * b / b * 1 * b / base * (b / b)));
      a = clean(sp.dividend * (base === b ? 1e6 : 1e9 * b / base));
    }
    var f = (L >= 4) ? function (x) { return '€' + en(clean(x / 1e6)) + 'm'; } : U(isMoney);
    ans = clean(a / b);
    var s1 = C.sigSplit(a), s2 = C.sigSplit(b), e = s1[1] - s2[1];
    if (L === 1) {
      steps = ['Digits and zeros apart: ' + en(a) + ' = ' + s1[0] + ' × 10^' + s1[1] + ' and ' + en(b) + ' = ' + s2[0] + '.',
        'Digits: ' + s1[0] + ' ÷ ' + s2[0] + ' = ' + en(clean(s1[0] / s2[0])) + '. Zeros: 10^' + s1[1] + '.', 'So ' + en(clean(s1[0] / s2[0])) + ' × 10^' + s1[1] + ' = ' + en(ans) + '.'];
      prompt = en(a) + ' ÷ ' + en(b) + ' = ?';
      so = 'Check by multiplying back: ' + en(ans) + ' × ' + en(b) + ' = ' + en(a) + '.';
    } else if (L <= 3) {
      var inv = clean(1 / b);
      if (b < 1) {
        steps = [en(b) + ' = 1 ÷ ' + en(inv) + ', so dividing by ' + en(b) + ' means multiplying by ' + en(inv) + '.',
          f(a) + ' × ' + en(inv) + ' = ' + f(ans) + '.'];
        so = 'Dividing by ' + en(b) + ' makes the result bigger: ' + f(a) + ' of money at ' + en(b) + ' per unit is ' + big(ans) + ' units.';
        prompt = (isMoney ? eur(a, 'word') : en(a)) + ' ÷ ' + en(b) + ' = ?';
      } else {
        steps = ['Digits and zeros apart: ' + f(a) + ' = ' + s1[0] + ' × 10^' + s1[1] + ' and ' + en(b) + ' = ' + s2[0] + ' × 10^' + s2[1] + '.',
          'Digits: ' + s1[0] + ' ÷ ' + s2[0] + ' = ' + en(clean(s1[0] / s2[0])) + '. Zeros: 10^' + s1[1] + ' ÷ 10^' + s2[1] + ' = 10^' + e + '.',
          'So ' + en(clean(s1[0] / s2[0])) + ' × 10^' + e + ' = ' + f(ans) + '.'];
        so = 'Check by multiplying back: ' + f(ans) + ' × ' + en(b) + ' = ' + f(a) + '.';
        prompt = (isMoney ? eur(a, 'word') : en(a)) + ' ÷ ' + en(b) + ' = ?';
      }
    } else {
      var shifted = (b !== base);
      var D2 = shifted ? clean(a / b * base) : a;     // the dividend after the zero shift (for 0.07: €840m ÷ 0.07 = €84,000m ÷ 7)
      var kk = D2 / sp.dividend, spx = { D: D2, d: base, op: sp.op, a: clean(sp.a * kk), b: clean(sp.b * kk) };
      steps = [];
      if (shifted) { steps.push('Shift the zeros so the divisor is a whole number: ' + f(a) + ' ÷ ' + en(b) + ' = ' + f(D2) + ' ÷ ' + en(base) + ' (both ×' + en(clean(base / b)) + ').'); }
      steps = steps.concat(splitLines(spx, f));
      prompt = f(a) + ' ÷ ' + en(b) + ' = ?';
      so = f(a) + ' split over ' + en(b) + ' gives ' + f(ans) + ': say the unit with it, as you would to an interviewer.';
    }
    return { params: { a: a, b: b }, prompt: prompt, answer: ans, unit: isMoney ? '€' : '', unit_hint: 'type e.g. 70m, 12bn or the full number', tags: TAG_NUM, solution: steps, sowhat: so };
  }

  // ---- "Split it": division training with fill-in fields (L1-3) ---------------------------------------------------
  function splitIt(rng, L) {
    if (L > 3) { return null; }
    var divs = L === 1 ? [6, 8, 15, 25] : (L === 2 ? [6, 7, 8, 15, 25] : [6, 7, 8, 15, 25, 0.07]);
    var b = pick(rng, divs), base = b === 0.07 ? 7 : b, unit = pick(rng, ['m', 'bn', 'm']);
    var sp = C.makeSplit(rng, base, { eMin: -1, eMax: 1 });
    if (!sp) { return null; }
    var scale = unit === 'bn' ? 1e9 : 1e6, factor = 1, shift = null, dividend = sp.dividend;
    if (b === 0.07) { factor = 10; dividend = clean(sp.dividend * factor / 100); shift = { factor: 100, shifted: clean(sp.dividend * factor) }; }
    var D = shift ? shift.shifted : dividend, k = shift ? factor : 1;
    var split = { dividend: dividend, divisor: b, D: D, d: base, op: sp.op, a: clean(sp.a * k), b: clean(sp.b * k), z: clean(sp.z * k),
      easy: sp.easy.map(function (e) { return { a: clean(e.a * k), op: e.op, b: clean(e.b * k) }; }), unit_text: '€' + unit, shift: shift, lang: 'en' };
    var zAns = clean(D / base), ans = clean(zAns * scale);
    var amt = '€' + en(dividend) + unit;
    var lines = splitLines({ D: D, d: base, op: split.op, a: split.a, b: split.b }, function (x) { return '€' + en(x) + unit; });
    if (shift) { lines.unshift('Shift the zeros: ' + amt + ' ÷ 0.07 = €' + en(D) + unit + ' ÷ 7 (multiply both by 100).'); }
    lines.push('Another easy split: ' + C.splitEasyText(split)[0] + ' ' + unit + '.');
    return {
      params: { dividend: dividend, divisor: b, mult: scale }, prompt: 'Split it: ' + amt + ' ÷ ' + en(b) + ' = ?', answer: ans, unit: '€',
      unit_hint: 'fill the fields', tolerance: 0.005, tags: ['arithmetic slip', 'scale', 'misread'], unit_mode: 'given', split: split,
      answer_text: '€' + en(zAns) + unit, solution: lines,
      sowhat: amt + ' over ' + en(b) + ' is €' + en(zAns) + unit + ' each: splitting a figure like this is how you keep the answer exact out loud.'
    };
  }

  // ---- % of ---------------------------------------------------------------------------------
  function pctOf(rng, L) {
    var p, x, ctx = pick(rng, ['segment', 'discount']), isMoney = true;
    if (L === 1) { p = pick(rng, [10, 20, 25, 50, 75]); x = ri(rng, 2, 9) * pow10(ri(rng, 2, 4)); isMoney = false; }
    else if (L === 2) { p = pick(rng, [5, 15, 30, 40, 60, 12.5]); x = ri(rng, 11, 99) * pow10(ri(rng, 2, 4)); isMoney = C.chance(rng, 0.5); }
    else if (L === 3) { p = pick(rng, [2.5, 7.5, 12.5, 15, 35, 45, 1, 3]); x = ri(rng, 2, 9) * pick(rng, [1e6, 1e8, 1e9]); }
    else {
      p = pick(rng, [17.5, 12.5, 7.5, 2.5, 22.5, 37.5, 1.5, 6.5]); x = clean(ri(rng, 11, 99) / 10 * pick(rng, [1e8, 1e9]));
      if (!pctBlocks(p)) { return null; }
    }
    var f = U(isMoney), ans = clean(p * x / 100), one = clean(x / 100), blocks = pctBlocks(p), steps = [], prompt;
    prompt = (L >= 3 || isMoney) ? 'A segment is ' + C.pct(p) + ' of a ' + eur(x, L >= 4 ? 'abbr' : 'word') + ' market. How big is the segment?' : C.pct(p) + ' of ' + en(x) + ' = ?';
    if (blocks && blocks.length > 1) {
      var tenth = clean(x / 10), vals = blocks.map(function (bk) { return clean(x * bk / 100); });
      steps.push(C.pct(p) + ' = ' + blocks.map(function (bk) { return C.pct(bk); }).join(' + ') + '.');
      steps.push('10% of ' + f(x) + ' = ' + f(tenth) + '; ' + blocks.map(function (bk, i) { return C.pct(bk) + ' = ' + f(vals[i]); }).join('; ') + '.');
      steps.push(vals.map(f).join(' + ') + ' = ' + f(ans) + '.');
    } else {
      steps.push('1% of ' + f(x) + ' = ' + f(one) + ' (drop two zeros).');
      steps.push(C.pct(p) + ' = ' + en(p) + ' × ' + f(one) + ' = ' + f(ans) + '.');
    }
    var tenthOfAns = clean(ans / 10);
    var so = L <= 2 ? ('A ' + C.pct(p) + ' share of ' + f(x) + ' is ' + f(ans) + ': if you could win a tenth of it, that is ' + f(tenthOfAns) + ' of revenue (the money customers pay you).')
      : ('The segment is worth ' + f(ans) + ' a year: winning a tenth of it would add ' + f(tenthOfAns) + ' of revenue, which is the size to compare with the cost of entering.');
    return {
      params: { p: p, x: x }, prompt: prompt, answer: ans, unit: isMoney ? '€' : '',
      unit_hint: 'type e.g. 3.6m or the full number', tags: TAG_PCT, solution: steps, sowhat: so
    };
  }

  // ---- % change -----------------------------------------------------------------------------
  function pctChange(rng, L) {
    var o, c, n;
    if (L === 1) { o = ri(rng, 2, 9) * pow10(ri(rng, 2, 3)); c = pick(rng, [10, 20, 25, 50, 100]); }
    else if (L === 2) { o = ri(rng, 2, 9) * 20 * pow10(ri(rng, 1, 3)); c = pick(rng, [-50, -25, -20, -10, 5, 15, 30, 40, 60]); }
    else if (L === 3) { o = ri(rng, 2, 9) * 20 * pow10(ri(rng, 2, 4)); c = pick(rng, [-40, -30, -25, -10, 12.5, 15, 35, 45, 60, 75, 80, 120, 150]); }
    else if (L === 4) { o = ri(rng, 1, 9) * 80 * pow10(ri(rng, 1, 3)); c = pick(rng, [12.5, 37.5, -12.5, 62.5, 7.5, -37.5, 87.5]); }
    else { o = ri(rng, 1, 9) * 40 * pow10(ri(rng, 1, 3)); c = pick(rng, [17.5, 22.5, 32.5, -17.5, 42.5, 2.5, -22.5, 27.5]); }
    n = clean(o * (1 + c / 100));
    if (C.sigDigits(n) > 4) { return null; }
    var f = (L >= 2 || C.chance(rng, 0.5)) ? E : en, money = f === E, d = clean(n - o), ans = clean(d / o * 100);
    var steps = ['Change = new − old = ' + f(n) + ' − ' + f(o) + ' = ' + f(d) + '.'];
    var frac = C.KNOWN_FRACTIONS.map(function (k) { return k; });
    var dd = C.sigSplit(d), oo = C.sigSplit(o);
    steps.push('Divide by the OLD value (the base): ' + f(d) + ' ÷ ' + f(o) + ' = ' + num(clean(d / o), 'en', 4) + ' = ' + num(ans, 'en', 3) + '%.');
    var so = (ans > 0 ? 'Revenue growing ' : 'Revenue falling ') + num(Math.abs(ans), 'en', 3) + '% means ' + f(Math.abs(d)) + ' ' + (ans > 0 ? 'more' : 'less') + ' per year; ' +
      (ans < 0 ? 'winning it back needs +' + num(clean((o / n - 1) * 100), 'en', 3) + '%, not +' + num(Math.abs(ans), 'en', 3) + '%.' : 'the next year starts from the higher base ' + f(n) + '.');
    var from = money ? 'Revenue moved from ' + E(o) + ' to ' + E(n) : 'From ' + en(o) + ' to ' + en(n);
    var body = { params: { old: o, 'new': n }, prompt: from + ': % change?', answer: ans, unit: '%',
      unit_hint: 'in %, negative for a fall (e.g. -20)', tags: TAG_PCT, solution: steps, sowhat: so };
    if (ans < 0) {   // a fall: the sign alone never decides it. Directed wording asks for the size; "% change?" accepts 25 and -25
      body.sign_free = true;
      if (C.chance(rng, 0.5)) {
        body.prompt = from + ': by what % did ' + (money ? 'revenue' : 'it') + ' fall?';
        body.unit_hint = 'in %, as a positive number (e.g. 20)';
        body.answer_text = 'a fall of ' + num(Math.abs(ans), 'en', 3) + '%';
      } else { body.unit_hint = 'in %: -20 and 20 both count for a fall'; }
    }
    return body;
  }

  // ---- fraction <-> % -----------------------------------------------------------------------
  var FR = { 1: [[1, 2], [1, 4], [3, 4], [1, 5], [1, 10]],
    2: [[1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 8], [1, 10], [1, 12], [3, 8], [2, 3], [5, 6]],
    3: [[1, 3], [1, 6], [1, 8], [1, 9], [1, 12], [3, 8], [2, 3], [5, 6], [3, 5], [1, 20]],
    4: [[5, 8], [7, 8], [5, 12], [7, 12], [1, 7], [2, 9], [4, 9], [5, 9]],
    5: [[5, 8], [7, 8], [5, 12], [7, 12], [1, 7], [2, 7], [2, 9], [4, 9], [5, 9], [3, 7]] };
  function fracToPct(rng, L) {
    var fr = pick(rng, FR[L]), n = fr[0], den = fr[1], ans = clean(n / den * 100), unitPct = clean(100 / den);
    var exact = clean(ans * 100) === ans * 100;
    var steps = ['1/' + den + ' = ' + num(unitPct, 'en', 3) + '%' + (exact || den === 3 || den === 6 || den === 9 || den === 12 || den === 7 ? ' (known by heart)' : '') + '.'];
    if (n !== 1) { steps.push(n + '/' + den + ' = ' + n + ' × ' + num(unitPct, 'en', 3) + '% = ' + num(ans, 'en', 3) + '%.'); }
    return {
      params: { num: n, den: den }, prompt: n + '/' + den + ' as a percentage = ?', answer: ans, unit: '%', exact_ok: true,
      unit_hint: 'in %, one decimal is enough', tolerance: 0.02, tags: ['arithmetic slip', 'misread'], solution: steps,
      sowhat: 'If ' + n + ' in every ' + den + ' customers buys, that is ' + num(ans, 'en', 3) + '% of them: the fraction form is quicker when you divide a market by hand.'
    };
  }
  var PDEN = { 1: [2, 4, 5, 10], 2: [2, 3, 4, 5, 6, 8, 10, 12], 3: [3, 6, 8, 9, 12], 4: [8, 12, 7, 9], 5: [8, 12, 7, 9] };
  function pctToFrac(rng, L) {
    var den = pick(rng, PDEN[L]), n = ri(rng, 1, den - 1), p = n / den * 100;
    if (L <= 3 && C.sigDigits(clean(p)) > 3 && [3, 6, 9, 12].indexOf(den) < 0) { return null; }
    var pr = clean(Math.round(p * 10) / 10);
    return {
      params: { p: p, den: den }, prompt: C.pct(pr) + (Math.abs(pr - p) > 1e-9 ? ' (rounded)' : '') + ' = ? / ' + den, answer: clean(p * den / 100), unit: '',
      unit_hint: 'the numerator', tags: ['arithmetic slip', 'misread'],
      solution: ['1/' + den + ' = ' + num(clean(100 / den), 'en', 3) + '%.', C.pct(pr) + ' ÷ ' + num(clean(100 / den), 'en', 3) + '% = ' + n + ', so ' + C.pct(pr) + ' ≈ ' + n + '/' + den + '.'],
      sowhat: C.pct(pr) + ' of a market is ' + n + ' parts out of ' + den + ': a fraction is quicker to apply to 640 than a percentage.'
    };
  }

  // ---- ratio -> % (fractions used inside an item): 50m / 400m = 1/8 = 12.5% ---------------------------------------
  function ratioPct(rng, L) {
    var fr = pick(rng, FR[Math.min(L, 5)]), n = fr[0], den = fr[1], k = ri(rng, 1, 9) * pow10(ri(rng, 6, 8)) / (den % 2 === 0 || den % 5 === 0 ? 1 : 1);
    var big_ = clean(den * ri(rng, 1, 9) * 1e7 / (L >= 4 ? 1 : 1)), small = clean(big_ / den * n);
    if (!isFinite(small) || small <= 0) { return null; }
    var ans = clean(small / big_ * 100);
    return {
      params: { a: small, b: big_ }, prompt: 'Our sales are ' + eur(small, 'word') + ' in a market of ' + eur(big_, 'word') + '. Market share?', answer: ans, unit: '%', exact_ok: true, tolerance: 0.02,
      unit_hint: 'in %', tags: ['% base', 'arithmetic slip', 'misread'],
      solution: [E(small) + ' ÷ ' + E(big_) + ' = ' + n + '/' + den + ' (divide both by ' + E(clean(big_ / den)) + ').',
        n + '/' + den + ' = ' + num(ans, 'en', 3) + '%.'],
      sowhat: 'A ' + num(ans, 'en', 3) + '% share of ' + E(big_) + ' means ' + E(small) + ' of sales: every extra point of share is worth ' + E(clean(big_ / 100)) + '.'
    };
  }

  // ---- reverse % ----------------------------------------------------------------------------
  var RP = { 1: [10, 25, 50, 100], 2: [20, 25, -20, -50, -25], 3: [5, 15, 30, 40, -10, -25, -40, 60],
    4: [21, 9, 12.5, -15, 60, -60, 25, 75], 5: [-35, 45, -12, 150, 8, 17, 21] };
  function reversePct(rng, L) {
    var p = pick(rng, RP[L]), before, what = pick(rng, ['price', 'revenue', 'units']);
    if (L <= 2) { before = ri(rng, 2, 9) * pow10(ri(rng, 1, 2)); }
    else if (L === 3) { before = ri(rng, 2, 9) * pow10(ri(rng, 3, 5)); }
    else { before = ri(rng, 1, 9) * (p === 12.5 ? 800 : 100) * pow10(ri(rng, 1, 4)); }
    if (L >= 4 && (p === 21 || p === 9)) { what = 'vat'; }
    var after = clean(before * (1 + p / 100)), isMoney = what !== 'units', f = U(isMoney);
    var sAfter = isMoney ? E(after) : en(after);
    var change = (p > 0 ? 'a ' + C.pct(p) + ' increase' : 'a ' + C.pct(-p) + ' decrease'), prompt;
    if (what === 'vat') { prompt = 'A price including ' + C.pct(p) + ' VAT (sales tax) is ' + sAfter + '. Price before VAT?'; }
    else if (what === 'price') { prompt = 'After ' + change + ', the price is ' + sAfter + '. Price before?'; }
    else if (what === 'revenue') { prompt = 'After ' + change + ', revenue is ' + sAfter + '. Revenue before?'; }
    else { prompt = 'After ' + change + ', unit sales are ' + sAfter + '. Unit sales before?'; }
    var pc = clean(100 + p), part = clean(after / pc), ans = clean(after / (1 + p / 100));
    return {
      params: { after: after, p: p }, prompt: prompt, answer: ans, unit: what === 'units' ? 'units' : '€',
      unit_hint: 'type the number', tags: TAG_PCT,
      solution: [
        'After ' + change + ', the new value is ' + en(pc) + '% of the old one.',
        en(pc) + '% ↔ ' + f(after) + ', so 1% = ' + f(after) + ' ÷ ' + en(pc) + ' = ' + f(part) + '.',
        '100% = 100 × ' + f(part) + ' = ' + f(ans) + '.'
      ],
      sowhat: 'Taking ' + C.pct(Math.abs(p)) + ' off ' + f(after) + ' directly would give ' + f(clean(after * (1 - p / 100))) + ', not ' + f(ans) + ': the percentage was applied to the OLD value, so the old value is what you are solving for.'
    };
  }

  // ---- weighted averages --------------------------------------------------------------------
  function splitShares(rng, k, step) {
    var units = 100 / step, cuts = [], w = [], prev = 0;
    for (var i = 1; i < units; i++) { cuts.push(i); }
    cuts = C.shuffle(rng, cuts).slice(0, k - 1).sort(function (x, y) { return x - y; });
    cuts.push(units);
    for (var j = 0; j < cuts.length; j++) { w.push((cuts[j] - prev) * step); prev = cuts[j]; }
    return w;
  }
  var MIN_MARGIN_GAP = 3;   // percentage points between any two segment margins in a blended-margin item
  function weightedAvg(rng, L) {
    var k = L <= 2 ? 2 : (L <= 4 ? 3 : 4), ctx = pick(rng, ['margin', 'price']), w, v = [], labels = ['A', 'B', 'C', 'D'];
    var counts = (L === 4);
    if (counts) { w = []; for (var i = 0; i < k; i++) { w.push(ri(rng, 1, 9) * 100); } }
    else { w = splitShares(rng, k, L === 1 ? 25 : (L <= 3 ? 10 : 5)); if (w.indexOf(0) >= 0) { return null; } }
    for (var j = 0; j < k; j++) {
      var cand, tries = 0, apart;
      do {   // equal segment values make the blend trivially equal to them: margins differ by 3+ points, prices must differ
        cand = ctx === 'margin' ? (L <= 3 ? ri(rng, 1, 9) * 5 : ri(rng, 4, 45)) : (L <= 3 ? ri(rng, 1, 10) * 10 : (L === 5 ? ri(rng, 25, 180) / 2 : ri(rng, 5, 60)));
        apart = v.every(function (x) { return Math.abs(x - cand) >= (ctx === 'margin' ? MIN_MARGIN_GAP : 1); });
        tries++;
      } while (!apart && tries < 200);
      if (!apart) { return null; }
      v.push(cand);
    }
    var sw = 0, swv = 0, parts = [];
    for (var m = 0; m < k; m++) { sw += w[m]; swv += w[m] * v[m]; }
    var ans = clean(swv / sw), uf = ctx === 'margin' ? function (x) { return num(x, 'en') + '%'; } : E;
    for (var n = 0; n < k; n++) {
      var val = ctx === 'margin' ? C.pct(v[n]) + ' margin' : eur(v[n]) + ' per unit';
      var wt = counts ? en(w[n]) + (ctx === 'margin' ? ' stores' : ' units') : C.pct(w[n]) + (ctx === 'margin' ? ' of revenue' : ' of units');
      parts.push('segment ' + labels[n] + ': ' + wt + ' at ' + val);
    }
    var q = ctx === 'margin' ? 'Blended margin (%)?' : 'Average price per unit?';
    if (counts && ctx === 'margin') { q = 'Average margin across all stores (%), assuming stores are equal in size?'; }
    var plain = clean(v.reduce(function (s, x) { return s + x; }, 0) / k);
    return {
      params: { weights: w, values: v }, prompt: parts.join('; ') + '. ' + q, answer: ans,
      unit: ctx === 'margin' ? '%' : '€', unit_hint: ctx === 'margin' ? 'in %' : 'in €', tags: ['% base', 'arithmetic slip', 'misread'],
      solution: [
        'Weight each value: ' + w.map(function (x, i2) { return en(x) + ' × ' + uf(v[i2]); }).join(' + ') + '.',
        'Weights times values add up to ' + (ctx === 'margin' ? en(clean(swv)) + ' (in % × weight)' : E(clean(swv)) + ' (€ × weight)') + '; the weights add up to ' + en(sw) + '.',
        'Divide by the total weight: ' + (ctx === 'margin' ? en(clean(swv)) + ' ÷ ' + en(sw) + ' = ' + num(ans, 'en', 3) + '%' : E(clean(swv)) + ' ÷ ' + en(sw) + ' = ' + E(ans)) + '.'
      ],
      sowhat: 'The blended figure is ' + uf(ans) + ', not the plain average ' + uf(plain) + ': the heavier segment pulls it, so a shift in the mix changes the total even if no segment changes.'
    };
  }

  // ---- rule of 72 ---------------------------------------------------------------------------
  function rule72(rng, L) {
    var mode = L <= 2 ? 'years' : pick(rng, ['years', 'rate']), x, times = 2;
    if (L <= 2) { x = pick(rng, [2, 3, 4, 6, 8, 9, 12]); }
    else if (L === 3) { x = pick(rng, [3, 4, 6, 8, 9, 12, 18, 24]); }
    else if (L === 4) { x = pick(rng, [3, 4, 6, 8, 9, 12]); times = pick(rng, [2, 4]); }
    else { x = pick(rng, [4, 6, 8, 9, 12, 18, 24]); times = pick(rng, [2, 4, 8]); }
    var verb = times === 2 ? 'double' : (times === 4 ? 'quadruple (×4)' : 'grow eightfold (×8)');
    var dbl = Math.round(Math.log(times) / Math.log(2)), ans = clean(72 / x * dbl), prompt;
    if (mode === 'years') { prompt = 'At ' + x + '% growth a year, roughly how many years for revenue to ' + verb + '? (rule of 72)'; }
    else { prompt = 'Revenue took ' + x + ' years to ' + verb + '. Roughly what annual growth rate? (rule of 72)'; }
    return {
      params: { mode: mode, x: x, times: times }, prompt: prompt, answer: ans, unit: mode === 'years' ? 'years' : '%',
      unit_hint: mode === 'years' ? 'in years' : 'in % per year', tolerance: 0.05, tags: ['arithmetic slip', 'misread'],
      solution: [
        'Rule of 72: doubling time (years) × growth rate (%) ≈ 72.',
        (mode === 'years' ? 'One doubling: 72 ÷ ' + x + '% = ' + num(clean(72 / x), 'en', 3) + ' years.' : 'One doubling in ' + x + ' years: 72 ÷ ' + x + ' years = ' + num(clean(72 / x), 'en', 3) + '% a year.'),
        times === 2 ? 'Answer ≈ ' + num(ans, 'en', 3) + (mode === 'years' ? ' years.' : '% a year.') : '×' + times + ' is ' + dbl + ' doublings: ' + (mode === 'years' ? dbl + ' × ' + num(clean(72 / x), 'en', 3) + ' years = ' + num(ans, 'en', 3) + ' years.' : 'each doubling takes ' + num(clean(x / dbl), 'en', 3) + ' years, so 72 ÷ ' + num(clean(x / dbl), 'en', 3) + ' years = ' + num(ans, 'en', 3) + '% a year.')
      ],
      sowhat: mode === 'years' ? ('At ' + x + '% a year, revenue ' + (times === 2 ? 'doubles' : 'multiplies ×' + times) + ' in about ' + num(ans, 'en', 3) + ' years: a plan that needs it sooner needs a higher growth rate.')
        : ('Getting there in ' + x + ' years needs about ' + num(ans, 'en', 3) + '% a year: compare that with what the market actually grows at.')
    };
  }

  // ---- compound growth ----------------------------------------------------------------------
  // [rate %, years, start bases that make the end value exact]; built backwards from a clean answer.
  var GROW_CLEAN = [[100, 2, [1, 2, 3, 5]], [100, 3, [1, 2, 3]], [50, 2, [4, 8, 12, 16, 20]], [20, 2, [25, 50]], [25, 2, [16, 32, 48, 64]], [40, 2, [25, 50]]];
  var GROW_SEMI = [[10, 2, [100, 200, 300, 400, 500, 600, 700, 800]], [20, 3, [125, 250, 375]], [50, 3, [8, 16, 24, 32]], [25, 3, [64, 128, 192]], [10, 3, [1000]], [5, 2, [400, 800]]];
  function growRow(rng, L) { return L <= 3 ? pick(rng, GROW_CLEAN) : pick(rng, GROW_CLEAN.concat(GROW_SEMI, GROW_SEMI)); }
  function growth(rng, L) {
    var row = growRow(rng, L), r = row[0], n = row[1], s = pick(rng, row[2]) * pow10(ri(rng, 5, 7));
    var ans = clean(s * Math.pow(1 + r / 100, n)), steps = [], v = s;
    steps.push('Growing ' + r + '% a year means × ' + num(1 + r / 100, 'en') + ' each year, ' + n + ' times.');
    for (var i = 1; i <= n; i++) { v = clean(v * (1 + r / 100)); steps.push('Year ' + i + ': ' + E(v) + (r === 100 ? ' (doubled)' : '') + '.'); }
    return {
      params: { start: s, rate: r, years: n },
      prompt: 'Revenue of ' + eur(s, L >= 4 ? 'abbr' : 'word') + ' grows ' + r + '% a year for ' + n + ' years. Revenue at the end?',
      answer: ans, unit: '€', unit_hint: 'type e.g. 2.6m', tolerance: 0.03, tags: ['arithmetic slip', 'scale', '% base'],
      solution: steps,
      sowhat: 'Compounding beats simple addition: ' + n + ' × ' + r + '% = ' + (n * r) + '% simple, but the true increase is ' + num((Math.pow(1 + r / 100, n) - 1) * 100, 'en', 3) + '%, so ' + E(s) + ' becomes ' + E(ans) + ', not ' + E(s * (1 + n * r / 100)) + '.'
    };
  }

  // ---- CAGR ---------------------------------------------------------------------------------
  function cagr(rng, L) {
    var row = growRow(rng, L), g = row[0], n = row[1], s = pick(rng, row[2]) * pow10(ri(rng, 5, 7));
    var e = clean(s * Math.pow(1 + g / 100, n)), ratio = e / s, ans = g;
    return {
      params: { start: s, end: e, years: n },
      prompt: 'Revenue went from ' + eur(s, 'abbr') + ' to ' + eur(e, 'abbr') + ' in ' + n + ' years. Average annual growth rate (CAGR: the constant yearly % that gets you there)?',
      answer: ans, unit: '%', unit_hint: 'in % per year', tolerance: 0.06, tags: ['% base', 'arithmetic slip', 'misread'],
      solution: [
        'Total change: ' + E(e) + ' ÷ ' + E(s) + ' = × ' + num(ratio, 'en', 4) + '.',
        'Which yearly factor, used ' + n + ' times, gives × ' + num(ratio, 'en', 4) + '? Try ' + num(1 + g / 100, 'en') + ': ' + num(1 + g / 100, 'en') + '^' + n + ' = ' + num(ratio, 'en', 4) + '.',
        'So the CAGR is ' + g + '% a year.'
      ],
      sowhat: 'Dividing the total growth by the number of years (' + num(clean((ratio - 1) * 100 / n), 'en', 3) + '%) overstates the yearly rate (' + g + '%), because growth compounds.'
    };
  }

  var GEN = {
    mult: mult, div: div, split_div: splitIt, pct_of: pctOf, pct_change: pctChange, frac_to_pct: fracToPct, pct_to_frac: pctToFrac, ratio_pct: ratioPct,
    reverse_pct: reversePct, weighted_avg: weightedAvg, rule72: rule72, growth: growth, cagr: cagr
  };
  /* What changes per level, in plain words (shown in the Levels view; checked against the code by tests). */
  var LEVEL_NOTES = [
    'Interview level. Clean numbers that come out exact: one digit times one digit with zeros (3,000 × 40), simple %, % change and the easy fractions (1/2, 1/4, 1/5, 1/10). Tidy zeros are your friend.',
    'Interview level. Two-digit numbers, ×12 from month to year, small decimal divisors (€40m ÷ 0.1), every common fraction as % (1/3, 1/6, 1/8, 1/12, 3/8, 2/3, 5/6), market share from two amounts, undoing a percentage, weighted averages and the rule of 72. First "Split it" divisions (÷6, ÷7, ÷8, ÷15, ÷25).',
    'Interview level, the gate level. Millions with decimals in euros, per-unit margins ("price − cost = €0.10, so units = profit ÷ 0.10"), ÷0.07 with a zero shift, 7.5% and 12.5% of an amount, growth over several years and CAGR (the steady yearly growth rate). Answers still exact.',
    'Beyond typical interview level (deliberate overtraining; it never blocks a gate). Semi-awkward numbers: not round, but exact in three mental steps via a split (€4.62bn ÷ 7 = €4.2bn ÷ 7 + €0.42bn ÷ 7), percentage building blocks (17.5% = 10% + 5% + 2.5%) or a zero shift (€840m ÷ 0.07). Plain answer field.',
    'Beyond typical interview level (overtraining, never a gate). The same semi-awkward kinds with more digits and more steps (three-digit amounts, 22.5% or 37.5%, ÷0.06 and ÷0.15, longer growth chains). The exact answer is still reachable by a split, a known fraction or a zero shift.'
  ];
  function kindsFor(level) {
    var k = ['mult', 'div', 'pct_of', 'pct_change', 'frac_to_pct'];
    if (level >= 2) { k = k.concat(['pct_to_frac', 'ratio_pct', 'reverse_pct', 'weighted_avg', 'rule72']); }
    if (level >= 3) { k = k.concat(['growth', 'cagr']); }
    if (level >= 4) { k = k.concat(['div', 'pct_of']); }
    if (level <= 3 && level >= 1) { var n = Math.max(1, Math.round(k.length / 4)); for (var i = 0; i < n; i++) { k.push('split_div'); } }   // about 1 item in 5
    return k;
  }
  return {
    module: 'arithmetic', title: 'Arithmetic Sprint', kinds: Object.keys(GEN), kindsFor: kindsFor, levelNotes: LEVEL_NOTES,
    generate: C.makeGenerate('arithmetic', GEN, kindsFor), mulberry32: C.mulberry32
  };
});
