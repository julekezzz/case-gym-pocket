/* Case Gym trainer: shared helpers for the item generators.
 * Works in node (module.exports) and in the browser (window.GymGen.common).
 * No dependencies, no network. */
(function (root, factory) {
  var mod = factory();
  if (typeof module === 'object' && module.exports) { module.exports = mod; }
  else { root.GymGen = root.GymGen || {}; root.GymGen.common = mod; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---- seedable randomness -------------------------------------------------------------------
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randomSeed() { return Math.floor(Math.random() * 4294967296) >>> 0; }
  function ri(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function chance(rng, p) { return rng() < p; }
  function shuffle(rng, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function uid(rng) {
    var abc = '0123456789abcdefghijklmnopqrstuvwxyz', s = '';
    for (var i = 0; i < 10; i++) { s += abc.charAt(Math.floor(rng() * 36)); }
    return s;
  }

  // ---- numbers -------------------------------------------------------------------------------
  function clean(x) {
    if (typeof x !== 'number' || !isFinite(x) || x === 0) { return x; }
    return Number(x.toPrecision(12));
  }
  function pow10(k) { return clean(Math.pow(10, k)); }
  function roundSig(x, sig) {
    if (x === 0) { return 0; }
    var e = Math.floor(Math.log10(Math.abs(x))) - sig + 1;
    return clean(Math.round(x / Math.pow(10, e)) * Math.pow(10, e));
  }
  /* x = mant * 10^exp with mant an integer without trailing zeros (x must have <= 12 sig digits). */
  function sigSplit(x) {
    var exp = 0, m = clean(x);
    while (Math.abs(m - Math.round(m)) > 1e-9 * Math.max(1, Math.abs(m))) { m = clean(m * 10); exp -= 1; }
    m = Math.round(m);
    while (m !== 0 && m % 10 === 0) { m = m / 10; exp += 1; }
    return [m, exp];
  }

  // ---- formatting (en: 1,234.5  nl: 1.234,5) ---------------------------------------------------
  var EN = [[1e12, 'trillion', 'tn'], [1e9, 'billion', 'bn'], [1e6, 'million', 'M'], [1e3, 'thousand', 'k']];
  var NL = [[1e12, 'biljoen', 'biljoen'], [1e9, 'miljard', 'mld'], [1e6, 'miljoen', 'mln'], [1e3, 'duizend', 'duizend']];

  function trimNum(x, maxDec) {
    var s = clean(x).toFixed(maxDec === undefined ? 6 : maxDec);
    if (s.indexOf('.') >= 0) { s = s.replace(/0+$/, '').replace(/\.$/, ''); }
    if (s === '-0') { s = '0'; }
    return s;
  }
  function group(s, thou, dec) {
    var neg = s.charAt(0) === '-';
    if (neg) { s = s.slice(1); }
    var p = s.split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, thou);
    return (neg ? '-' : '') + p[0] + (p.length > 1 ? dec + p[1] : '');
  }
  function num(x, lang, maxDec) {
    var s = trimNum(x, maxDec);
    return lang === 'nl' ? group(s, '.', ',') : group(s, ',', '.');
  }
  /* "3.2 million" / "3.2M" (en), "3,2 miljoen" / "3,2 mln" (nl). Below minScale: plain digits. */
  function scaled(x, lang, style, minScale) {
    var table = lang === 'nl' ? NL : EN, ax = Math.abs(x), min = minScale || 1e6;
    for (var i = 0; i < table.length; i++) {
      var s = table[i];
      if (s[0] < min) { continue; }
      if (ax >= s[0]) {
        var word = style === 'abbr' ? s[2] : s[1];
        var sep = (style === 'abbr' && lang !== 'nl') ? '' : ' ';
        return num(clean(x / s[0]), lang) + sep + word;
      }
    }
    return num(x, lang);
  }
  function plainMoney(x, lang) {
    var c = clean(x);
    if (c !== Math.round(c) && Math.abs(c) < 1e5) {
      var two = c.toFixed(2);
      if (Number(two) === c) { return lang === 'nl' ? group(two, '.', ',') : group(two, ',', '.'); }
    }
    return num(c, lang);
  }
  /* Money: "€3.50", "€1.2 million", "€1.2M" (en); "€ 3,50", "€ 1,2 miljoen" (nl). */
  function money(x, lang, style, minScale) {
    var neg = x < 0, ax = Math.abs(x), body;
    if (ax >= (minScale || 1e6)) { body = scaled(ax, lang, style, minScale); }
    else { body = plainMoney(ax, lang); }
    return (neg ? '−' : '') + (lang === 'nl' ? '€ ' : '€') + body;
  }
  function pct(x, lang) { return num(x, lang, 4) + '%'; }
  /* Display of an answer with its unit, e.g. "144,000,000 (144 million)". */
  function show(x, unit, lang) {
    var r = roundSig(x, 4), approx = Math.abs(r - x) > 1e-9 * Math.abs(x) ? '≈ ' : '', base;
    if (unit === '%') { return approx + num(r, lang, 2) + '%'; }
    if (unit === '€') { base = money(r, lang, 'word', 1e15); }
    else { base = num(r, lang, 10); }
    var words = Math.abs(r) >= 1e6 ? ' (' + scaled(roundSig(x, 3), lang, 'word') + ')' : '';
    var u = (unit && unit !== '€') ? ' ' + unit : '';
    return approx + base + u + words;
  }


  // ---- calibration (spec/gym.md "Calibration principle") ----------------------------------------
  /* Significant digits of x (trailing zeros of the integer part do not count: 12,000,000 has 2). */
  function sigDigits(x) {
    if (!isFinite(x) || x === 0) { return 0; }
    return String(Math.abs(C_sig(x))).length;
  }
  function C_sig(x) { var m = sigSplit(x)[0]; return m; }
  var KNOWN_FRACTIONS = [1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 6, 1 / 8, 1 / 9, 1 / 10, 1 / 12, 3 / 8, 2 / 3, 5 / 6];
  /* L1-3 are interview level (clean, exact: <= 2 significant digits); L4-5 are overtraining (semi-awkward: <= 3). */
  function sigLimit(level) { return level <= 3 ? 2 : 3; }
  function calibLabel(level) { return level <= 3 ? 'interview level' : 'beyond typical interview level'; }

  /* Is the typed number right? A fall with sign_free accepts 25 and -25 (the sign alone is never the mistake). */
  function isCorrect(value, item) {
    if (!isFinite(value) || value === 0) { return false; }
    if (item.sign_free) { value = (item.answer < 0 ? -1 : 1) * Math.abs(value); }
    var rel = Math.abs(value - item.answer) / Math.abs(item.answer);
    var sameMagnitude = Math.round(Math.log10(Math.abs(value / item.answer))) === 0;
    return rel <= item.tolerance && sameMagnitude && (value > 0) === (item.answer > 0);
  }

  // ---- why was my number wrong? (verdict line) -----------------------------------------------------
  var SCALE_WORD = { 3: 'thousand', 6: 'million', 9: 'billion', 12: 'trillion' };
  var SCALE_ABBR = { 3: 'k', 6: 'm', 9: 'bn', 12: 'tn' };
  function zerosWord(k) { return k === 1 ? 'a zero is' : (k === 2 ? 'two zeros are' : k + ' zeros are'); }
  /* Returns {text, kind, exact} where kind is one of 'typo', 'magnitude', 'operator', 'sign', 'slip', 'other'. */
  function explainMiss(value, item, raw) {
    if (!isFinite(value) || value === 0) { return { text: 'Not a usable number.', kind: 'other' }; }
    var ans = item.answer;
    if (item.sign_free) { value = (ans < 0 ? -1 : 1) * Math.abs(value); }   // the sign alone is never the mistake on a fall
    var ratio = value / ans;
    if (ratio < 0 && Math.abs(Math.abs(ratio) - 1) <= Math.max(0.02, item.tolerance)) { return { text: 'Wrong sign: the answer is ' + (ans > 0 ? 'positive' : 'negative') + '.', kind: 'sign' }; }
    var k = Math.round(Math.log10(Math.abs(ratio)));
    var near = Math.abs(Math.abs(ratio) / Math.pow(10, k) - 1);
    if (k !== 0 && near <= 1e-6) {
      var kk = Math.abs(k), shown = String(raw || '').trim();
      if (k < 0 && SCALE_WORD[kk] && item.unit_mode === 'required') {
        return { text: 'Missing the ' + SCALE_ABBR[kk] + ': you entered ' + shown + ', not ' + shown.replace(/\s*[a-z%×]*$/i, '') + ' ' + SCALE_WORD[kk] + '.', kind: 'typo', exact: true };
      }
      if (k < 0) { return { text: pow10(kk) + '× too small: ' + zerosWord(kk) + ' missing.', kind: 'typo', exact: true }; }
      return { text: pow10(kk) + '× too big: ' + (kk === 1 ? 'one zero too many' : kk + ' zeros too many') + '.', kind: 'typo', exact: true };
    }
    if (k !== 0 && near <= Math.max(0.05, item.tolerance * 2)) {
      return { text: 'About ' + pow10(Math.abs(k)) + '× too ' + (k < 0 ? 'small' : 'big') + ': the magnitude is off (and the digits too).', kind: 'magnitude' };
    }
    var p = item.params || {};
    if (item.kind === 'mult' && p.a && p.b && Math.abs(value - p.a / p.b) <= Math.abs(p.a / p.b) * 0.02) { return { text: '÷ instead of ×.', kind: 'operator' }; }
    if (item.kind === 'div' && p.a && p.b && Math.abs(value - p.a * p.b) <= Math.abs(p.a * p.b) * 0.02) { return { text: '× instead of ÷.', kind: 'operator' }; }
    var off = Math.abs(value - ans) / Math.abs(ans) * 100;
    if (off <= 10) { return { text: '≈' + (off < 1 ? Math.round(off * 10) / 10 : Math.round(off)) + '% off: arithmetic slip.', kind: 'slip' }; }
    var f = Math.abs(ratio) >= 1 ? Math.abs(ratio) : 1 / Math.abs(ratio);
    return { text: 'Off by a factor of about ' + (f >= 10 ? Math.round(f) : Math.round(f * 10) / 10) + '×.', kind: 'other' };
  }


  // ---- "Split it" division training (spec/gym.md): dividend = a ± b, each part / divisor, then x ± y --------------------
  function oneSig(x) { return sigDigits(x) <= 1; }
  /* Build a split item: the dividend has a good split by construction (z = x ± y, x and y one digit each). */
  function makeSplit(rng, divisor, o) {
    o = o || {};
    for (var t = 0; t < 200; t++) {
      var e = ri(rng, o.eMin === undefined ? -1 : o.eMin, o.eMax === undefined ? 1 : o.eMax);
      var x = clean(ri(rng, 1, 9) * pow10(e)), y = o.semi ? clean(ri(rng, 11, 39) * pow10(e - 2)) : clean(ri(rng, 1, 9) * pow10(e - ri(rng, 1, 2)));
      var op = chance(rng, 0.3) ? '-' : '+';
      if (op === '-' && y >= x) { continue; }
      var z = clean(op === '+' ? x + y : x - y), D = clean(divisor * z);
      if (sigDigits(D) > 4 || sigDigits(D) < 3 || sigDigits(z) > (o.semi ? 3 : 2) || D < 1 || D >= 1000) { continue; }
      var a = clean(divisor * x), b = clean(divisor * y);
      var easy = [{ a: a, op: op, b: b }];
      // second easy split: round z up to one digit and take the difference off
      var z1 = clean(Math.ceil(z / pow10(Math.floor(Math.log10(z)))) * pow10(Math.floor(Math.log10(z))));
      var r = clean(z1 - z);
      if (z1 > z && sigDigits(r) <= 1 && sigDigits(divisor * z1) <= 3 && clean(divisor * z1) !== a) { easy.push({ a: clean(divisor * z1), op: '-', b: clean(divisor * r) }); }
      return { dividend: D, divisor: divisor, z: z, x: x, y: y, op: op, a: a, b: b, easy: easy };
    }
    return null;
  }
  function fmtN(x, lang) { return num(x, lang || 'en', 4); }
  /* v = {s, a, op, b, x, y, z}: numbers (null = empty). Returns {ok, easy, wrong (field id or null), msg, filled}. */
  function gradeSplit(sp, v) {
    var lang = sp.lang || 'en', D = sp.D, d = sp.d, tolR = 0.005, out = { ok: false, easy: true, wrong: null, msg: '' };
    function rel(got, want) { return isFinite(got) && Math.abs(got - want) <= Math.max(1e-9, Math.abs(want) * tolR); }
    var need = ['a', 'b', 'x', 'y', 'z'].concat(sp.shift ? ['s'] : []);
    for (var i = 0; i < need.length; i++) { if (v[need[i]] === null || v[need[i]] === undefined || !isFinite(v[need[i]])) { out.wrong = need[i]; out.msg = 'Fill every field.'; return out; } }
    var op = v.op === '-' ? '-' : '+', sign = op === '-' ? '−' : '+';
    if (sp.shift && !rel(v.s, D)) { out.wrong = 's'; out.msg = fmtN(sp.dividend, lang) + ' ÷ ' + fmtN(sp.divisor, lang) + ' = ' + fmtN(D, lang) + ' ÷ ' + fmtN(d, lang) + ': shift the zeros the same way on both sides (so ' + fmtN(D, lang) + ', not ' + fmtN(v.s, lang) + ').'; return out; }
    var tot = clean(op === '-' ? v.a - v.b : v.a + v.b);
    if (Math.abs(tot - D) > 1e-9 * Math.max(1, Math.abs(D))) { out.wrong = 'b'; out.msg = fmtN(v.a, lang) + ' ' + sign + ' ' + fmtN(v.b, lang) + ' = ' + fmtN(tot, lang) + ', not ' + fmtN(D, lang) + '.'; return out; }
    if (!rel(v.x, v.a / d)) { out.wrong = 'x'; out.msg = fmtN(v.a, lang) + ' ÷ ' + fmtN(d, lang) + ' = ' + fmtN(clean(v.a / d), lang) + ', not ' + fmtN(v.x, lang) + '.'; return out; }
    if (!rel(v.y, v.b / d)) { out.wrong = 'y'; out.msg = fmtN(v.b, lang) + ' ÷ ' + fmtN(d, lang) + ' = ' + fmtN(clean(v.b / d), lang) + ', not ' + fmtN(v.y, lang) + '.'; return out; }
    var zz = clean(op === '-' ? v.x - v.y : v.x + v.y);
    if (!rel(v.z, zz)) { out.wrong = 'z'; out.msg = fmtN(v.x, lang) + ' ' + sign + ' ' + fmtN(v.y, lang) + ' = ' + fmtN(zz, lang) + ', not ' + fmtN(v.z, lang) + '.'; return out; }
    if (!rel(v.z, D / d)) { out.wrong = 'z'; out.msg = 'The chain does not end at ' + fmtN(clean(D / d), lang) + '.'; return out; }
    out.ok = true;
    out.easy = sigDigits(clean(v.a / d)) <= 2 && sigDigits(clean(v.b / d)) <= 2;
    if (!out.easy) { out.msg = "Works, but there's an easier split."; }
    return out;
  }
  function splitEasyText(sp) {
    var lang = sp.lang || 'en';
    return sp.easy.slice(0, 2).map(function (e) {
      var sg = e.op === '-' ? '−' : '+', x = clean(e.a / sp.d), y = clean(e.b / sp.d), z = clean(e.op === '-' ? x - y : x + y);
      return fmtN(sp.D, lang) + ' = ' + fmtN(e.a, lang) + ' ' + sg + ' ' + fmtN(e.b, lang) + ' → ' + fmtN(x, lang) + ' ' + sg + ' ' + fmtN(y, lang) + ' = ' + fmtN(z, lang);
    });
  }

  // ---- item assembly ---------------------------------------------------------------------------
  function setupOptions(rng, correctText, distractors) {
    var ds = shuffle(rng, distractors).slice(0, 3);
    var opts = [{ text: correctText, correct: true, error: '' }];
    for (var i = 0; i < ds.length; i++) { opts.push({ text: ds[i].text, correct: false, error: ds[i].error || 'setup', why: ds[i].why || '' }); }
    opts = shuffle(rng, opts);
    var idx = -1;
    for (var j = 0; j < opts.length; j++) { if (opts[j].correct) { idx = j; } }
    return { options: opts, correct: idx };
  }

  /* body: {params, prompt, answer, unit, tolerance?, tags, solution[], sowhat, lang?, setup?} */
  function finish(module, level, kind, body, rng) {
    var lang = body.lang || 'en';
    var item = {
      id: module + '-' + level + '-' + kind + '-' + uid(rng),
      module: module,
      level: level,
      kind: kind,
      params: body.params,
      prompt: body.prompt,
      answer: clean(body.answer),
      unit: body.unit || '',
      unit_hint: body.unit_hint || '',
      tolerance: body.tolerance || 0.02,
      tags: body.tags,
      solution: body.solution,
      sowhat: body.sowhat,
      lang: lang,
      calib: calibLabel(level)
    };
    if (body.split) { item.split = body.split; }
    if (body.exhibit) { item.exhibit = body.exhibit; }
    if (body.choice_only) { item.choice_only = true; }
    if (body.self_graded) { item.self_graded = true; }
    if (body.sign_free) { item.sign_free = true; }   // a fall: 25 and -25 are both right
    item.answer_text = body.answer_text || show(item.answer, item.unit, lang);
    /* Unit rule: every item says "unit given: X" (the question names the unit, so it is printed as a fixed suffix and
     * never typed) or "unit required" (the magnitude is the point: type k / m / bn or the full number). Only a plain
     * number or a euro amount of 1,000 or more is ambiguous in magnitude; everything else names its unit. */
    var amag = Math.abs(item.answer);
    item.unit_mode = body.unit_mode || (((item.unit === '' || item.unit === '€') && amag >= 1000) ? 'required' : 'given');
    item.unit_label = item.unit_mode === 'given' ? item.unit : '';
    item.unit_note = item.unit_mode === 'required' ? 'unit required' : 'unit given: ' + (item.unit_label || 'none');
    if (body.setup) {
      item.setup_options = body.setup.options;
      item.setup_correct = body.setup.correct;
    }
    return item;
  }

  function makeGenerate(module, GEN, kindsFor) {
    return function generate(level, rng, opts) {
      level = Math.max(1, Math.min(5, Math.round(Number(level) || 1)));
      rng = rng || mulberry32(randomSeed());
      var wanted = opts && opts.kind && GEN[opts.kind] ? opts.kind : null;
      for (var attempt = 0; attempt < 400; attempt++) {
        var kind = wanted || pick(rng, kindsFor(level));
        var body = GEN[kind](rng, level);
        if (!body) { continue; }  // generator asked for a re-draw (e.g. answer too close to 0)
        var a = clean(body.answer);
        if (typeof a !== 'number' || !isFinite(a) || a === 0) { continue; }
        if (!body.any_digits && !body.exact_ok && !body.split && sigDigits(a) > sigLimit(level)) { continue; }  // calibration: no awkward answers
        return finish(module, level, kind, body, rng);
      }
      throw new Error('generator ' + module + ' could not make an item');
    };
  }

  return {
    mulberry32: mulberry32, randomSeed: randomSeed, ri: ri, pick: pick, chance: chance, shuffle: shuffle,
    uid: uid, clean: clean, pow10: pow10, roundSig: roundSig, sigSplit: sigSplit,
    makeSplit: makeSplit, gradeSplit: gradeSplit, splitEasyText: splitEasyText, sigDigits: sigDigits, sigLimit: sigLimit, calibLabel: calibLabel, explainMiss: explainMiss, isCorrect: isCorrect, KNOWN_FRACTIONS: KNOWN_FRACTIONS,
    num: num, scaled: scaled, money: money, pct: pct, show: show,
    setupOptions: setupOptions, finish: finish, makeGenerate: makeGenerate, EN: EN, NL: NL
  };
});
