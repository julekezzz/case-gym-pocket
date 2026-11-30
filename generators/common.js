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

  // ---- item assembly ---------------------------------------------------------------------------
  function setupOptions(rng, correctText, distractors) {
    var ds = shuffle(rng, distractors).slice(0, 3);
    var opts = [{ text: correctText, correct: true, error: '' }];
    for (var i = 0; i < ds.length; i++) { opts.push({ text: ds[i].text, correct: false, error: ds[i].error || 'setup' }); }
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
      lang: lang
    };
    item.answer_text = show(item.answer, item.unit, lang);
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
      for (var attempt = 0; attempt < 50; attempt++) {
        var kind = wanted || pick(rng, kindsFor(level));
        var body = GEN[kind](rng, level);
        if (!body) { continue; }  // generator asked for a re-draw (e.g. answer too close to 0)
        var a = clean(body.answer);
        if (typeof a !== 'number' || !isFinite(a) || a === 0) { continue; }
        return finish(module, level, kind, body, rng);
      }
      throw new Error('generator ' + module + ' could not make an item');
    };
  }

  return {
    mulberry32: mulberry32, randomSeed: randomSeed, ri: ri, pick: pick, chance: chance, shuffle: shuffle,
    uid: uid, clean: clean, pow10: pow10, roundSig: roundSig, sigSplit: sigSplit,
    num: num, scaled: scaled, money: money, pct: pct, show: show,
    setupOptions: setupOptions, finish: finish, makeGenerate: makeGenerate, EN: EN, NL: NL
  };
});
