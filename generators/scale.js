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
      solution: ['1 ' + from + ' = ' + en(EN_S[from] / EN_S[to], 6) + ' ' + to + ' (' + (k > 0 ? k + ' zeros more' : -k + ' zeros fewer') + ').',
        en(m) + ' × ' + en(EN_S[from] / EN_S[to], 6) + ' = ' + en(ans, 6) + ' ' + to + '.'],
      sowhat: 'Thousand → million → billion → trillion: each step is ×1,000 (three zeros). Convert everything to one scale before you add or compare.'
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
      solution: ['1 ' + from + ' = ' + nl(NL_S[from] / NL_S[to], 6) + ' ' + to + '.', nl(m) + ' × ' + nl(NL_S[from] / NL_S[to], 6) + ' = ' + nl(ans, 6) + ' ' + to + '.'],
      sowhat: 'Duizend → miljoen → miljard → biljoen: elke stap is ×1.000. Een "miljard" is een Engelse "billion", een "biljoen" een Engelse "trillion".'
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

  // ---- 5. periods (monthly <-> annual) -------------------------------------------------------
  function period(rng, L) {
    var lang = langFor(rng, L), pairs;
    if (L === 1) { pairs = [['month', 'year'], ['year', 'month']]; }
    else if (L === 2) { pairs = [['month', 'year'], ['year', 'month'], ['week', 'year'], ['quarter', 'year'], ['year', 'quarter']]; }
    else if (L === 3) { pairs = [['week', 'year'], ['day', 'year'], ['year', 'week'], ['quarter', 'month'], ['month', 'year']]; }
    else { pairs = [['week', 'month'], ['day', 'month'], ['year', 'day'], ['month', 'week'], ['quarter', 'week'], ['day', 'year']]; }
    var pr = pick(rng, pairs), from = pr[0], to = pr[1];
    var val;
    if (PER_YEAR[from] < PER_YEAR[to]) { val = clean(PER_YEAR[to] / PER_YEAR[from] * ri(rng, 2, 99) * pow10(ri(rng, 1, L >= 4 ? 5 : 4))); }
    else { val = clean(ri(rng, 11, 99) * pow10(ri(rng, 1, L >= 4 ? 4 : 3))); }
    if (C.sigSplit(val)[0] > 99999) { val = C.roundSig(val, 3); }
    var ans = clean(val * PER_YEAR[from] / PER_YEAR[to]), sv = money(val, lang, 'word'), prompt, sol, params = { value: val, from: from, to: to };
    var f = PER_YEAR[from] / PER_YEAR[to];
    if (lang === 'nl') {
      prompt = 'Een webwinkel heeft ' + sv + ' omzet per ' + PERIOD_NL[from] + '. Hoeveel is dat per ' + PERIOD_NL[to] + '? (Reken met 52 weken, 365 dagen en 12 maanden per jaar.)';
      params.nl_text = { value: sv };
      sol = ['Per jaar: ' + PER_YEAR[from] + ' ' + (PER_YEAR[from] > 1 ? PLURAL_NL[from] : PERIOD_NL[from]) + '; per ' + PERIOD_NL[to] + ': ÷ ' + PER_YEAR[to] + '.','Factor = ' + PER_YEAR[from] + ' ÷ ' + PER_YEAR[to] + ' = ' + nl(f, 4) + '; ' + sv + ' × ' + nl(f, 4) + ' = € ' + nl(ans, 2) + '.'];
    } else {
      prompt = 'An online shop takes ' + sv + ' of revenue per ' + from + '. How much is that per ' + to + '? (Use 52 weeks, 365 days and 12 months a year.)';
      sol = ['Per year there are ' + PER_YEAR[from] + ' ' + from + (PER_YEAR[from] > 1 ? 's' : '') + ' and ' + PER_YEAR[to] + ' ' + to + (PER_YEAR[to] > 1 ? 's' : '') + '.', 'Factor = ' + PER_YEAR[from] + ' ÷ ' + PER_YEAR[to] + ' = ' + en(f, 4) + '; ' + sv + ' × ' + en(f, 4) + ' = €' + en(ans, 2) + '.'];
    }
    return {
      lang: lang, params: params, prompt: prompt, answer: ans, unit: '€', unit_hint: lang === 'nl' ? 'in € per ' + PERIOD_NL[to] : 'in € per ' + to,
      tags: TAGS, solution: sol,
      sowhat: lang === 'nl' ? 'Zet alle bedragen in dezelfde periode voordat je ze vergelijkt: een maandbedrag naast een jaarbedrag is een klassieke ×12-fout.'
        : 'Put every figure on the same time basis before comparing: a monthly number next to an annual one is the classic ×12 error.'
    };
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

  var GEN = { convert_en: convertEn, convert_nl: convertNl, false_friend: falseFriend, per_unit: perUnit, period: period, unit_sense: unitSense, ratio: ratio };
  /* What changes per level, in plain words (shown in the Levels view; checked against the code by tests). */
  var LEVEL_NOTES = [
    'Single-digit amounts between neighbouring scale steps (thousand to million), plus per month versus per year and per unit versus total.',
    'One-decimal amounts and abbreviations ($4.5m). Adds Dutch scale words (miljard) and the ratio between two magnitudes (is it 10× or 1,000×?).',
    'Jumps of two scale steps and mixed number shapes. Adds false friends (Dutch biljoen is a trillion, not a billion) and unit sense checks (does this number make sense?).',
    'Small decimals (0.34) and three-digit amounts (≈ 450) to convert; the traps get less obvious.',
    'Same kinds as level 4; only the time target tightens, so the speed of spotting the scale is what is trained.'
  ];
  function kindsFor(level) {
    var k = ['convert_en', 'period', 'per_unit'];
    if (level >= 2) { k = k.concat(['convert_nl', 'ratio']); }
    if (level >= 3) { k = k.concat(['false_friend', 'unit_sense']); }
    return k;
  }
  return {
    module: 'scale', title: 'Scale & Units', kinds: Object.keys(GEN), kindsFor: kindsFor, levelNotes: LEVEL_NOTES,
    generate: C.makeGenerate('scale', GEN, kindsFor), mulberry32: C.mulberry32
  };
});
