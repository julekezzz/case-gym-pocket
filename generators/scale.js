/* Case Gym trainer, module C: Scale & Units (incl. Dutch).
 * generate(level 1..5, rng[, {kind}]) -> item. Node: module.exports; browser: window.GymGen.scale.
 * Dutch-formatted numbers shown in a prompt are listed in params.nl_text {param: exact text}, so the
 * tests can parse them independently. Answers are exact functions of item.params. */
(function (root, factory) {
  var C = (typeof module === 'object' && module.exports) ? require('./common.js') : root.GymGen.common;
  var mod = factory(C);
  if (typeof module === 'object' && module.exports) { module.exports = mod; }
  else { root.GymGen = root.GymGen || {}; root.GymGen.scale = mod; }
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  var ri = C.ri, pick = C.pick, clean = C.clean, pow10 = C.pow10;
  var EN_S = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
  var EN_ABBR = { thousand: 'k', million: 'M', billion: 'bn', trillion: 'tn' };
  var NL_S = { duizend: 1e3, miljoen: 1e6, miljard: 1e9, biljoen: 1e12 };
  var NL_ABBR = { miljoen: 'mln', miljard: 'mld' };
  var EN_OF = { duizend: 'thousand', miljoen: 'million', miljard: 'billion', biljoen: 'trillion' };
  var PER_YEAR = { year: 1, quarter: 4, month: 12, week: 52, day: 365 };
  var PERIOD_NL = { year: 'jaar', quarter: 'kwartaal', month: 'maand', week: 'week', day: 'dag' };
  var PLURAL_NL = { year: 'jaar', quarter: 'kwartalen', month: 'maanden', week: 'weken', day: 'dagen' };
  var NL_P ={ 1: 0, 2: 0.3, 3: 0.4, 4: 0.5, 5: 0.6 };
  var TAGS = ['scale', 'misread', 'arithmetic slip'];

  function en(x, d) { return C.num(x, 'en', d); }
  function nl(x, d) { return C.num(x, 'nl', d); }
  function langFor(rng, L) { return C.chance(rng, NL_P[L]) ? 'nl' : 'en'; }
  function N(x, lang, d) { return C.num(x, lang, d); }
  function money(x, lang, style) { return C.money(x, lang, style || 'word'); }
  function mantissaFor(rng, L) {
    if (L === 1) { return ri(rng, 2, 9); }
    if (L === 2) { return clean(ri(rng, 11, 99) / 10); }
    if (L === 3) { return pick(rng, [clean(ri(rng, 11, 99) / 10), clean(ri(rng, 101, 999) / 100), ri(rng, 11, 999)]); }
    return pick(rng, [clean(ri(rng, 11, 99) / 100), clean(ri(rng, 101, 999) / 100), clean(ri(rng, 11, 99) / 10), ri(rng, 120, 950)]);
  }

  // ---- 1. English scale conversions ----------------------------------------------------------
  function convertEn(rng, L) {
    var names = ['thousand', 'million', 'billion', 'trillion'], i, j;
    if (L <= 2) { i = ri(rng, 0, 2); j = C.chance(rng, 0.5) ? i + 1 : i - 1; if (j < 0) { j = 1; } }
    else { i = ri(rng, 0, 3); do { j = ri(rng, 0, 3); } while (j === i || Math.abs(j - i) > 2); }
    var from = names[i], to = names[j], m = mantissaFor(rng, L), value = clean(m * EN_S[from]);
    var abbr = L >= 2 && C.chance(rng, 0.5);
    var shown = abbr ? '$' + en(m) + EN_ABBR[from] : en(m) + ' ' + from;
    var ans = clean(value / EN_S[to]), k = Math.round(Math.log10(EN_S[from] / EN_S[to]));
    if (ans < 1e-4) { return null; }  // e.g. 0.8 thousand in trillions: not a number anyone uses
    return {
      params: { value: value, from: from, to: to }, prompt: shown + ' = how many ' + to + '?', answer: ans, unit: to,
      unit_hint: 'number of ' + to + 's', tags: TAGS,
      solution: [en(m) + ' ' + from + ' = ' + en(m) + ' × 10^' + Math.round(Math.log10(EN_S[from])) + ', and 1 ' + to + ' = 10^' + Math.round(Math.log10(EN_S[to])) + '.',
        'Divide: ' + en(m) + ' × 10^' + Math.round(Math.log10(EN_S[from])) + ' ÷ 10^' + Math.round(Math.log10(EN_S[to])) + ' = ' + en(m) + ' × 10^' + k + ' = ' + en(ans, 6) + ' ' + to + '.'],
      sowhat: en(m) + ' ' + from + ' is ' + en(ans, 6) + ' ' + to + ': the digits stay, only the zeros move (' + Math.abs(k) + ' places). Put everything on one scale before you add or compare.'
    };
  }

  // ---- 2. Dutch scale words ------------------------------------------------------------------
  function convertNl(rng, L) {
    var names = ['duizend', 'miljoen', 'miljard', 'biljoen'], i, j;
    if (L <= 3) { i = ri(rng, 1, 2); j = i === 1 ? pick(rng, [0, 2]) : 1; }
    else { i = ri(rng, 0, 3); do { j = ri(rng, 0, 3); } while (j === i || Math.abs(j - i) > 2); }
    var from = names[i], to = names[j], m = mantissaFor(rng, L), value = clean(m * NL_S[from]);
    var shown = (L >= 4 && NL_ABBR[from] && C.chance(rng, 0.5)) ? '€ ' + nl(m) + ' ' + NL_ABBR[from] : nl(m) + ' ' + from;
    var ans = clean(value / NL_S[to]);
    if (ans < 1e-4) { return null; }
    return {
      lang: 'nl', params: { value: value, from: from, to: to, nl_text: { value: shown } },
      prompt: 'Hoeveel ' + to + ' is ' + shown + '?', answer: ans, unit: to, unit_hint: 'aantal ' + to + ' (komma als decimaalteken)', tags: TAGS,
      solution: [nl(m) + ' ' + from + ' = ' + nl(m) + ' × 10^' + Math.round(Math.log10(NL_S[from])) + ' en 1 ' + to + ' = 10^' + Math.round(Math.log10(NL_S[to])) + '.',
        'Delen: ' + nl(m) + ' × 10^' + Math.round(Math.log10(NL_S[from])) + ' ÷ 10^' + Math.round(Math.log10(NL_S[to])) + ' = ' + nl(m) + ' × 10^' + (Math.round(Math.log10(NL_S[from])) - Math.round(Math.log10(NL_S[to]))) + ' = ' + nl(ans, 6) + ' ' + to + '.'],
      sowhat: nl(m) + ' ' + from + ' is ' + nl(ans, 6) + ' ' + to + ': de cijfers blijven, alleen de nullen schuiven. Een "miljard" is een Engelse "billion", een "biljoen" een "trillion".'
    };
  }

  // ---- 3. false friends between Dutch and English --------------------------------------------
  function falseFriend(rng, L) {
    var dir = pick(rng, ['nl2en', 'en2nl']), m = mantissaFor(rng, Math.max(3, L));
    if (dir === 'nl2en') {
      var src = pick(rng, ['miljard', 'biljoen']), value = clean(m * NL_S[src]);
      var to = pick(rng, ['billion', 'million']);
      var txt = (src === 'miljard' && L >= 4 && C.chance(rng, 0.5)) ? '€ ' + nl(m) + ' mld' : '€ ' + nl(m) + ' ' + src;
      var ans = clean(value / EN_S[to]);
      return {
        lang: 'en', params: { direction: dir, value: value, to: to, nl_text: { value: txt } },
        prompt: 'A Dutch newspaper writes "' + txt + '". How many ' + to.toUpperCase() + ' euros is that, in English?', answer: ans, unit: to,
        unit_hint: 'number of ' + to + 's', tags: ['scale', 'misread'],
        solution: ['Dutch ' + src + ' = English ' + EN_OF[src] + ' = 10^' + Math.round(Math.log10(NL_S[src])) + '.', en(m) + ' ' + EN_OF[src] + ' = ' + en(ans, 6) + ' ' + to + '.'],
        sowhat: 'Dutch "biljoen" is English "trillion" (10^12), and "miljard" is "billion" (10^9). Reading biljoen as billion is a 1,000× error.'
      };
    }
    var srcE = pick(rng, ['billion', 'trillion']), valueE = clean(m * EN_S[srcE]), toN = pick(rng, ['miljard', 'miljoen', 'biljoen']);
    var txtE = '$' + en(m) + ' ' + srcE, ansN = clean(valueE / NL_S[toN]);
    return {
      lang: 'nl', params: { direction: dir, value: valueE, to: toN },
      prompt: 'Een Engels rapport noemt "' + txtE + '". Hoeveel ' + toN + ' dollar is dat?', answer: ansN, unit: toN,
      unit_hint: 'aantal ' + toN + ' (komma als decimaalteken)', tags: ['scale', 'misread'],
      solution: ['Engels ' + srcE + ' = Nederlands ' + (srcE === 'billion' ? 'miljard' : 'biljoen') + ' = 10^' + Math.round(Math.log10(EN_S[srcE])) + '.', 'In ' + toN + ': ' + nl(ansN, 6) + '.'],
      sowhat: 'Een Engelse "billion" is een Nederlands "miljard", een "trillion" is een "biljoen". Wie billion als biljoen leest, zit er een factor 1.000 naast.'
    };
  }

  // ---- 4. per unit vs total ------------------------------------------------------------------
  function perUnit(rng, L) {
    var lang = langFor(rng, L), v = pick(rng, L <= 2 ? ['total', 'unit'] : (L === 5 ? ['unit', 'unit_annual', 'total'] : ['total', 'unit']));
    var params, prompt, ans, sol, unitH, nlText = {};
    if (v === 'total') {
      var cnt = clean(ri(rng, 11, 99) / 10 * pow10(ri(rng, L <= 2 ? 3 : 5, L <= 2 ? 4 : 7)));
      var up = pick(rng, L <= 2 ? [2, 3, 5, 8, 10, 12, 20] : [2.5, 3.5, 4.2, 1.8, 0.35, 12.5, 45]);
      ans = clean(cnt * up);
      params = { variant: v, count: cnt, unit_value: up };
      var sc = cnt >= 1e6 ? C.scaled(cnt, lang, 'word') : N(cnt, lang), su = money(up, lang);
      if (lang === 'nl') {
        prompt = 'Een koffieketen verkoopt ' + sc + ' koppen koffie per jaar à ' + su + ' per kop. Wat is de totale omzet per jaar (in €)?';
        nlText = { count: sc, unit_value: su }; unitH = 'in € (bijv. 8,4 mln of het volledige getal)';
        sol = ['Totaal = aantal × prijs per stuk = ' + sc + ' × ' + su + '.', '= ' + C.money(ans, 'nl', 'word', 1e15) + (ans >= 1e6 ? ' (' + C.scaled(ans, 'nl', 'word') + ')' : '') + '.'];
      } else {
        prompt = 'A coffee chain sells ' + sc + ' cups a year at ' + su + ' each. Total revenue per year (in €)?';
        unitH = 'in € (e.g. 8.4m or the full number)';
        sol = ['Total = count × price per unit = ' + sc + ' × ' + su + '.', '= ' + C.money(ans, 'en', 'word', 1e15) + (ans >= 1e6 ? ' (' + C.scaled(ans, 'en', 'word') + ')' : '') + '.'];
      }
    } else {
      var per = pick(rng, L <= 2 ? [5, 20, 50, 150, 200, 400] : [12, 35, 75, 150, 240, 360, 1250]);
      var count = clean(ri(rng, 11, 99) / 10 * pow10(ri(rng, L <= 2 ? 4 : 5, L <= 2 ? 6 : 7)));
      if (v === 'unit_annual') {
        var tm = clean(per * count / 12);
        if (C.sigSplit(tm)[0] > 99999) { return null; }
        params = { variant: v, total_month: tm, count: count }; ans = clean(tm / count * 12);
        var stm = money(tm, lang), scn = C.scaled(count, lang, 'word', 1e6);
        if (lang === 'nl') {
          prompt = 'Een energiebedrijf haalt ' + stm + ' omzet per MAAND uit ' + scn + ' klanten. Hoeveel omzet is dat per klant per JAAR (in €)?';
          nlText = { total_month: stm, count: scn }; unitH = 'in € per klant per jaar';
          sol = ['Per klant per maand: ' + stm + ' ÷ ' + scn + ' = € ' + nl(tm / count, 4) + '.', 'Per jaar: × 12 = € ' + nl(ans, 2) + '.'];
        } else {
          prompt = 'An energy company earns ' + stm + ' of revenue per MONTH from ' + scn + ' customers. Revenue per customer per YEAR (in €)?';
          unitH = 'in € per customer per year';
          sol = ['Per customer per month: ' + stm + ' ÷ ' + scn + ' = €' + en(tm / count, 4) + '.', 'Per year: × 12 = €' + en(ans, 2) + '.'];
        }
      } else {
        var tot = clean(per * count);
        params = { variant: v, total: tot, count: count }; ans = clean(tot / count);
        var st = money(tot, lang, L >= 4 && lang === 'en' ? 'abbr' : 'word'), sct = C.scaled(count, lang, 'word', 1e6);
        if (lang === 'nl') {
          prompt = 'Huishoudens in een land geven samen ' + st + ' per jaar uit aan huisdieren. Er zijn ' + sct + ' huishoudens. Hoeveel is dat per huishouden per jaar (in €)?';
          nlText = { total: st, count: sct }; unitH = 'in € per huishouden';
          sol = ['Per huishouden = totaal ÷ aantal = ' + st + ' ÷ ' + sct + '.', '= € ' + nl(ans, 2) + '.'];
        } else {
          prompt = 'Households in a country spend ' + st + ' a year on pets in total. There are ' + sct + ' households. How much is that per household per year (in €)?';
          unitH = 'in € per household';
          sol = ['Per household = total ÷ count = ' + st + ' ÷ ' + sct + '.', '= €' + en(ans, 2) + '.'];
        }
      }
    }
    if (lang === 'nl') { params.nl_text = nlText; }
    return {
      lang: lang, params: params, prompt: prompt, answer: ans, unit: '€', unit_hint: unitH, tags: TAGS, solution: sol,
      sowhat: lang === 'nl' ? 'Check altijd of een getal per stuk of totaal is, en per maand of per jaar: een plausibel bedrag per stuk is de snelste sanity check.'
        : 'Always ask "per unit or total? per month or per year?" A per-unit figure you can picture (a few euros per coffee) is the fastest sanity check on a total.'
    };
  }

  // ---- 5. periods (monthly <-> annual), unit conversions inside one calculation -----------------------------------
  function times(n, x, f) {   // mental method for x × n as text, e.g. 12: ×10 + ×2
    var parts = { 12: [10, 2], 4: [2, 2], 3: [2, 1], 52: [50, 2] }[n];
    if (!parts) { return f(x) + ' × ' + n + ' = ' + f(clean(x * n)); }
    return f(x) + ' × ' + n + ' = ' + f(x) + ' × ' + parts[0] + ' + ' + f(x) + ' × ' + parts[1] + ' = ' + f(clean(x * parts[0])) + ' + ' + f(clean(x * parts[1])) + ' = ' + f(clean(x * n));
  }
  function period(rng, L) {
    var lang = langFor(rng, L), pairs;
    if (L === 1) { pairs = [['month', 'year'], ['year', 'month']]; }
    else if (L === 2) { pairs = [['month', 'year'], ['year', 'month'], ['quarter', 'year'], ['year', 'quarter'], ['quarter', 'month']]; }
    else if (L === 3) { pairs = [['month', 'year'], ['quarter', 'year'], ['year', 'quarter'], ['quarter', 'month'], ['month', 'quarter']]; }
    else { pairs = [['week', 'year'], ['year', 'week'], ['month', 'year'], ['quarter', 'year'], ['week', 'year']]; }
    var pr = pick(rng, pairs), from = pr[0], to = pr[1], val;
    var f = PER_YEAR[from] / PER_YEAR[to], up = f < 1;           // up: from a short period to a long one is NOT this; f<1 means dividing
    if (PER_YEAR[from] < PER_YEAR[to]) { val = clean(PER_YEAR[to] / PER_YEAR[from] * ri(rng, 2, 9) * pow10(ri(rng, 1, 4)) * (L >= 3 ? 1 : 1)); }
    else { val = clean(ri(rng, L <= 2 ? 2 : 11, L <= 2 ? 9 : 99) * pow10(ri(rng, 1, L >= 4 ? 4 : 3))); }
    var ans = clean(val * PER_YEAR[from] / PER_YEAR[to]), sv = money(val, lang, 'word'), prompt, sol, params = { value: val, from: from, to: to };
    var fm = function (x) { return '€' + N(x, lang); };
    var fr = (function () { var a = PER_YEAR[from], b = PER_YEAR[to]; return a > b ? [a / b, 'mul'] : [b / a, 'div']; })();
    if (fr[1] === 'mul') { sol = [lang === 'nl' ? 'Een ' + PERIOD_NL[to] + ' heeft ' + N(fr[0], lang) + ' keer zoveel ' + PERIOD_NL[from] + '-periodes als... ' : '1 ' + to + ' = ' + N(fr[0], lang) + ' ' + from + 's, so multiply.', times(fr[0], val, fm) + '.']; }
    else { sol = ['1 ' + from + ' = ' + N(fr[0], lang) + ' ' + to + 's, so divide by ' + N(fr[0], lang) + '.', fm(val) + ' ÷ ' + N(fr[0], lang) + ' = ' + fm(ans) + '.']; }
    if (lang === 'nl') {
      prompt = 'Een webwinkel heeft ' + sv + ' omzet per ' + PERIOD_NL[from] + '. Hoeveel is dat per ' + PERIOD_NL[to] + '?';
      params.nl_text = { value: sv };
      sol = [fr[1] === 'mul' ? 'Een ' + PERIOD_NL[from] + ' is 1/' + N(fr[0], lang) + ' ' + PERIOD_NL[to] + ', dus vermenigvuldig met ' + N(fr[0], lang) + '.' : 'Een ' + PERIOD_NL[to] + ' is 1/' + N(fr[0], lang) + ' ' + PERIOD_NL[from] + ', dus deel door ' + N(fr[0], lang) + '.',
        fm(val) + (fr[1] === 'mul' ? ' × ' : ' ÷ ') + N(fr[0], lang) + ' = ' + fm(ans) + '.'];
    } else {
      prompt = 'An online shop takes ' + sv + ' of revenue per ' + from + '. How much is that per ' + to + '?';
    }
    return {
      lang: lang, params: params, prompt: prompt, answer: ans, unit: '€', unit_hint: lang === 'nl' ? 'in € per ' + PERIOD_NL[to] : 'in € per ' + to,
      tags: TAGS, solution: sol,
      sowhat: lang === 'nl' ? 'Een omzet van ' + sv + ' per ' + PERIOD_NL[from] + ' is ' + fm(ans) + ' per ' + PERIOD_NL[to] + ': zet bedragen op dezelfde periode voordat je ze naast elkaar legt.'
        : sv + ' per ' + from + ' is ' + fm(ans) + ' per ' + to + ': put both figures on the same time basis before you compare them, or you are off by ×' + N(fr[0], lang) + '.'
    };
  }

  // ---- 5b. "Split it" with /12 (L1-3: fields; L4-5: semi-awkward, plain answer field) ------------------------------
  function split12(rng, L) {
    var sp = C.makeSplit(rng, 12, { semi: L >= 4, eMin: 0, eMax: 1 });
    if (!sp) { return null; }
    var unit = sp.dividend < 10 ? pick(rng, ['m', 'bn']) : 'm', mult = unit === 'bn' ? 1e9 : 1e6, D = sp.dividend, z = clean(D / 12);
    var fm = function (x) { return '€' + en(x) + unit; };
    var lines = [
      'Split ' + fm(D) + ' into parts that divide by 12: ' + fm(D) + ' = ' + fm(sp.a) + ' ' + (sp.op === '-' ? '−' : '+') + ' ' + fm(sp.b) + '.',
      fm(sp.a) + ' ÷ 12 = ' + fm(clean(sp.a / 12)) + ' and ' + fm(sp.b) + ' ÷ 12 = ' + fm(clean(sp.b / 12)) + '.',
      fm(clean(sp.a / 12)) + ' ' + (sp.op === '-' ? '−' : '+') + ' ' + fm(clean(sp.b / 12)) + ' = ' + fm(z) + ' per month.'
    ];
    var item = {
      params: { dividend: D, mult: mult }, prompt: (L <= 3 ? 'Split it: ' : '') + 'Annual costs are ' + fm(D) + '. How much is that per month?', answer: clean(z * mult), unit: '€', unit_hint: L <= 3 ? 'fill the fields' : 'type e.g. 1.11m',
      tolerance: 0.005, tags: TAGS, unit_mode: 'given', answer_text: fm(z), solution: lines,
      sowhat: fm(D) + ' a year is ' + fm(z) + ' a month: a monthly figure is the one a manager can compare with a budget.'
    };
    if (L <= 3) {
      item.split = { dividend: D, divisor: 12, D: D, d: 12, op: sp.op, a: sp.a, b: sp.b, z: sp.z, easy: sp.easy, unit_text: '€' + unit, shift: null, lang: 'en' };
      item.unit_hint = 'fill the fields';
      item.solution = lines.concat(['Another easy split: ' + C.splitEasyText(item.split)[0] + ' ' + unit + '.']);
    }
    return item;
  }

  // ---- 5c. conversions inside one calculation: packs, litres/gallons, month/year/multi-year, person/household --------
  function convertCalc(rng, L) {
    var v = pick(rng, ['packs', 'gallons', 'multi_year', 'household']), params, prompt, ans, sol, unit = '', hint, so, val, k;
    var semi = L >= 4;
    if (v === 'packs') {
      val = clean(ri(rng, semi ? 11 : 2, semi ? 99 : 9) * pick(rng, [1e6, 1e7])); k = pick(rng, semi ? [24, 25, 20, 40] : [10, 5, 20, 6]);
      ans = clean(val / k); unit = 'packs';
      prompt = 'A brand sells ' + C.scaled(val, 'en', 'word') + ' units a year, packed ' + k + ' to a pack. How many packs is that?';
      sol = ['Packs = units ÷ units per pack = ' + en(val) + ' units ÷ ' + k + ' units per pack.', k === 10 ? 'Dividing by 10 drops a zero: ' + en(ans) + ' packs.' : en(val) + ' ÷ ' + k + ' = ' + en(ans) + ' packs.'];
      so = val >= 1e6 ? C.scaled(val, 'en', 'word') + ' units become ' + C.scaled(ans, 'en', 'word') + ' packs: the same product, counted in a different unit, so say which one you mean.' : 'The unit changed, not the volume.';
      hint = 'number of packs';
    } else if (v === 'gallons') {
      val = clean(ri(rng, semi ? 11 : 2, semi ? 99 : 9) * pick(rng, [1e5, 1e6])); k = 4;
      ans = clean(val / k); unit = 'gallons';
      prompt = 'A depot ships ' + C.scaled(val, 'en', 'word') + ' litres a month. How many gallons is that? (Use 1 gallon = 4 litres.)';
      sol = ['Gallons = litres ÷ litres per gallon = ' + en(val) + ' litres ÷ 4 litres per gallon.', 'Halve twice: ' + en(clean(val / 2)) + ' → ' + en(ans) + ' gallons.'];
      so = 'A US source quoting ' + C.scaled(ans, 'en', 'word') + ' gallons describes the same flow as ' + C.scaled(val, 'en', 'word') + ' litres: convert before you compare it with a European figure.';
      hint = 'number of gallons';
    } else if (v === 'multi_year') {
      val = clean(pick(rng, semi ? [1.5, 2.5, 3.5, 4.5, 1.2, 2.4] : [1, 2, 3, 4, 5, 6]) * 1e6); k = pick(rng, semi ? [36, 60, 18, 48] : [24, 36, 60, 18]);
      ans = clean(val * k); unit = '€';
      var yrs = clean(k / 12);
      prompt = 'A contract pays ' + C.money(val, 'en', 'abbr', 1e3) + ' a month for ' + (k % 12 === 0 ? yrs + ' years' : k + ' months') + '. Total payment?';
      sol = ['Months = ' + yrs + ' years × 12 = ' + k + ' months.', '€' + en(clean(val / 1e6)) + 'm × ' + k + ' = €' + en(clean(ans / 1e6)) + 'm.'];
      so = 'At ' + C.money(val, 'en', 'abbr', 1e3) + ' a month for ' + k + ' months, the contract is worth ' + C.money(ans, 'en', 'abbr', 1e3) + ' in total, the figure to compare with its up-front cost.';
      hint = 'in € (e.g. 72m)';
    } else {
      var people = pick(rng, [2, 2.5, 4, 5]); val = pick(rng, semi ? [120, 150, 240, 250, 360] : [100, 200, 300, 400, 500]); k = people;
      ans = clean(val * people); unit = '€';
      prompt = 'A household has ' + people + ' people on average and spends €' + en(val) + ' per person per year on streaming. Spend per household per year?';
      sol = ['Per household = per person × people per household = €' + en(val) + ' × ' + people + '.', '€' + en(val) + ' × ' + people + ' = €' + en(ans) + ' per household.'];
      so = people + ' people at €' + en(val) + ' each is €' + en(ans) + ' per household: multiply that by the number of households, not of people, to get the market.';
      hint = 'in € per household per year';
    }
    return { params: { variant: v, value: val, k: k }, prompt: prompt, answer: ans, unit: unit, unit_hint: hint, tags: TAGS, solution: sol, sowhat: so };
  }

  // ---- 6. unit sense (energy prices, kWh/MWh, cents) -----------------------------------------
  function unitSense(rng, L) {
    var lang = langFor(rng, L), v = pick(rng, L <= 3 ? ['kwh_bill', 'mwh_price'] : (L === 4 ? ['kwh_bill', 'cents', 'energy', 'mwh_price'] : ['cents', 'energy', 'energy_gwh', 'mwh_price']));
    var params, prompt, ans, sol, unit, hint, nlText = {}, isNl = lang === 'nl';
    if (v === 'kwh_bill') {
      var kwh = ri(rng, 15, 45) * 100, pr = pick(rng, [0.2, 0.25, 0.3, 0.35, 0.4]);
      params = { variant: v, kwh: kwh, price: pr }; ans = clean(kwh * pr); unit = '€';
      var sk = N(kwh, lang), sp = money(pr, lang);
      if (isNl) {
        prompt = 'Een huishouden verbruikt ' + sk + ' kWh stroom per jaar en betaalt ' + sp + ' per kWh. Wat is de jaarrekening (in €)?';
        nlText = { kwh: sk, price: sp }; hint = 'in € per jaar';
      } else { prompt = 'A household uses ' + sk + ' kWh of electricity a year and pays ' + sp + ' per kWh. Yearly bill (in €)?'; hint = 'in € per year'; }
      sol = [sk + ' × ' + sp + ' = ' + money(ans, lang) + '.'];
    } else if (v === 'mwh_price') {
      var pk = pick(rng, [0.05, 0.08, 0.1, 0.12, 0.15, 0.25, 0.3]);
      params = { variant: v, price_kwh: pk }; ans = clean(pk * 1000); unit = '€/MWh';
      var spk = money(pk, lang);
      if (isNl) { prompt = 'Stroom kost ' + spk + ' per kWh. Hoeveel euro is dat per MWh?'; nlText = { price_kwh: spk }; hint = 'in € per MWh'; }
      else { prompt = 'Electricity costs ' + spk + ' per kWh. How many euros is that per MWh?'; hint = 'in € per MWh'; }
      sol = ['1 MWh = 1,000 kWh.'.replace('1,000', N(1000, lang)), spk + ' × ' + N(1000, lang) + ' = ' + money(ans, lang) + ' per MWh.'];
    } else if (v === 'cents') {
      var ct = pick(rng, [18, 22, 25, 28, 32, 35]), kw = ri(rng, 15, 45) * 100;
      params = { variant: v, cents: ct, kwh: kw }; ans = clean(ct * kw / 100); unit = '€';
      var skw = N(kw, lang);
      if (isNl) { prompt = 'Stroom kost ' + ct + ' cent per kWh. Een gezin verbruikt ' + skw + ' kWh per jaar. Wat kost dat per jaar (in euro)?'; nlText = { kwh: skw }; hint = 'in € per jaar'; }
      else { prompt = 'Electricity costs ' + ct + ' cents per kWh. A family uses ' + skw + ' kWh a year. Yearly cost in EUROS?'; hint = 'in € per year'; }
      sol = [ct + ' × ' + skw + ' = ' + N(ct * kw, lang) + ' cent.', '÷ 100 = ' + money(ans, lang) + '.'];
    } else {
      var mw = pick(rng, [2, 3, 4, 5, 6, 8]) * (v === 'energy_gwh' ? pick(rng, [10, 50, 100]) : 1), hrs = ri(rng, 15, 45) * 100;
      var gwh = v === 'energy_gwh';
      params = { variant: v, mw: mw, hours: hrs }; ans = clean(mw * hrs / (gwh ? 1000 : 1)); unit = gwh ? 'GWh' : 'MWh';
      var sh = N(hrs, lang);
      if (isNl) {
        prompt = (gwh ? 'Een windpark' : 'Een windturbine') + ' van ' + mw + ' MW draait ' + sh + ' vollasturen per jaar. Hoeveel ' + unit + ' stroom levert ' + (gwh ? 'het' : 'hij') + ' per jaar?';
        nlText = { hours: sh }; hint = 'in ' + unit;
      } else {
        prompt = 'A ' + mw + ' MW ' + (gwh ? 'wind farm' : 'wind turbine') + ' runs the equivalent of ' + sh + ' hours a year at full power. How many ' + unit + ' does it produce a year?';
        hint = 'in ' + unit;
      }
      sol = ['Energy = power × time: ' + mw + ' MW × ' + sh + ' h = ' + N(mw * hrs, lang) + ' MWh.'].concat(gwh ? ['÷ ' + N(1000, lang) + ' = ' + N(ans, lang) + ' GWh.'] : []);
    }
    if (isNl) { params.nl_text = nlText; }
    return {
      lang: lang, params: params, prompt: prompt, answer: ans, unit: unit, unit_hint: hint, tags: TAGS, solution: sol,
      sowhat: isNl ? 'Eenheden zijn een ketting: kW × uur = kWh, 1.000 kWh = 1 MWh, 100 cent = 1 euro. Schrijf de eenheden mee en laat ze tegen elkaar wegvallen.'
        : 'Units form a chain: kW × hours = kWh, 1,000 kWh = 1 MWh, 100 cents = 1 euro. Write the units down and cancel them, like in a lab calculation.'
    };
  }

  // ---- 7. ratios between magnitudes ----------------------------------------------------------
  function ratio(rng, L) {
    var lang = langFor(rng, L), q = pick(rng, L <= 2 ? [10, 20, 50, 100, 200, 500, 1000] : [15, 25, 40, 75, 120, 250, 400, 1500, 2500]);
    var b = clean(ri(rng, 2, L <= 3 ? 9 : 48) * pow10(ri(rng, 5, 7))), a = clean(b * q);
    if (C.sigSplit(a)[0] > 9999) { return null; }
    var sa = C.scaled(a, lang, 'word', 1e3), sb = C.scaled(b, lang, 'word', 1e3), params = { a: a, b: b }, prompt;
    if (lang === 'nl') { prompt = 'Hoe vaak past ' + sb + ' in ' + sa + '?'; params.nl_text = { a: sa, b: sb }; }
    else { prompt = 'How many times bigger is ' + sa + ' than ' + sb + '?'; }
    var ans = clean(a / b), s1 = C.sigSplit(a), s2 = C.sigSplit(b);
    return {
      lang: lang, params: params, prompt: prompt, answer: ans, unit: '×', unit_hint: lang === 'nl' ? 'aantal keer' : 'number of times', tags: TAGS,
      solution: [(lang === 'nl' ? 'Cijfers: ' : 'Digits: ') + s1[0] + ' ÷ ' + s2[0] + ' = ' + N(s1[0] / s2[0], lang, 4) + '; ' + (lang === 'nl' ? 'nullen' : 'zeros') + ': 10^' + (s1[1] - s2[1]) + '.', '= ' + N(ans, lang, 4) + '×.'],
      sowhat: lang === 'nl' ? 'Verhoudingen tussen ordegroottes zijn de basis van elke sanity check: is dit getal 10× of 1.000× zo groot als het andere?'
        : 'Ratios between magnitudes are the core of every sanity check: is this number 10× or 1,000× the other one?'
    };
  }

  var GEN = { convert_en: convertEn, convert_nl: convertNl, false_friend: falseFriend, per_unit: perUnit, period: period, split12: split12, convert_calc: convertCalc, unit_sense: unitSense, ratio: ratio };
  /* What changes per level, in plain words (shown in the Levels view; checked against the code by tests). */
  var LEVEL_NOTES = [
    'Interview level: clean numbers, exact answers. Single-digit amounts between neighbouring scale steps (thousand to million), per month versus per year, per unit versus total, and ÷12 split into two easy parts.',
    'Interview level: one-decimal amounts, Dutch scale words (miljard), the ratio between two magnitudes, quarters, and unit conversions inside one calculation (units to packs, litres to gallons, per person to per household).',
    'Interview level: jumps of two scale steps, false friends (Dutch biljoen is a trillion), unit sense checks, and multi-year conversions. Still clean, exact answers.',
    'Beyond typical interview level (deliberate overtraining, never blocks a gate): semi-awkward numbers you can still solve in three mental steps, week-to-year conversions, ÷12 with a plain answer field.',
    'Beyond typical interview level (deliberate overtraining, never blocks a gate): same kinds as level 4 under a tighter time target; speed of spotting the scale is what is trained.'
  ];
  function kindsFor(level) {
    var k = ['convert_en', 'period', 'per_unit', 'convert_calc'];
    if (level >= 2) { k = k.concat(['convert_nl', 'ratio']); }
    if (level >= 3) { k = k.concat(['false_friend', 'unit_sense']); }
    k.push('split12');   // about 1 item in 5
    return k;
  }
  return {
    module: 'scale', title: 'Scale & Units', kinds: Object.keys(GEN), kindsFor: kindsFor, levelNotes: LEVEL_NOTES,
    generate: C.makeGenerate('scale', GEN, kindsFor), mulberry32: C.mulberry32
  };
});
