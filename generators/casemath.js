/* Case Gym trainer, module B: Case Math (word problems, two steps: setup, then number).
 * generate(level 1..5, rng[, {kind}]) -> item with setup_options (4, one correct) and setup_correct.
 * Node: module.exports; browser: window.GymGen.casemath.
 * Answers are exact functions of item.params (tests/test_generators.py recomputes them in Python). */
(function (root, factory) {
  var C = (typeof module === 'object' && module.exports) ? require('./common.js') : root.GymGen.common;
  var mod = factory(C);
  if (typeof module === 'object' && module.exports) { module.exports = mod; }
  else { root.GymGen = root.GymGen || {}; root.GymGen.casemath = mod; }
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  var ri = C.ri, pick = C.pick, clean = C.clean, pow10 = C.pow10;
  var TAGS = ['setup', '% base', 'scale', 'arithmetic slip', 'misread'];

  function n(x, d) { return C.num(x, 'en', d === undefined ? 2 : d); }
  function eur(x, L) { return C.money(x, 'en', L >= 4 ? 'abbr' : 'word'); }
  function big(x) { return Math.abs(x) >= 1e6 ? C.scaled(x, 'en', 'word') : n(x); }
  function p(x) { return C.pct(x); }
  // why_wrong: one line per distractor, tied to its typical error (shown on a setup miss)
  var WHY = {
    'Fixed costs ÷ (price × variable cost %)': 'Variable cost % is a share of price: the margin per unit is price × (1 − that %), not price × that %.',
    'Fixed costs ÷ price': 'Price is revenue per unit, not profit per unit: each unit first pays its own variable cost, so only price − variable cost goes to fixed costs.',
    'Fixed costs × variable cost % ÷ price': 'Multiplying fixed costs by a percentage has no meaning here: fixed costs are covered by the margin per unit, so divide by it.',
    '(Fixed costs ÷ price) × variable cost %': 'This scales the wrong quantity: breakeven is fixed costs ÷ margin per unit, with no extra percentage on top.',
    'Monthly fixed costs ÷ (price − variable cost per unit)': 'Monthly costs over a per-unit margin give units per month, not per year: the question asks per year (× 12).',
    'Monthly fixed costs × 12 ÷ price': 'Price ignores the variable cost: use the margin (price − variable cost) per unit.',
    'Monthly fixed costs ÷ 12 ÷ (price − variable cost per unit)': 'Monthly costs are already per month: dividing by 12 again shrinks the answer 12×. To go to a year you multiply by 12.',
    'Monthly fixed costs × 12 ÷ variable cost per unit': 'Variable cost is what each unit costs, not what it contributes: divide by price − variable cost.',
    'Fixed costs ÷ (price − variable cost per unit) + target profit': 'Target profit is euros, units are units: add the profit to the amount to cover first, then divide by the margin.',
    '(Fixed costs − target profit) ÷ (price − variable cost per unit)': 'A target profit must be earned on top of the fixed costs, so it is added, not subtracted.',
    '(Fixed costs + target profit) ÷ price': 'Price is revenue per unit, not what is left per unit after variable costs: use price − variable cost.',
    'Fixed costs ÷ (price − variable cost per unit)': 'That is plain breakeven: it forgets that the target profit must be earned on top of the fixed costs.',
    'Fixed costs ÷ variable cost per unit': 'Variable cost is what each unit costs, not what it contributes: divide by price − variable cost.',
    '(Fixed costs + variable cost per unit) ÷ price': 'Variable cost is paid on every unit, so it belongs in the per-unit margin, not added once to fixed costs.',
    'Fixed costs × (price − variable cost per unit)': 'Costs are covered by dividing by the margin per unit: multiplying gives euros squared, not a number of units.',
    'Annual savings ÷ investment': 'Upside down: payback is how many years of savings repay the investment, so investment ÷ annual savings.',
    'Investment ÷ (annual savings × 12)': 'Annual savings are already per year: × 12 turns them into 12 years of savings.',
    'Investment × annual savings': 'Multiplying gives euros squared: payback is a division, investment ÷ savings per year.',
    '(Investment − annual savings) ÷ annual savings': 'This subtracts the first year of savings: payback counts every year from the start, investment ÷ savings.',
    'Investment ÷ (deliveries × saving per delivery)': 'This forgets the yearly licence: the net saving is deliveries × saving − licence.',
    'Investment ÷ saving per delivery': 'Saving per delivery is one delivery: multiply by the number of deliveries per year to get the yearly saving.',
    'Investment ÷ (deliveries × saving per delivery + yearly licence)': 'The licence is a cost: it reduces the yearly saving, so subtract it.',
    '(Investment + yearly licence) ÷ deliveries': 'This mixes one-off and yearly amounts and drops the saving per delivery: payback is investment ÷ net yearly saving.',
    'Investment ÷ monthly savings': 'Monthly savings give payback in months, not years: multiply by 12 first (or divide the answer by 12).',
    'Investment × 12 ÷ monthly savings': 'Multiplying the investment by 12 inflates payback 12×: put the 12 on the monthly savings.',
    'Monthly savings × 12 ÷ investment': 'Upside down: payback is investment ÷ yearly savings.',
    'Investment ÷ (monthly savings ÷ 12)': 'A month is 1/12 of a year, so a yearly saving is monthly × 12, not ÷ 12.',
    '(Revenue − costs) ÷ costs': 'Margin is always relative to revenue, not to costs: that ratio is a markup.',
    'Costs ÷ revenue': 'That is the cost share, not the margin: the margin is what is left, (revenue − costs) ÷ revenue.',
    '(Revenue − costs) ÷ (revenue + costs)': 'The denominator is revenue alone: adding costs to it has no meaning.',
    'Revenue ÷ costs': 'That is a ratio of revenue to costs, not a share of revenue left over as profit.',
    '(Revenue − cost of goods) ÷ revenue': 'This is the gross margin: it forgets the other costs that are also taken out before profit.',
    '(Revenue − cost of goods − other costs) ÷ (cost of goods + other costs)': 'Profit margin is relative to revenue, not to total costs.',
    '(Cost of goods + other costs) ÷ revenue': 'That is the share of revenue that goes on costs: the margin is what is left over.',
    '(Revenue − other costs) ÷ revenue': 'This forgets the cost of goods: both cost types come off revenue.',
    '(price − variable cost) ÷ price': 'This is the margin per unit, not the margin on the whole business: fixed costs and volume are missing.',
    '(units × (price − variable cost) − fixed costs) ÷ fixed costs': 'Margin is relative to revenue, not to fixed costs.',
    '(units × price − fixed costs) ÷ (units × price)': 'This forgets the variable costs: profit = units × (price − variable cost) − fixed costs.',
    '(units × (price − variable cost) − fixed costs) ÷ (units × variable cost)': 'Margin is relative to revenue (units × price), not to variable costs.',
    'Households × spend per household per year': 'Not every household buys: multiply by the share that does first.',
    'Households × share with a dog × spend ÷ 12': 'The spend is already per year: dividing by 12 turns it into a monthly figure.',
    'Households ÷ share with a dog × spend': 'A share multiplies the number of households that qualify: dividing by it makes the market bigger, not smaller.',
    'Households × share with a dog': 'That is the number of dog owners, not a market size in euros: multiply by spend as well.',
    'Households × share subscribing × monthly fee': 'The fee is per month while the market is asked per year: multiply by 12.',
    'Households × monthly fee × 12': 'Not every household subscribes: apply the subscribing share.',
    'Households × share subscribing × monthly fee ÷ 12': 'To go from per month to per year you multiply by 12, not divide.',
    'Households × share subscribing × monthly fee × 52': 'A monthly fee has 12 payments a year, not 52 (that is weeks).',
    'People × share buying × cups per week × price': 'Cups are per week: a year has 52 weeks, so multiply by 52.',
    'People × share buying × cups per week × 12 × price': 'Cups per week × 12 mixes weeks and months: a year has 52 weeks.',
    'People × cups per week × 52 × price': 'Not everyone buys coffee at a café: apply the share first.',
    'People × share buying × 52 × price': 'This forgets the cups per week: 52 weeks × cups per week = cups a year.',
    'People × share with a garden × spend': 'Gardens belong to households, not people: convert people to households first.',
    'People × people per household × share with a garden × spend': 'People per household is a divisor: households = people ÷ people per household.',
    'People ÷ people per household × spend': 'Not every household has a garden: apply the share.',
    'People ÷ people per household × share with a garden × spend ÷ 12': 'The spend is already per year: do not divide by 12.',
    'People ÷ people per household × ownership share × lifetime × price': 'Multiplying by lifetime counts the stock many times: yearly sales = stock ÷ lifetime.',
    'People ÷ people per household × ownership share × price': 'That is the value of the stock owned, not what is sold per year: divide by the lifetime.',
    'People × ownership share ÷ lifetime × price': 'Ownership is per household, not per person: convert people to households first.',
    'People ÷ people per household ÷ lifetime × price': 'This forgets the ownership share: not every household owns one.',
    'Our sales ÷ (market − our sales)': 'Market share is relative to the whole market, which already includes us.',
    'Market ÷ our sales': 'Upside down: share = our sales ÷ market.',
    '(Market − our sales) ÷ market': 'That is the share of everyone else, not ours.',
    'Our sales ÷ market ÷ 12': 'Dividing by 12 changes the period, not the share: a share has no time basis once both figures are per year.',
    'Market size ÷ market share': 'Upside down: our sales = market × share.',
    'Market size × (1 − market share)': 'That is what the others sell, not us.',
    'Market size × market share ÷ 12': 'This gives a monthly figure: the question asks per year.',
    'Market size ÷ (1 − market share)': 'Dividing by (1 − share) has no meaning here: our sales are share × market.',
    'Client ÷ (A + B + others)': 'The client is part of the market: compare with the total, which includes it.',
    'Client ÷ A': 'That compares with one rival, not the whole market.',
    'Client ÷ (client + A + B)': 'This leaves out the other players: the total market includes them.',
    '(A + B + others) ÷ client': 'Upside down and with the wrong total: share = client ÷ whole market.',
    'Our revenue ÷ units sold in market': 'Revenue in euros over units sold is a price, not a share: convert revenue to units first.',
    'Our revenue × average price ÷ units sold in market': 'Revenue × price has no meaning: to get our units divide revenue by price.',
    'Units sold in market × average price ÷ our revenue': 'This compares market revenue with ours, upside down.',
    'Our revenue ÷ average price': 'That gives our units, not a share: divide by the units of the whole market.',
    'New cups × profit per new cup − new cups × cannibalised share × profit per regular cup': 'This is the correct setup except for the campaign cost, which also comes off.',
    'Members ÷ churn rate': 'Churn is a rate per period: members lost per period = members × churn.',
    'Members × (1 − churn rate)': 'That is the members who stay, not the ones who leave.',
    'Members × churn rate × 12': 'The rate already tells the period: do not multiply by 12 unless the churn is monthly and the answer yearly.',
    'Members ÷ (1 − churn rate)': 'Dividing by the retention rate has no meaning: members lost = members × churn.',
    'E-bikes in use × average lifetime': 'Replacements per year = stock ÷ lifetime, not stock × lifetime.',
    'E-bikes in use ÷ (lifetime × 12)': 'The lifetime is in years: do not convert it to months for a yearly answer.',
    'E-bikes in use × (1 − 1 ÷ lifetime)': 'That is the stock that survives a year, not the ones replaced.',
    'Average lifetime ÷ e-bikes in use': 'Upside down: replacements per year = stock ÷ lifetime.',
    'Customers × growth target': 'Growth is net: you also have to replace the customers lost to churn.',
    'Customers × (growth target − churn rate)': 'That is net growth: gross additions must cover growth plus the churn you replace.',
    'Customers × churn rate': 'That only replaces lost customers: it forgets the growth target.',
    'Customers × (1 + growth target) ÷ churn rate': 'This mixes growth and churn as a ratio: additions = customers × (growth + churn).',
    'Monthly fee ÷ monthly churn rate': 'Lifetime value uses profit, not revenue: take the margin on the fee.',
    'Monthly profit × monthly churn rate': 'Lifetime value = monthly profit × expected lifetime = profit ÷ churn, not × churn.',
    'Monthly profit × 12 ÷ monthly churn rate': 'Monthly profit ÷ monthly churn already counts months: do not multiply by 12 as well.',
    'Monthly fee × monthly churn rate': 'Multiplying by the churn rate shrinks revenue instead of adding up the lifetime.',
    'Capacity ÷ utilisation': 'Utilisation is a share of capacity actually used: output = capacity × utilisation.',
    'Capacity × (1 − utilisation)': 'That is the unused capacity, not the output.',
    'Capacity − utilisation': 'A capacity and a percentage have different units: they cannot be subtracted.',
    'Capacity ÷ output': 'That gives 1 ÷ utilisation: utilisation = output ÷ capacity.',
    '(Capacity − output) ÷ capacity': 'That is the unused share, not the used share.',
    '(Capacity − output) ÷ output': 'Utilisation is relative to capacity, not to output.',
    'Demand ÷ capacity per machine': 'This assumes the machines run at 100%: utilisation reduces the effective capacity.',
    'Demand × utilisation ÷ capacity per machine': 'Utilisation lowers what a machine delivers, so it raises the number of machines needed: divide by it.',
    'Demand ÷ (capacity per machine × (1 − utilisation))': 'Utilisation is the share used, not the share lost.',
    'Capacity per machine × utilisation ÷ demand': 'Upside down: machines needed = demand ÷ effective capacity per machine.',
    'Hours per day × 60 ÷ minutes per scan × days per year': 'This forgets utilisation: the machine is not busy all day.',
    'Hours per day ÷ minutes per scan × days per year × utilisation': 'Hours and minutes mix: convert the hours to minutes first (× 60).',
    'Hours per day × 60 × minutes per scan × days per year × utilisation': 'Scans per day = minutes available ÷ minutes per scan, not times.',
    'Hours per day × 60 ÷ minutes per scan × days per year ÷ utilisation': 'Utilisation reduces the number of scans: multiply by it, do not divide.',
    'Annual cash × discount rate': 'A perpetuity is worth cash ÷ rate: multiplying by the rate gives a tiny number.',
    'Annual cash ÷ (1 + discount rate)': 'That discounts a single payment by one year: a perpetuity is cash ÷ rate.',
    'Annual cash × (1 + discount rate)': 'That compounds one payment forward: a perpetuity is cash ÷ rate.',
    'Annual cash ÷ (1 − discount rate)': 'The perpetuity formula is cash ÷ rate, not cash ÷ (1 − rate).',
    'Toll revenue ÷ discount rate': 'Costs come off first: value = (revenue − running costs) ÷ rate.',
    '(Toll revenue − running costs) × discount rate': 'A perpetuity is divided by the rate, not multiplied.',
    'Toll revenue ÷ discount rate − running costs': 'Running costs recur every year, so they also need ÷ rate: take them off before dividing.',
    '(Toll revenue + running costs) ÷ discount rate': 'Costs reduce the cash: subtract them.',
    "Next year's cash ÷ (discount rate + growth rate)": 'Growth raises value: the divisor is rate − growth.',
    "Next year's cash ÷ discount rate": 'This ignores growth: with growth the divisor is rate − growth.',
    "Next year's cash × (1 + growth rate) ÷ discount rate": "Next year's cash already includes the growth: do not add another year of it.",
    "Next year's cash × (discount rate − growth rate)": 'You divide by (rate − growth), not multiply.',
    'Fixed costs ÷ loaves': 'That is only the fixed cost per loaf: the variable cost per loaf comes on top.',
    '(Fixed costs + variable cost per loaf) ÷ loaves': 'Variable cost is per loaf and must not be added once to fixed costs: add it after dividing.',
    'Fixed costs × variable cost per loaf ÷ loaves': 'Multiplying fixed and variable costs has no meaning: fixed ÷ loaves + variable per loaf.',
    'Variable cost per loaf × loaves ÷ fixed costs': 'Upside down: cost per loaf = fixed ÷ loaves + variable.',
    'Fixed costs ÷ old volume + variable cost per loaf': 'The fixed costs spread over the new volume: use the volume the question asks about.',
    'Fixed costs ÷ new volume': 'That leaves out the variable cost per loaf.',
    '(Fixed costs + variable cost per loaf) ÷ new volume': 'Variable cost is per loaf: do not add it once to fixed costs.',
    'Fixed costs ÷ (new volume − old volume) + variable cost per loaf': 'Fixed costs are spread over all loaves, not only the extra ones.',
    'Fixed costs ÷ monthly loaves + variable cost per loaf': 'Fixed costs are yearly while the loaves are monthly: the units must match.',
    'Fixed costs ÷ 12 ÷ monthly loaves': 'This still misses the variable cost per loaf.',
    '(Fixed costs + variable cost per loaf) ÷ (monthly loaves × 12)': 'Variable cost is per loaf: do not add it once to fixed costs.',
    'Fixed costs × 12 ÷ monthly loaves + variable cost per loaf': 'Fixed costs are already yearly: multiplying by 12 overstates them.',
    'Price change − volume loss': 'Revenue = price × volume, so the effects multiply: (1 + price change) × (1 − volume loss) − 1.',
    'Price change only (volume does not matter)': 'Volume matters: revenue is price × volume.',
    '(1 + price change) ÷ (1 − volume loss) − 1': 'Both effects multiply, they do not divide.',
    '(1 − price change) × (1 + volume loss) − 1': 'The signs are the wrong way round: a price rise is +, a volume loss is −.',
    'Old volume × price increase in €': 'This forgets the volume lost: new volume × new price vs old.',
    'New volume × new price − old volume × old price': 'The change in revenue is not the change in profit: variable costs also change with the volume.',
    'New volume × (new price − variable cost) − old volume × old price': 'Old profit is the margin per unit, not the price: use (old price − variable cost) for the old volume.',
    'Old volume × (new price − variable cost) − old volume × (old price − variable cost)': 'This keeps the volume at the old level: the volume has fallen.',
    'New cups × profit per new cup': 'Some of those buyers would have bought a regular latte anyway: subtract their lost profit.',
    'New cups × (profit per new cup − profit per regular cup)': 'The cannibalised share only: not all buyers would have bought a regular latte.',
    'New cups × (1 − cannibalised share) × profit per new cup': 'The cannibalised buyers still cost the profit of the regular latte they stop buying.',
    'New cups × cannibalised share × (profit per new cup − profit per regular cup)': 'This counts the net gain on the cannibalised buyers only and drops the gain on the genuinely new ones.'
  };
  function D(text, error, why) {
    var w = why || WHY[text] || WHY[String(text).replace(/ − campaign cost$/, '')] || '';
    return { text: text, error: error || 'setup', why: w };
  }
  function variantFor(rng, L, table) { return pick(rng, table[L]); }

  // ---- 1. breakeven volume -------------------------------------------------------------------
  var PRODUCTS = [
    [60, ['meal kit', 'bag of premium coffee beans', 'water-filter cartridge', 'phone case']],
    [400, ['smart thermostat', 'pair of running shoes', 'air purifier', 'child car seat']],
    [1e9, ['electric bike', 'heat pump', 'dishwasher', 'hearing aid']]
  ];
  function productFor(rng, price) {
    for (var i = 0; i < PRODUCTS.length; i++) { if (price <= PRODUCTS[i][0]) { return pick(rng, PRODUCTS[i][1]); } }
    return 'product';
  }
  function breakeven(rng, L) {
    var v = variantFor(rng, L, { 1: ['basic'], 2: ['basic'], 3: ['basic'], 4: ['basic', 'var_pct'], 5: ['var_pct', 'target', 'monthly_fixed'] });
    var c, q, price, vc, params, prompt, correct, ds, steps, ans;
    if (L === 1) { c = pick(rng, [10, 20, 30, 40]); q = ri(rng, 2, 9) * 1000; }
    else if (L === 2) { c = ri(rng, 5, 40); q = ri(rng, 11, 99) * 1000; }
    else if (L === 3) { c = ri(rng, 4, 60) * 5; q = ri(rng, 2, 9) * pow10(ri(rng, 4, 5)); }
    else { c = ri(rng, 4, 60) * 10; q = ri(rng, 11, 99) * pow10(ri(rng, 3, 4)); }
    var intro;
    if (v === 'var_pct') {
      var vp = pick(rng, [50, 60, 75, 80]);
      if (vp === 60 && c % 2) { c += 1; }
      price = clean(c / (1 - vp / 100));
      var fixed = clean(c * q);
      params = { variant: v, fixed: fixed, price: price, var_pct: vp };
      intro = 'A company sells a ' + productFor(rng, price) + ' for ' + eur(price, 1) + '. Making each one costs ' + p(vp) + ' of the price (variable cost: it rises with every unit made). ';
      prompt = intro + 'Fixed costs (rent, staff, machines: the same however many units are sold) are ' + eur(fixed, L) + ' a year. How many units a year to break even (profit of zero)?';
      correct = 'Fixed costs ÷ (price × (1 − variable cost %))';
      ds = [D('Fixed costs ÷ (price × variable cost %)', '% base'), D('Fixed costs ÷ price'), D('Fixed costs × variable cost % ÷ price'), D('(Fixed costs ÷ price) × variable cost %')];
      ans = fixed / (price * (1 - vp / 100));
      steps = ['Contribution per unit (what each sale adds towards fixed costs) = price × (1 − ' + p(vp) + ') = ' + eur(price, 1) + ' × ' + n(1 - vp / 100) + ' = ' + eur(c, 1) + '.',
        'Breakeven = ' + eur(fixed, 1) + ' ÷ ' + eur(c, 1) + ' = ' + n(ans) + ' units a year.'];
    } else {
      price = c + (L <= 2 ? pick(rng, [5, 10, 15, 20, 25]) : ri(rng, 2, 40) * (L === 3 ? 5 : 10));
      vc = price - c;
      var F, T = 0, Fm = 0;
      if (v === 'target') {
        var q2 = ri(rng, 2, 5) * Math.round(q / 10);
        F = clean(c * q); T = clean(c * q2);
        params = { variant: v, fixed: F, price: price, var: vc, target: T };
        ans = (F + T) / (price - vc);
      } else if (v === 'monthly_fixed') {
        Fm = clean(c * ri(rng, 2, 40) * 500);
        params = { variant: v, fixed_month: Fm, price: price, var: vc };
        ans = Fm * 12 / (price - vc);
      } else {
        F = clean(c * q);
        params = { variant: v, fixed: F, price: price, var: vc };
        ans = F / (price - vc);
      }
      intro = 'A company sells a ' + productFor(rng, price) + ' for ' + eur(price, 1) + '. Making each one costs ' + eur(vc, 1) + ' in materials and labour (variable cost: it rises with every unit made). ';
      if (v === 'monthly_fixed') {
        prompt = intro + 'Fixed costs (rent, staff, machines: the same however many units are sold) are ' + eur(Fm, L) + ' per MONTH. How many units a YEAR to break even (profit of zero)?';
        correct = 'Monthly fixed costs × 12 ÷ (price − variable cost per unit)';
        ds = [D('Monthly fixed costs ÷ (price − variable cost per unit)', 'scale'), D('Monthly fixed costs × 12 ÷ price'), D('Monthly fixed costs ÷ 12 ÷ (price − variable cost per unit)', 'scale'), D('Monthly fixed costs × 12 ÷ variable cost per unit')];
        steps = ['Contribution per unit = ' + eur(price, 1) + ' − ' + eur(vc, 1) + ' = ' + eur(c, 1) + '.',
          'Fixed costs per year = ' + eur(Fm, 1) + ' × 12 = ' + eur(Fm * 12, 1) + '.',
          'Breakeven = ' + eur(Fm * 12, 1) + ' ÷ ' + eur(c, 1) + ' = ' + n(ans) + ' units a year.'];
      } else if (v === 'target') {
        prompt = intro + 'Fixed costs (the same however many units are sold) are ' + eur(F, L) + ' a year, and the owners want a profit of ' + eur(T, L) + ' a year. How many units a year are needed?';
        correct = '(Fixed costs + target profit) ÷ (price − variable cost per unit)';
        ds = [D('Fixed costs ÷ (price − variable cost per unit) + target profit'), D('(Fixed costs − target profit) ÷ (price − variable cost per unit)'), D('(Fixed costs + target profit) ÷ price'), D('Fixed costs ÷ (price − variable cost per unit)')];
        steps = ['Contribution per unit = ' + eur(price, 1) + ' − ' + eur(vc, 1) + ' = ' + eur(c, 1) + '.',
          'The contribution must cover fixed costs AND the target: ' + eur(F, 1) + ' + ' + eur(T, 1) + ' = ' + eur(F + T, 1) + '.',
          'Units = ' + eur(F + T, 1) + ' ÷ ' + eur(c, 1) + ' = ' + n(ans) + ' units a year.'];
      } else {
        prompt = intro + 'Fixed costs (rent, staff, machines: the same however many units are sold) are ' + eur(F, L) + ' a year. How many units a year to break even (profit of zero)?';
        correct = 'Fixed costs ÷ (price − variable cost per unit)';
        ds = [D('Fixed costs ÷ price'), D('Fixed costs ÷ variable cost per unit'), D('(Fixed costs + variable cost per unit) ÷ price'), D('Fixed costs × (price − variable cost per unit)')];
        steps = ['Each unit contributes price − variable cost = ' + eur(price, 1) + ' − ' + eur(vc, 1) + ' = ' + eur(c, 1) + ' towards fixed costs (the "contribution per unit").',
          'Units needed = ' + eur(F, 1) + ' ÷ ' + eur(c, 1) + ' = ' + n(ans) + ' units a year.'];
      }
    }
    ans = clean(ans);
    var mult = pick(rng, [3, 4, 5, 10, 20]), share = 100 / mult;
    return {
      params: params, prompt: prompt, answer: ans, unit: 'units', unit_hint: 'units per year', tags: TAGS,
      setup: C.setupOptions(rng, correct, ds), solution: steps,
      sowhat: n(ans) + ' units a year is about ' + n(Math.round(ans / 365)) + ' a day. If the whole market were ' + big(ans * mult) + ' units a year, that is a ' + n(share, 1) + '% share just to break even: ' + (share >= 20 ? 'very ambitious for a new product, so challenge the plan.' : 'plausible, so the next question is how fast we can get there.')
    };
  }

  // ---- 2. payback ----------------------------------------------------------------------------
  function payback(rng, L) {
    var v = variantFor(rng, L, { 1: ['basic'], 2: ['basic'], 3: ['basic', 'derived'], 4: ['derived', 'monthly'], 5: ['derived', 'monthly'] });
    var y = pick(rng, L <= 2 ? [2, 3, 4, 5, 6, 8] : [1.5, 2, 2.5, 3, 4, 5, 6, 8]);
    var params, prompt, correct, ds, steps, S, I, ans;
    if (v === 'basic') {
      S = (L === 1 ? ri(rng, 2, 9) * 10000 : ri(rng, 11, 99) * pow10(ri(rng, 3, 4)));
      I = clean(S * y);
      params = { variant: v, investment: I, saving: S };
      prompt = 'A hospital buys a new lab analyser for ' + eur(I, L) + '. It cuts staff and reagent costs by ' + eur(S, L) + ' a year. How many years until the savings have paid back the purchase (the payback period)?';
      correct = 'Investment ÷ annual savings';
      ds = [D('Annual savings ÷ investment'), D('Investment ÷ (annual savings × 12)', 'scale'), D('Investment × annual savings'), D('(Investment − annual savings) ÷ annual savings')];
      ans = I / S;
      steps = ['Each year recovers ' + eur(S, 1) + ' of the ' + eur(I, 1) + '.', 'Payback = ' + eur(I, 1) + ' ÷ ' + eur(S, 1) + ' = ' + n(ans) + ' years.'];
    } else if (v === 'derived') {
      var u = ri(rng, 2, 9) * pow10(ri(rng, 4, 5)), s = pick(rng, [0.5, 1, 1.5, 2, 2.5, 3, 4]);
      var gross = clean(u * s), k = clean(C.roundSig(gross * pick(rng, [0.1, 0.2, 0.25, 0.4]), 2));
      S = clean(gross - k); I = clean(S * y);
      params = { variant: v, investment: I, deliveries: u, saving_per: s, licence: k };
      prompt = 'A delivery firm buys route-planning software for ' + eur(I, L) + '. It saves ' + eur(s, 1) + ' on each of its ' + big(u) + ' deliveries a year, but the licence costs ' + eur(k, L) + ' a year. Payback period in years?';
      correct = 'Investment ÷ (deliveries × saving per delivery − yearly licence)';
      ds = [D('Investment ÷ (deliveries × saving per delivery)'), D('Investment ÷ saving per delivery', 'scale'), D('Investment ÷ (deliveries × saving per delivery + yearly licence)'), D('(Investment + yearly licence) ÷ deliveries')];
      ans = I / (u * s - k);
      steps = ['Gross saving = ' + big(u) + ' × ' + eur(s, 1) + ' = ' + eur(gross, 1) + ' a year.', 'Net saving = ' + eur(gross, 1) + ' − ' + eur(k, 1) + ' = ' + eur(S, 1) + ' a year.', 'Payback = ' + eur(I, 1) + ' ÷ ' + eur(S, 1) + ' = ' + n(ans) + ' years.'];
    } else {
      var m = ri(rng, 2, 40) * 500;
      I = clean(m * 12 * y);
      params = { variant: v, investment: I, saving_month: m };
      prompt = 'A supermarket installs solar panels for ' + eur(I, L) + '. They cut its electricity bill by ' + eur(m, 1) + ' a MONTH. Payback period in YEARS?';
      correct = 'Investment ÷ (monthly savings × 12)';
      ds = [D('Investment ÷ monthly savings', 'scale'), D('Investment × 12 ÷ monthly savings', 'scale'), D('Monthly savings × 12 ÷ investment'), D('Investment ÷ (monthly savings ÷ 12)', 'scale')];
      ans = I / (m * 12);
      steps = ['Yearly saving = ' + eur(m, 1) + ' × 12 = ' + eur(m * 12, 1) + '.', 'Payback = ' + eur(I, 1) + ' ÷ ' + eur(m * 12, 1) + ' = ' + n(ans) + ' years.'];
    }
    ans = clean(ans);
    var life = pick(rng, [5, 8, 10, 15]);
    return {
      params: params, prompt: prompt, answer: ans, unit: 'years', unit_hint: 'in years', tags: TAGS,
      setup: C.setupOptions(rng, correct, ds), solution: steps,
      sowhat: 'Payback of ' + n(ans) + ' years. If the asset lasts about ' + life + ' years, ' + (ans < life / 2 ? 'it pays for itself well within its life: a strong case.' : (ans < life ? 'it pays back, but late in its life: the case is sensitive to the savings estimate.' : 'it never pays back: do not invest on these numbers.'))
    };
  }

  // ---- 3. margins ----------------------------------------------------------------------------
  function margin(rng, L) {
    var v = variantFor(rng, L, { 1: ['basic'], 2: ['basic'], 3: ['basic'], 4: ['split'], 5: ['split', 'unit'] });
    var params, prompt, correct, ds, steps, ans;
    if (v === 'basic') {
      var R = L <= 2 ? ri(rng, 2, 9) * pow10(ri(rng, 5, 6)) : ri(rng, 11, 99) * pow10(ri(rng, 5, 7));
      var m = L <= 2 ? pick(rng, [5, 10, 20, 25, 30, 40]) : ri(rng, 3, 35);
      var Cc = clean(R * (1 - m / 100));
      params = { variant: v, revenue: R, costs: Cc };
      prompt = 'A bakery chain had revenue (money in from sales) of ' + eur(R, L) + ' last year and total costs of ' + eur(Cc, L) + '. What is its profit margin (profit as a % of revenue)?';
      correct = '(Revenue − costs) ÷ revenue';
      ds = [D('(Revenue − costs) ÷ costs', '% base'), D('Costs ÷ revenue'), D('(Revenue − costs) ÷ (revenue + costs)', '% base'), D('Revenue ÷ costs')];
      ans = (R - Cc) / R * 100;
      steps = ['Profit = ' + eur(R, 1) + ' − ' + eur(Cc, 1) + ' = ' + eur(R - Cc, 1) + '.', 'Margin = profit ÷ REVENUE = ' + eur(R - Cc, 1) + ' ÷ ' + eur(R, 1) + ' = ' + n(ans, 1) + '%.'];
    } else if (v === 'split') {
      var R2 = ri(rng, 11, 99) * pow10(ri(rng, 6, 7));
      var g = pick(rng, [30, 40, 45, 50, 60]), o = ri(rng, 10, g - 5);
      var c1 = clean(R2 * (1 - g / 100)), c2 = clean(R2 * o / 100);
      params = { variant: v, revenue: R2, cogs: c1, opex: c2 };
      prompt = 'A furniture retailer has revenue of ' + eur(R2, L) + '. The goods it sells cost it ' + eur(c1, L) + ' to buy in, and its other running costs (rent, salaries, marketing) are ' + eur(c2, L) + '. What is its operating margin (profit after ALL these costs, as a % of revenue)?';
      correct = '(Revenue − cost of goods − other costs) ÷ revenue';
      ds = [D('(Revenue − cost of goods) ÷ revenue', 'misread'), D('(Revenue − cost of goods − other costs) ÷ (cost of goods + other costs)', '% base'), D('(Cost of goods + other costs) ÷ revenue'), D('(Revenue − other costs) ÷ revenue', 'misread')];
      ans = (R2 - c1 - c2) / R2 * 100;
      steps = ['Gross profit = ' + eur(R2, 1) + ' − ' + eur(c1, 1) + ' = ' + eur(R2 - c1, 1) + ' (' + g + '% gross margin).', 'Operating profit = ' + eur(R2 - c1, 1) + ' − ' + eur(c2, 1) + ' = ' + eur(R2 - c1 - c2, 1) + '.', 'Operating margin = ' + eur(R2 - c1 - c2, 1) + ' ÷ ' + eur(R2, 1) + ' = ' + n(ans, 1) + '%.'];
    } else {
      var Q = ri(rng, 2, 9) * pow10(ri(rng, 4, 5)), pr = ri(rng, 4, 20) * 5, cm = pick(rng, [0.4, 0.5, 0.6]);
      var vc = clean(pr * (1 - cm)), contrib = clean(Q * (pr - vc)), F = clean(C.roundSig(contrib * pick(rng, [0.3, 0.5, 0.6, 0.75]), 2));
      params = { variant: v, units: Q, price: pr, var: vc, fixed: F };
      prompt = 'A brewery sells ' + big(Q) + ' crates a year at ' + eur(pr, 1) + ' each. Each crate costs ' + eur(vc, 1) + ' to produce (variable cost), and fixed costs are ' + eur(F, L) + ' a year. Profit margin (profit as a % of revenue)?';
      correct = '(units × (price − variable cost) − fixed costs) ÷ (units × price)';
      ds = [D('(price − variable cost) ÷ price', 'misread'), D('(units × (price − variable cost) − fixed costs) ÷ fixed costs', '% base'), D('(units × price − fixed costs) ÷ (units × price)'), D('(units × (price − variable cost) − fixed costs) ÷ (units × variable cost)', '% base')];
      ans = (Q * (pr - vc) - F) / (Q * pr) * 100;
      steps = ['Revenue = ' + big(Q) + ' × ' + eur(pr, 1) + ' = ' + eur(Q * pr, 1) + '.', 'Contribution = ' + big(Q) + ' × (' + eur(pr, 1) + ' − ' + eur(vc, 1) + ') = ' + eur(contrib, 1) + '; profit = ' + eur(contrib, 1) + ' − ' + eur(F, 1) + ' = ' + eur(contrib - F, 1) + '.', 'Margin = ' + eur(contrib - F, 1) + ' ÷ ' + eur(Q * pr, 1) + ' = ' + n(ans, 1) + '%.'];
    }
    ans = clean(ans);
    return {
      params: params, prompt: prompt, answer: ans, unit: '%', unit_hint: 'in %', tags: TAGS,
      setup: C.setupOptions(rng, correct, ds), solution: steps,
      sowhat: 'A ' + n(ans, 1) + '% margin means €' + n(ans, 1) + ' profit per €100 of sales. A cost cut worth 1% of revenue would raise profit by about ' + n(100 / ans, 0) + '% (the thinner the margin, the stronger this effect).'
    };
  }

  // ---- 4. market sizing chains ---------------------------------------------------------------
  function marketSizing(rng, L) {
    var v = variantFor(rng, L, { 1: ['hh_spend'], 2: ['monthly'], 3: ['weekly', 'monthly'], 4: ['weekly', 'people_to_hh'], 5: ['people_to_hh', 'replacement'] });
    var params, prompt, correct, ds, steps, ans;
    var P = pick(rng, [10, 12, 16, 18, 20, 40, 60, 80]) * 1e6;
    if (v === 'hh_spend') {
      var H = ri(rng, 2, 9) * 1e6, s = pick(rng, [10, 20, 25, 30, 40, 50]), x = pick(rng, [100, 150, 200, 250, 300, 400, 500, 600]);
      params = { variant: v, households: H, share: s, spend: x };
      prompt = 'A country has ' + big(H) + ' households. ' + p(s) + ' of them own a dog. A dog-owning household spends ' + eur(x, 1) + ' a year on dog food. How big is the dog-food market per year (in €)?';
      correct = 'Households × share with a dog × spend per household per year';
      ds = [D('Households × spend per household per year', 'misread'), D('Households × share with a dog × spend ÷ 12', 'scale'), D('Households ÷ share with a dog × spend'), D('Households × share with a dog')];
      ans = H * s / 100 * x;
      steps = ['Dog-owning households = ' + big(H) + ' × ' + p(s) + ' = ' + big(H * s / 100) + '.', 'Market = ' + big(H * s / 100) + ' × ' + eur(x, 1) + ' = ' + eur(ans, 1) + ' a year.'];
    } else if (v === 'monthly') {
      var H2 = ri(rng, 2, 9) * 1e6, s2 = pick(rng, [20, 25, 30, 40, 50, 60]), f = pick(rng, [5, 8, 10, 12, 15]);
      params = { variant: v, households: H2, share: s2, fee_month: f };
      prompt = 'A country has ' + big(H2) + ' households. ' + p(s2) + ' pay for a music-streaming subscription at ' + eur(f, 1) + ' a month. What is the streaming market per YEAR (in €)?';
      correct = 'Households × share subscribing × monthly fee × 12';
      ds = [D('Households × share subscribing × monthly fee', 'scale'), D('Households × monthly fee × 12', 'misread'), D('Households × share subscribing × monthly fee ÷ 12', 'scale'), D('Households × share subscribing × monthly fee × 52', 'scale')];
      ans = H2 * s2 / 100 * f * 12;
      steps = ['Subscribers = ' + big(H2) + ' × ' + p(s2) + ' = ' + big(H2 * s2 / 100) + '.', 'Per month: ' + big(H2 * s2 / 100) + ' × ' + eur(f, 1) + ' = ' + eur(H2 * s2 / 100 * f, 1) + '.', 'Per year: × 12 = ' + eur(ans, 1) + '.'];
    } else if (v === 'weekly') {
      var s3 = pick(rng, [10, 20, 25, 30, 40]), cups = pick(rng, [1, 2, 3, 4, 5]), pr = pick(rng, [2.5, 3, 3.5, 4]);
      params = { variant: v, people: P, share: s3, per_week: cups, price: pr };
      prompt = 'A country has ' + big(P) + ' people. ' + p(s3) + ' of them buy coffee at a café, on average ' + cups + ' cup' + (cups > 1 ? 's' : '') + ' a week at ' + eur(pr, 1) + ' a cup. How big is the café-coffee market per year (in €)?';
      correct = 'People × share buying × cups per week × 52 × price';
      ds = [D('People × share buying × cups per week × price', 'scale'), D('People × share buying × cups per week × 12 × price', 'scale'), D('People × cups per week × 52 × price', 'misread'), D('People × share buying × 52 × price', 'misread')];
      ans = P * s3 / 100 * cups * 52 * pr;
      steps = ['Café-coffee buyers = ' + big(P) + ' × ' + p(s3) + ' = ' + big(P * s3 / 100) + '.', 'Cups a year = ' + big(P * s3 / 100) + ' × ' + cups + ' × 52 = ' + big(P * s3 / 100 * cups * 52) + '.', 'Market = × ' + eur(pr, 1) + ' = ' + eur(ans, 1) + ' a year.'];
    } else if (v === 'people_to_hh') {
      var h = pick(rng, [2, 2.5]), s4 = pick(rng, [10, 20, 25, 30, 40, 60]), sp = pick(rng, [50, 80, 120, 150, 200, 300]);
      params = { variant: v, people: P, hh_size: h, share: s4, spend: sp };
      prompt = 'A country has ' + big(P) + ' people, living on average ' + n(h) + ' to a household. ' + p(s4) + ' of households have a garden and spend ' + eur(sp, 1) + ' a year on garden plants. Garden-plant market per year (in €)?';
      correct = 'People ÷ people per household × share with a garden × spend';
      ds = [D('People × share with a garden × spend', 'misread'), D('People × people per household × share with a garden × spend'), D('People ÷ people per household × spend', 'misread'), D('People ÷ people per household × share with a garden × spend ÷ 12', 'scale')];
      ans = P / h * s4 / 100 * sp;
      steps = ['Households = ' + big(P) + ' ÷ ' + n(h) + ' = ' + big(P / h) + '.', 'With a garden: × ' + p(s4) + ' = ' + big(P / h * s4 / 100) + '.', 'Market = × ' + eur(sp, 1) + ' = ' + eur(ans, 1) + ' a year.'];
    } else {
      var h2 = pick(rng, [2, 2.5]), own = pick(rng, [60, 80, 90]), life = pick(rng, [8, 10, 12, 15]), price = pick(rng, [400, 500, 600, 800]);
      params = { variant: v, people: P, hh_size: h2, own: own, life: life, price: price };
      prompt = 'A country has ' + big(P) + ' people, ' + n(h2) + ' per household on average. ' + p(own) + ' of households own a washing machine, which lasts ' + life + ' years and costs ' + eur(price, 1) + '. Assume all sales replace worn-out machines. Washing-machine market per year (in €)?';
      correct = 'People ÷ people per household × ownership share ÷ lifetime in years × price';
      ds = [D('People ÷ people per household × ownership share × lifetime × price'), D('People ÷ people per household × ownership share × price', 'scale'), D('People × ownership share ÷ lifetime × price', 'misread'), D('People ÷ people per household ÷ lifetime × price', 'misread')];
      ans = P / h2 * own / 100 / life * price;
      steps = ['Households = ' + big(P) + ' ÷ ' + n(h2) + ' = ' + big(P / h2) + '; machines in use = × ' + p(own) + ' = ' + big(P / h2 * own / 100) + '.', 'Replaced each year = ' + big(P / h2 * own / 100) + ' ÷ ' + life + ' = ' + big(P / h2 * own / 100 / life) + '.', 'Market = × ' + eur(price, 1) + ' = ' + eur(ans, 1) + ' a year.'];
    }
    ans = clean(ans);
    return {
      params: params, prompt: prompt, answer: ans, unit: '€', unit_hint: 'type e.g. 450m or 1.2bn', tags: TAGS,
      setup: C.setupOptions(rng, correct, ds), solution: steps,
      sowhat: 'The market is about ' + C.money(C.roundSig(ans, 2), 'en', 'word') + ' a year. A 10% share would be about ' + C.money(C.roundSig(ans / 10, 2), 'en', 'word') + ' of revenue: that frames how big the prize is before anyone discusses strategy.'
    };
  }

  // ---- 5. market share -----------------------------------------------------------------------
  function marketShare(rng, L) {
    var v = variantFor(rng, L, { 1: ['share'], 2: ['share'], 3: ['share', 'revenue'], 4: ['competitors', 'revenue'], 5: ['competitors', 'units'] });
    var params, prompt, correct, ds, steps, ans, unit = '%', hint = 'in %';
    if (v === 'share') {
      var M = ri(rng, 2, 9) * pow10(ri(rng, 7, 9)), s = L === 1 ? pick(rng, [5, 10, 20, 25, 40, 50]) : ri(rng, 2, 45);
      var R = clean(M * s / 100);
      params = { variant: v, market: M, ours: R };
      prompt = 'The market for bike repairs is worth ' + eur(M, L) + ' a year. Our client earns ' + eur(R, L) + ' a year from bike repairs. What is its market share?';
      correct = 'Our sales ÷ total market sales';
      ds = [D('Our sales ÷ (market − our sales)', '% base'), D('Market ÷ our sales'), D('(Market − our sales) ÷ market'), D('Our sales ÷ market ÷ 12', 'scale')];
      ans = R / M * 100;
      steps = ['Share = ' + eur(R, 1) + ' ÷ ' + eur(M, 1) + ' = ' + n(ans, 1) + '%.'];
    } else if (v === 'revenue') {
      var M2 = ri(rng, 11, 99) * pow10(ri(rng, 7, 8)), s2 = ri(rng, 3, 40);
      params = { variant: v, market: M2, share: s2 };
      prompt = 'The pet-insurance market is worth ' + eur(M2, L) + ' a year and our client has a ' + p(s2) + ' market share. What is its revenue per year (in €)?';
      correct = 'Market size × market share';
      ds = [D('Market size ÷ market share'), D('Market size × (1 − market share)'), D('Market size × market share ÷ 12', 'scale'), D('Market size ÷ (1 − market share)')];
      ans = M2 * s2 / 100; unit = '€'; hint = 'type e.g. 45m';
      steps = ['Revenue = ' + eur(M2, 1) + ' × ' + p(s2) + ' = ' + eur(ans, 1) + ' a year.'];
    } else if (v === 'competitors') {
      var unitM = pick(rng, [1e6, 1e7]);
      var us = ri(rng, 2, 30) * unitM, a = ri(rng, 10, 40) * unitM, b = ri(rng, 5, 30) * unitM, o = ri(rng, 10, 60) * unitM;
      params = { variant: v, ours: us, comp_a: a, comp_b: b, others: o };
      prompt = 'Yearly sales in the meal-kit market: our client ' + eur(us, L) + ', competitor A ' + eur(a, L) + ', competitor B ' + eur(b, L) + ', all other players together ' + eur(o, L) + '. What is our client\'s market share?';
      correct = 'Client ÷ (client + A + B + others)';
      ds = [D('Client ÷ (A + B + others)', '% base'), D('Client ÷ A', '% base'), D('Client ÷ (client + A + B)', 'misread'), D('(A + B + others) ÷ client')];
      var tot = us + a + b + o; ans = us / tot * 100;
      steps = ['Total market = ' + eur(us, 1) + ' + ' + eur(a, 1) + ' + ' + eur(b, 1) + ' + ' + eur(o, 1) + ' = ' + eur(tot, 1) + '.', 'Share = ' + eur(us, 1) + ' ÷ ' + eur(tot, 1) + ' = ' + n(ans, 1) + '%.'];
    } else {
      var N = ri(rng, 2, 9) * pow10(ri(rng, 5, 6)), ap = pick(rng, [20, 25, 40, 50, 80, 120]), sh = ri(rng, 3, 40);
      var R3 = clean(C.roundSig(N * ap * sh / 100, 2));
      params = { variant: v, units: N, avg_price: ap, ours: R3 };
      prompt = big(N) + ' bicycle helmets are sold each year at an average price of ' + eur(ap, 1) + '. Our client\'s helmet revenue is ' + eur(R3, L) + ' a year. What is its market share (by value)?';
      correct = 'Our revenue ÷ (units sold in market × average price)';
      ds = [D('Our revenue ÷ units sold in market', 'scale'), D('Our revenue × average price ÷ units sold in market'), D('Units sold in market × average price ÷ our revenue'), D('Our revenue ÷ average price', 'misread')];
      ans = R3 / (N * ap) * 100;
      steps = ['Market value = ' + big(N) + ' × ' + eur(ap, 1) + ' = ' + eur(N * ap, 1) + '.', 'Share = ' + eur(R3, 1) + ' ÷ ' + eur(N * ap, 1) + ' = ' + n(ans, 1) + '%.'];
    }
    ans = clean(ans);
    var sw = unit === '%' ? 'A ' + n(ans, 1) + '% share ' + (ans >= 30 ? 'makes the client a market leader: growth must come from new segments or prices, not from taking share.' : (ans >= 10 ? 'is a solid position: ask who the leader is and what they do differently.' : 'is small: there is room to gain share, but ask why the client is sub-scale.'))
      : 'Revenue of ' + C.money(C.roundSig(ans, 2), 'en', 'word') + ': check it against the client\'s reported revenue as a sanity test.';
    return {
      params: params, prompt: prompt, answer: ans, unit: unit, unit_hint: hint, tags: TAGS,
      setup: C.setupOptions(rng, correct, ds), solution: steps, sowhat: sw
    };
  }

  // ---- 6. cannibalisation --------------------------------------------------------------------
  function cannibal(rng, L) {
    var v = L >= 4 ? 'with_fixed' : 'basic';
    var N = (L <= 2 ? ri(rng, 2, 9) * 1e5 : ri(rng, 11, 99) * pow10(ri(rng, 4, 5)));
    var mNew = pick(rng, [1, 1.5, 2, 2.5, 3]), c = pick(rng, L <= 2 ? [20, 25, 40, 50] : [15, 20, 30, 35, 40, 60]);
    var mOld = pick(rng, [0.5, 1, 1.5, 2, 2.5]);
    var gross = clean(N * mNew), lost = clean(N * c / 100 * mOld);
    if (lost >= gross) { return null; }
    var F = 0;
    if (v === 'with_fixed') { F = clean(C.roundSig((gross - lost) * pick(rng, [0.2, 0.3, 0.5]), 2)); }
    var params = { variant: v, new_units: N, margin_new: mNew, cannibal_pct: c, margin_old: mOld };
    if (v === 'with_fixed') { params.fixed = F; }
    var prompt = 'A coffee chain launches an oat-milk latte. It expects to sell ' + big(N) + ' a year, each earning ' + eur(mNew, 1) + ' profit per cup (after ingredients). But ' + p(c) + ' of those buyers would otherwise have bought a regular latte, which earns ' + eur(mOld, 1) + ' per cup.' +
      (v === 'with_fixed' ? ' The launch campaign costs ' + eur(F, L) + ' a year.' : '') + ' What is the net extra profit per year (in €)?';
    var tail = v === 'with_fixed' ? ' − campaign cost' : '';
    var correct = 'New cups × profit per new cup − new cups × cannibalised share × profit per regular cup' + tail;
    var ds = [D('New cups × profit per new cup' + tail), D('New cups × (profit per new cup − profit per regular cup)' + tail), D('New cups × (1 − cannibalised share) × profit per new cup' + tail), D('New cups × cannibalised share × (profit per new cup − profit per regular cup)' + tail)];
    if (v === 'with_fixed') { ds.push(D('New cups × profit per new cup − new cups × cannibalised share × profit per regular cup', 'misread')); }
    var ans = clean(N * mNew - N * c / 100 * mOld - F);
    if (ans <= 0) { return null; }
    var steps = ['Headline profit = ' + big(N) + ' × ' + eur(mNew, 1) + ' = ' + eur(gross, 1) + '.', 'Lost on regular lattes = ' + big(N) + ' × ' + p(c) + ' × ' + eur(mOld, 1) + ' = ' + eur(lost, 1) + '.',
      'Net = ' + eur(gross, 1) + ' − ' + eur(lost, 1) + (F ? ' − ' + eur(F, 1) : '') + ' = ' + eur(ans, 1) + ' a year.'];
    return {
      params: params, prompt: prompt, answer: ans, unit: '€', unit_hint: 'type e.g. 1.2m', tags: TAGS,
      setup: C.setupOptions(rng, correct, ds), solution: steps,
      sowhat: 'Cannibalisation (sales taken from our own products) eats ' + n(lost / gross * 100, 0) + '% of the headline gain. Judge the launch on the net ' + C.money(C.roundSig(ans, 2), 'en', 'word') + ', not the headline ' + C.money(C.roundSig(gross, 2), 'en', 'word') + '.'
    };
  }

  // ---- 7. churn and replacement --------------------------------------------------------------
  function churn(rng, L) {
    var v = variantFor(rng, L, { 1: ['flat'], 2: ['flat', 'replace'], 3: ['grow', 'replace'], 4: ['grow', 'ltv'], 5: ['ltv', 'grow'] });
    var params, prompt, correct, ds, steps, ans, unit, hint;
    if (v === 'flat') {
      var B = ri(rng, 2, 9) * pow10(ri(rng, 3, 5)), c = pick(rng, [10, 20, 25, 30, 40, 50]);
      params = { variant: v, base: B, churn: c };
      prompt = 'A gym chain has ' + n(B) + ' members. Each year ' + p(c) + ' of members cancel (the "churn rate"). How many new members does it need per year just to stay the same size?';
      correct = 'Members × churn rate';
      ds = [D('Members ÷ churn rate'), D('Members × (1 − churn rate)'), D('Members × churn rate × 12', 'scale'), D('Members ÷ (1 − churn rate)')];
      ans = B * c / 100; unit = 'members'; hint = 'members per year';
      steps = ['Lost per year = ' + n(B) + ' × ' + p(c) + ' = ' + n(ans) + ' members.', 'To stay flat it must win the same number: ' + n(ans) + ' new members a year.'];
    } else if (v === 'replace') {
      var I = ri(rng, 2, 9) * pow10(ri(rng, 5, 6)), life = pick(rng, [4, 5, 8, 10]);
      params = { variant: v, installed: I, life: life };
      prompt = 'There are ' + big(I) + ' e-bikes in use in a country, and an e-bike lasts ' + life + ' years on average. If the number in use stays constant, how many e-bikes are sold per year to replace worn-out ones?';
      correct = 'E-bikes in use ÷ average lifetime in years';
      ds = [D('E-bikes in use × average lifetime'), D('E-bikes in use ÷ (lifetime × 12)', 'scale'), D('E-bikes in use × (1 − 1 ÷ lifetime)'), D('Average lifetime ÷ e-bikes in use')];
      ans = I / life; unit = 'e-bikes'; hint = 'per year';
      steps = ['Each year about 1/' + life + ' of the bikes wear out.', 'Replacement sales = ' + big(I) + ' e-bikes ÷ ' + life + ' years = ' + big(ans) + ' e-bikes a year.'];
    } else if (v === 'grow') {
      var B2 = ri(rng, 11, 99) * pow10(ri(rng, 3, 5)), c2 = pick(rng, [8, 10, 12, 15, 20, 25]), g = pick(rng, [5, 10, 15, 20]);
      params = { variant: v, base: B2, churn: c2, growth: g };
      prompt = 'An energy supplier has ' + n(B2) + ' customers; ' + p(c2) + ' leave each year. It wants ' + p(g) + ' MORE customers by the end of the year. How many new customers must it win this year?';
      correct = 'Customers × (churn rate + growth target)';
      ds = [D('Customers × growth target', 'misread'), D('Customers × (growth target − churn rate)'), D('Customers × churn rate', 'misread'), D('Customers × (1 + growth target) ÷ churn rate')];
      ans = B2 * (c2 + g) / 100; unit = 'customers'; hint = 'customers this year';
      steps = ['Replace the leavers: ' + n(B2) + ' × ' + p(c2) + ' = ' + n(B2 * c2 / 100) + '.', 'Add the growth: ' + n(B2) + ' × ' + p(g) + ' = ' + n(B2 * g / 100) + '.', 'Total = ' + n(ans) + ' new customers.'];
    } else {
      var fee = pick(rng, [15, 20, 25, 30, 40]), mm = clean(fee * pick(rng, [0.2, 0.3, 0.4, 0.5])), cm = pick(rng, [1, 2, 2.5, 4, 5]);
      params = { variant: v, fee: fee, profit_month: mm, churn_month: cm };
      prompt = 'A mobile operator charges ' + eur(fee, 1) + ' a month; after costs it keeps ' + eur(mm, 1) + ' profit a month per subscriber. Each month ' + p(cm) + ' of subscribers leave, so a subscriber stays on average 1 ÷ ' + p(cm) + ' months. Lifetime profit per subscriber (in €)?';
      correct = 'Monthly profit ÷ monthly churn rate';
      ds = [D('Monthly fee ÷ monthly churn rate', 'misread'), D('Monthly profit × monthly churn rate'), D('Monthly profit × 12 ÷ monthly churn rate', 'scale'), D('Monthly fee × monthly churn rate', 'misread')];
      ans = mm / (cm / 100); unit = '€'; hint = 'in € per subscriber';
      steps = ['Average lifetime = 1 ÷ ' + p(cm) + ' = ' + n(100 / cm) + ' months.', 'Lifetime profit = ' + eur(mm, 1) + ' × ' + n(100 / cm) + ' = ' + eur(ans, 1) + '.'];
    }
    ans = clean(ans);
    var sw = {
      flat: 'Winning ' + n(ans) + ' members a year only keeps the gym flat: cutting churn by a few points is often cheaper than buying that many new members.',
      replace: 'In a mature market most sales are replacements: ' + big(ans) + ' a year is the base, so growth must come from more owners or shorter lifetimes.',
      grow: 'Most of the effort (' + n(ans) + ' wins) goes into standing still: churn is the bigger lever than the growth target.',
      ltv: 'If winning a subscriber costs less than ' + eur(ans, 1) + ', acquisition pays; halving churn would double that value.'
    }[v];
    return {
      params: params, prompt: prompt, answer: ans, unit: unit, unit_hint: hint, tags: TAGS,
      setup: C.setupOptions(rng, correct, ds), solution: steps, sowhat: sw
    };
  }

  // ---- 8. capacity and utilisation -----------------------------------------------------------
  function capacity(rng, L) {
    var v = variantFor(rng, L, { 1: ['output'], 2: ['utilisation', 'output'], 3: ['machines', 'utilisation'], 4: ['machines', 'hours'], 5: ['hours', 'machines'] });
    var params, prompt, correct, ds, steps, ans, unit, hint;
    if (v === 'output') {
      var K = ri(rng, 2, 9) * pow10(ri(rng, 4, 6)), u = pick(rng, [50, 60, 75, 80, 90]);
      params = { variant: v, capacity: K, util: u };
      prompt = 'A bottling plant can fill ' + n(K) + ' bottles a day at full capacity. It runs at ' + p(u) + ' utilisation (the share of capacity actually used). How many bottles a day does it fill?';
      correct = 'Capacity × utilisation';
      ds = [D('Capacity ÷ utilisation'), D('Capacity × (1 − utilisation)'), D('Capacity − utilisation', 'misread')];
      ans = K * u / 100; unit = 'bottles'; hint = 'bottles a day';
      steps = ['Output = ' + n(K) + ' × ' + p(u) + ' = ' + n(ans) + ' bottles a day.'];
    } else if (v === 'utilisation') {
      var K2 = ri(rng, 2, 9) * pow10(ri(rng, 4, 6)), u2 = ri(rng, 8, 19) * 5, Q = clean(K2 * u2 / 100);
      params = { variant: v, capacity: K2, output: Q };
      prompt = 'A bakery can bake ' + n(K2) + ' loaves a week at full capacity. Last week it baked ' + n(Q) + '. What was its utilisation (share of capacity used)?';
      correct = 'Output ÷ capacity';
      ds = [D('Capacity ÷ output'), D('(Capacity − output) ÷ capacity'), D('(Capacity − output) ÷ output', '% base')];
      ans = Q / K2 * 100; unit = '%'; hint = 'in %';
      steps = ['Utilisation = ' + n(Q) + ' ÷ ' + n(K2) + ' = ' + n(ans, 1) + '%.'];
    } else if (v === 'machines') {
      var m = ri(rng, 3, 40), K3 = ri(rng, 2, 9) * pow10(ri(rng, 3, 5)), u3 = pick(rng, [50, 60, 75, 80, 90]);
      var Dm = clean(m * K3 * u3 / 100);
      params = { variant: v, demand: Dm, per_machine: K3, util: u3 };
      prompt = 'A factory must make ' + big(Dm) + ' parts a year. One machine can make ' + n(K3) + ' parts a year at full speed, but realistically runs at ' + p(u3) + ' utilisation (maintenance, changeovers). How many machines are needed?';
      correct = 'Demand ÷ (capacity per machine × utilisation)';
      ds = [D('Demand ÷ capacity per machine', 'misread'), D('Demand × utilisation ÷ capacity per machine'), D('Demand ÷ (capacity per machine × (1 − utilisation))'), D('Capacity per machine × utilisation ÷ demand')];
      ans = Dm / (K3 * u3 / 100); unit = 'machines'; hint = 'number of machines';
      steps = ['Real output per machine = ' + n(K3) + ' × ' + p(u3) + ' = ' + n(K3 * u3 / 100) + ' parts a year.', 'Machines = ' + n(Dm) + ' ÷ ' + n(K3 * u3 / 100) + ' = ' + n(ans) + '.'];
    } else {
      var t = pick(rng, [15, 20, 30, 40, 45, 60]), h = pick(rng, [8, 10, 12, 16]), d = pick(rng, [250, 300, 360]), u4 = pick(rng, [60, 70, 75, 80, 90]);
      params = { variant: v, minutes_per: t, hours_day: h, days: d, util: u4 };
      prompt = 'A hospital MRI scanner takes ' + t + ' minutes per scan. It is staffed ' + h + ' hours a day, ' + d + ' days a year, and is in use ' + p(u4) + ' of that time. How many scans a year?';
      correct = 'Hours per day × 60 ÷ minutes per scan × days per year × utilisation';
      ds = [D('Hours per day × 60 ÷ minutes per scan × days per year', 'misread'), D('Hours per day ÷ minutes per scan × days per year × utilisation', 'scale'), D('Hours per day × 60 × minutes per scan × days per year × utilisation'), D('Hours per day × 60 ÷ minutes per scan × days per year ÷ utilisation')];
      ans = h * 60 / t * d * u4 / 100; unit = 'scans'; hint = 'scans a year';
      steps = ['Scans per staffed day = ' + h + ' × 60 ÷ ' + t + ' = ' + n(h * 60 / t) + '.', 'Per year at full use = × ' + d + ' = ' + n(h * 60 / t * d) + '.', 'At ' + p(u4) + ' utilisation = ' + n(ans) + ' scans a year.'];
    }
    ans = clean(ans);
    var sw;
    if (v === 'output') { sw = 'The plant leaves ' + n(100 - params.util, 0) + '% of its capacity idle: before building more capacity, ask why utilisation is not higher.'; }
    else if (v === 'utilisation') { sw = ans < 70 ? 'Utilisation of ' + n(ans, 0) + '% is low: fixed costs are spread over too few units, so cost per unit is high.' : 'Utilisation of ' + n(ans, 0) + '% is high: little room to grow without new capacity.'; }
    else if (v === 'machines') { sw = 'Planning at 100% speed would have suggested ' + n(Math.ceil(params.demand / params.per_machine)) + ' machines: ignoring utilisation under-sizes the plant.'; }
    else { sw = 'Raising utilisation is the cheapest lever: +10 points would add about ' + n(Math.round(params.hours_day * 60 / params.minutes_per * params.days * 0.1)) + ' scans a year without a new scanner.'; }
    return {
      params: params, prompt: prompt, answer: ans, unit: unit, unit_hint: hint, tags: TAGS,
      setup: C.setupOptions(rng, correct, ds), solution: steps, sowhat: sw
    };
  }

  // ---- 9. perpetuity value -------------------------------------------------------------------
  function perpetuity(rng, L) {
    var v = variantFor(rng, L, { 1: ['simple'], 2: ['simple'], 3: ['simple', 'net'], 4: ['growing', 'net'], 5: ['growing'] });
    var r = pick(rng, [4, 5, 6, 8, 10, 12]), params, prompt, correct, ds, steps, ans;
    var base = 'Investors require a return of ' + p(r) + ' a year (the discount rate). ';
    if (v === 'simple') {
      var V = ri(rng, 2, 9) * pow10(ri(rng, 6, 8)), CF = clean(V * r / 100);
      params = { variant: v, cash: CF, rate: r };
      prompt = 'A wind farm produces ' + eur(CF, L) + ' of cash a year, and we assume it does so forever. ' + base + 'What is it worth today (in €)?';
      correct = 'Annual cash ÷ discount rate';
      ds = [D('Annual cash × discount rate'), D('Annual cash ÷ (1 + discount rate)'), D('Annual cash × (1 + discount rate)'), D('Annual cash ÷ (1 − discount rate)')];
      ans = CF / (r / 100);
      steps = ['A payment forever is worth cash ÷ rate (a perpetuity).', 'Value = ' + eur(CF, 1) + ' ÷ ' + p(r) + ' = ' + eur(ans, 1) + '.'];
    } else if (v === 'net') {
      var V2 = ri(rng, 11, 99) * pow10(ri(rng, 6, 7)), CF2 = clean(V2 * r / 100), Rv = clean(CF2 * pick(rng, [2, 2.5, 4, 5])), Cs = clean(Rv - CF2);
      params = { variant: v, revenue: Rv, costs: Cs, rate: r };
      prompt = 'A toll bridge brings in ' + eur(Rv, L) + ' a year in tolls and costs ' + eur(Cs, L) + ' a year to run, forever (assume). ' + base + 'What is the bridge worth today (in €)?';
      correct = '(Toll revenue − running costs) ÷ discount rate';
      ds = [D('Toll revenue ÷ discount rate', 'misread'), D('(Toll revenue − running costs) × discount rate'), D('Toll revenue ÷ discount rate − running costs'), D('(Toll revenue + running costs) ÷ discount rate')];
      ans = (Rv - Cs) / (r / 100);
      steps = ['Cash a year = ' + eur(Rv, 1) + ' − ' + eur(Cs, 1) + ' = ' + eur(CF2, 1) + '.', 'Value = ' + eur(CF2, 1) + ' ÷ ' + p(r) + ' = ' + eur(ans, 1) + '.'];
    } else {
      var g = pick(rng, [1, 2, 3]), rr = r <= g + 1 ? g + 4 : r;
      base = 'Investors require a return of ' + p(rr) + ' a year (the discount rate). ';
      var V3 = ri(rng, 11, 99) * pow10(ri(rng, 6, 7)), CF3 = clean(V3 * (rr - g) / 100);
      params = { variant: v, cash: CF3, rate: rr, growth: g };
      prompt = 'A water utility will produce ' + eur(CF3, L) + ' of cash next year, growing ' + p(g) + ' a year forever. ' + base + 'What is it worth today (in €)?';
      correct = 'Next year\'s cash ÷ (discount rate − growth rate)';
      ds = [D('Next year\'s cash ÷ (discount rate + growth rate)'), D('Next year\'s cash ÷ discount rate', 'misread'), D('Next year\'s cash × (1 + growth rate) ÷ discount rate'), D('Next year\'s cash × (discount rate − growth rate)')];
      ans = CF3 / ((rr - g) / 100);
      steps = ['Growing perpetuity: value = cash ÷ (rate − growth).', 'Value = ' + eur(CF3, 1) + ' ÷ (' + rr + '% − ' + g + '%) = ' + eur(CF3, 1) + ' ÷ ' + p(rr - g) + ' = ' + eur(ans, 1) + '.'];
    }
    ans = clean(ans);
    var rate = params.rate;
    return {
      params: params, prompt: prompt, answer: ans, unit: '€', unit_hint: 'type e.g. 250m', tags: TAGS,
      setup: C.setupOptions(rng, correct, ds), solution: steps,
      sowhat: 'At ' + rate + '% the value is ' + n(100 / (rate - (params.growth || 0)), 1) + '× the yearly cash. The result is very sensitive to the rate: one point higher would cut the value by roughly ' + n(100 / (rate - (params.growth || 0) + 1), 0) + '%. That is why value estimates come as ranges.'
    };
  }

  // ---- 10. cost per unit ---------------------------------------------------------------------
  function costPerUnit(rng, L) {
    var v = variantFor(rng, L, { 1: ['basic'], 2: ['basic'], 3: ['basic'], 4: ['basic', 'compare'], 5: ['compare', 'monthly'] });
    var u = ri(rng, 2, 9) * pow10(ri(rng, 4, 5)), fpu = pick(rng, [0.5, 1, 1.5, 2, 2.5, 3, 4]), vc = pick(rng, [0.4, 0.6, 0.8, 1.2, 1.5, 2]);
    var params, prompt, correct, ds, steps, ans, F;
    if (v === 'basic') {
      F = clean(u * fpu);
      params = { variant: v, fixed: F, var: vc, units: u };
      prompt = 'A bakery has fixed costs (rent, ovens, staff) of ' + eur(F, L) + ' a year. Each loaf costs ' + eur(vc, 1) + ' in ingredients and energy, and it bakes ' + n(u) + ' loaves a year. What is the total cost per loaf?';
      correct = 'Fixed costs ÷ loaves + variable cost per loaf';
      ds = [D('Fixed costs ÷ loaves', 'misread'), D('(Fixed costs + variable cost per loaf) ÷ loaves'), D('Fixed costs × variable cost per loaf ÷ loaves'), D('Variable cost per loaf × loaves ÷ fixed costs')];
      ans = F / u + vc;
      steps = ['Fixed cost per loaf = ' + eur(F, 1) + ' ÷ ' + n(u) + ' = ' + eur(F / u, 1) + '.', 'Total = ' + eur(F / u, 1) + ' + ' + eur(vc, 1) + ' = ' + eur(ans, 1) + ' per loaf.'];
    } else if (v === 'compare') {
      var u1 = u, u2 = clean(u1 * pick(rng, [1.5, 2, 2.5, 3]));
      F = clean(u2 * fpu);
      params = { variant: v, fixed: F, var: vc, units_old: u1, units_new: u2 };
      prompt = 'A bakery has fixed costs of ' + eur(F, L) + ' a year and a variable cost of ' + eur(vc, 1) + ' per loaf. A new supermarket contract lifts volume from ' + n(u1) + ' to ' + n(u2) + ' loaves a year (fixed costs stay the same). What is the new total cost per loaf?';
      correct = 'Fixed costs ÷ new volume + variable cost per loaf';
      ds = [D('Fixed costs ÷ old volume + variable cost per loaf', 'misread'), D('Fixed costs ÷ new volume', 'misread'), D('(Fixed costs + variable cost per loaf) ÷ new volume'), D('Fixed costs ÷ (new volume − old volume) + variable cost per loaf')];
      ans = F / u2 + vc;
      steps = ['Fixed cost per loaf = ' + eur(F, 1) + ' ÷ ' + n(u2) + ' = ' + eur(F / u2, 1) + ' (was ' + eur(F / u1, 1) + ').', 'Total = ' + eur(F / u2, 1) + ' + ' + eur(vc, 1) + ' = ' + eur(ans, 1) + ' per loaf.'];
    } else {
      var um = ri(rng, 2, 9) * pow10(ri(rng, 3, 4));
      F = clean(um * 12 * fpu);
      params = { variant: v, fixed: F, var: vc, units_month: um };
      prompt = 'A bakery has fixed costs of ' + eur(F, L) + ' a YEAR, a variable cost of ' + eur(vc, 1) + ' per loaf, and bakes ' + n(um) + ' loaves a MONTH. Total cost per loaf?';
      correct = 'Fixed costs ÷ (monthly loaves × 12) + variable cost per loaf';
      ds = [D('Fixed costs ÷ monthly loaves + variable cost per loaf', 'scale'), D('Fixed costs ÷ 12 ÷ monthly loaves', 'misread'), D('(Fixed costs + variable cost per loaf) ÷ (monthly loaves × 12)'), D('Fixed costs × 12 ÷ monthly loaves + variable cost per loaf', 'scale')];
      ans = F / (um * 12) + vc;
      steps = ['Loaves a year = ' + n(um) + ' × 12 = ' + n(um * 12) + '.', 'Fixed cost per loaf = ' + eur(F, 1) + ' ÷ ' + n(um * 12) + ' = ' + eur(F / (um * 12), 1) + '.', 'Total = ' + eur(F / (um * 12), 1) + ' + ' + eur(vc, 1) + ' = ' + eur(ans, 1) + '.'];
    }
    ans = clean(ans);
    return {
      params: params, prompt: prompt, answer: ans, unit: '€', unit_hint: 'in € per loaf', tags: TAGS,
      setup: C.setupOptions(rng, correct, ds), solution: steps,
      sowhat: 'Fixed costs are ' + n((ans - vc) / ans * 100, 0) + '% of the cost per loaf: ' + ((ans - vc) / ans > 0.5 ? 'volume is the big lever, because every extra loaf spreads the fixed costs (economies of scale).' : 'the variable cost dominates, so purchasing and recipes matter more than volume.')
    };
  }

  // ---- 11. price change with volume effect ---------------------------------------------------
  function priceVolume(rng, L) {
    var v = variantFor(rng, L, { 1: ['revenue_pct'], 2: ['revenue_pct'], 3: ['revenue_pct'], 4: ['revenue_pct', 'profit'], 5: ['profit'] });
    var params, prompt, correct, ds, steps, ans, unit, hint;
    var pc = pick(rng, [5, 10, 15, 20, 25, 30]), q = pick(rng, [2, 5, 8, 10, 15, 20, 30]);
    if (v === 'revenue_pct') {
      ans = ((1 + pc / 100) * (1 - q / 100) - 1) * 100;
      if (Math.abs(ans) < 0.1) { return null; }
      params = { variant: v, price_up: pc, volume_down: q };
      prompt = 'A streaming service raises its price by ' + p(pc) + '. It expects to lose ' + p(q) + ' of its subscribers as a result. By what % does revenue change?';
      correct = '(1 + price change) × (1 − volume loss) − 1';
      ds = [D('Price change − volume loss'), D('Price change only (volume does not matter)', 'misread'), D('(1 + price change) ÷ (1 − volume loss) − 1'), D('(1 − price change) × (1 + volume loss) − 1', 'misread')];
      unit = '%'; hint = 'in %, negative for a fall';
      steps = ['Revenue = price × volume, so the factors multiply: ' + n(1 + pc / 100) + ' × ' + n(1 - q / 100) + ' = ' + n(1 + ans / 100, 4) + '.', 'Change = ' + n(ans, 2) + '%. (The shortcut ' + pc + ' − ' + q + ' = ' + (pc - q) + '% is only roughly right.)'];
    } else {
      var Q = ri(rng, 2, 9) * pow10(ri(rng, 4, 5)), P = ri(rng, 2, 20) * 5, vcp = pick(rng, [0.4, 0.5, 0.6]), vc = clean(P * vcp);
      var old = Q * (P - vc), nw = Q * (1 - q / 100) * (P * (1 + pc / 100) - vc);
      ans = nw - old;
      if (Math.abs(ans) < 0.005 * old) { return null; }
      params = { variant: v, units: Q, price: P, var: vc, price_up: pc, volume_down: q };
      prompt = 'A gym sells ' + n(Q) + ' day passes a year at ' + eur(P, 1) + '; each visit costs it ' + eur(vc, 1) + ' (towels, cleaning, energy). It raises the price by ' + p(pc) + ' and expects ' + p(q) + ' fewer visits. Fixed costs stay the same. Change in yearly profit (in €, negative if it falls)?';
      correct = 'New volume × (new price − variable cost) − old volume × (old price − variable cost)';
      ds = [D('Old volume × price increase in €', 'misread'), D('New volume × new price − old volume × old price', 'misread'), D('New volume × (new price − variable cost) − old volume × old price'), D('Old volume × (new price − variable cost) − old volume × (old price − variable cost)', 'misread')];
      unit = '€'; hint = 'in €, e.g. 45000 or -12k';
      steps = ['Old profit before fixed costs = ' + n(Q) + ' × (' + eur(P, 1) + ' − ' + eur(vc, 1) + ') = ' + eur(old, 1) + '.',
        'New: ' + n(Q * (1 - q / 100)) + ' passes × (' + eur(P * (1 + pc / 100), 1) + ' − ' + eur(vc, 1) + ') = ' + eur(nw, 1) + '.',
        'Change = ' + eur(nw, 1) + ' − ' + eur(old, 1) + ' = ' + eur(ans, 1) + '.'];
    }
    ans = clean(ans);
    var sw = ans > 0 ? 'The price rise pays: the gain per remaining customer outweighs the lost volume. Next question: how confident are we in the volume-loss estimate?'
      : 'The price rise destroys value: the volume lost costs more than the higher price brings in. A smaller increase, or a targeted one, may work better.';
    return {
      params: params, prompt: prompt, answer: ans, unit: unit, unit_hint: hint, tags: TAGS,
      setup: C.setupOptions(rng, correct, ds), solution: steps, sowhat: sw
    };
  }

  // ---- 12-14. multi-step chains (L1-3 clean, L4-5 semi-awkward; built backwards from a clean answer) ----------------
  function fm(x) { return C.money(x, 'en', 'abbr', 1e3).replace('M', 'm'); }
  function chainPayback(rng, L) {
    var semi = L >= 4, m = pick(rng, semi ? [0.15, 0.35, 0.45, 0.25, 0.75] : [0.1, 0.2, 0.25, 0.5]), pr = clean(m + pick(rng, [0.4, 0.6, 0.8, 1.2, 1.5])), vc = clean(pr - m);
    var U = pick(rng, semi ? [12, 14, 16, 18, 22, 24, 32] : [2, 4, 5, 8, 10, 20, 40]) * 1e6, y = pick(rng, semi ? [1.5, 2.5, 3.5, 4] : [2, 3, 4, 5]);
    var profit = clean(U * m), I = clean(profit * y), ans = y;
    var prompt = 'A snack brand will invest ' + fm(I) + ' in a new line. Each pack sells for ' + C.money(pr, 'en', 'word') + ' and costs ' + C.money(vc, 'en', 'word') + ' to make. It expects to sell ' + C.scaled(U, 'en', 'word') + ' packs a year. Payback period in years?';
    var correct = 'Investment ÷ (packs × (price − cost per pack))';
    var ds = [D('Investment ÷ (packs × price)', 'misread', 'It uses revenue, but payback runs on profit per pack: price − cost.'),
      D('Investment ÷ (price − cost per pack)', 'scale', 'This is the number of packs you need to sell, not the years: it forgets the yearly volume.'),
      D('Investment ÷ packs', 'misread', 'This ignores the profit per pack, so it says how much to recover per pack, not how long it takes.'),
      D('Investment × packs × (price − cost per pack)', 'setup', 'Multiplying makes a huge number: payback divides the investment by the yearly profit.')];
    return {
      params: { variant: 'chain_payback', investment: I, units: U, price: pr, cost: vc }, prompt: prompt, answer: ans, unit: 'years', unit_hint: 'in years', tags: TAGS,
      setup: C.setupOptions(rng, correct, ds),
      solution: ['Profit per pack = ' + C.money(pr, 'en', 'word') + ' − ' + C.money(vc, 'en', 'word') + ' = ' + C.money(m, 'en', 'word') + '.',
        'Profit per year = ' + C.scaled(U, 'en', 'word') + ' packs × ' + C.money(m, 'en', 'word') + ' = ' + (Number.isInteger(clean(1 / m)) ? C.scaled(U, 'en', 'word') + ' ÷ ' + n(clean(1 / m)) + ' = ' : (function () { var a = Math.floor(m * 10) / 10, b = clean(m - a); return U / 1e6 + 'm × ' + n(a) + ' + ' + U / 1e6 + 'm × ' + n(b) + ' = ' + fm(clean(U * a)) + ' + ' + fm(clean(U * b)) + ' = '; })()) + fm(profit) + '.',
        'Payback = ' + fm(I) + ' ÷ ' + fm(profit) + ' = ' + n(ans) + ' years.'],
      sowhat: 'The line earns ' + fm(profit) + ' a year and cost ' + fm(I) + ', so it is paid back after ' + n(ans) + ' years; every year after that is profit on the same ' + fm(I) + '.'
    };
  }
  function chainBreakevenShare(rng, L) {
    var semi = L >= 4, m = pick(rng, semi ? [0.15, 0.35, 0.45, 0.25] : [0.1, 0.2, 0.25, 0.5]), s = pick(rng, semi ? [12.5, 7.5, 2.5, 15, 8] : [5, 10, 12.5, 20, 25]);
    var BE = pick(rng, semi ? [12, 14, 16, 24, 36, 48] : [10, 20, 40, 50, 100, 200]) * 1e6, F = clean(BE * m), M = clean(BE * 100 / s);
    var prompt = 'A new snack has fixed costs of ' + fm(F) + ' a year and earns ' + C.money(m, 'en', 'word') + ' profit on each pack (before fixed costs). The whole market sells ' + C.scaled(M, 'en', 'word') + ' packs a year. What market share is needed just to break even?';
    var correct = '(Fixed costs ÷ profit per pack) ÷ market volume';
    var ds = [D('Fixed costs ÷ market volume', 'misread', 'It skips the profit per pack, so it never turns euros into packs.'),
      D('(Fixed costs × profit per pack) ÷ market volume', 'setup', 'Multiplying euros by euros-per-pack does not give packs: to get packs, divide.'),
      D('Profit per pack ÷ market volume', 'misread', 'It forgets the fixed costs, which are what the packs have to pay for.'),
      D('Fixed costs ÷ profit per pack', 'scale', 'That is the breakeven volume in packs, not a share: it still has to be divided by the market volume.')];
    return {
      params: { variant: 'chain_breakeven_share', fixed: F, margin: m, market: M }, prompt: prompt, answer: s, unit: '%', unit_hint: 'in %', tags: TAGS, setup: C.setupOptions(rng, correct, ds),
      solution: ['Breakeven packs = fixed costs ÷ profit per pack = ' + fm(F) + ' ÷ ' + C.money(m, 'en', 'word') + (Number.isInteger(clean(1 / m)) ? ' = ' + fm(F) + ' × ' + n(clean(1 / m)) + ' = ' : ' = ' + n(clean(F / 1e6 * 100)) + 'm ÷ ' + n(clean(m * 100)) + ' (shift two zeros) = ') + C.scaled(BE, 'en', 'word') + ' packs.',
        'Share = ' + C.scaled(BE, 'en', 'word') + ' ÷ ' + C.scaled(M, 'en', 'word') + ' = ' + n(s, 1) + '%.'],
      sowhat: 'To cover ' + fm(F) + ' of fixed costs the brand must sell ' + C.scaled(BE, 'en', 'word') + ' packs, which is ' + n(s, 1) + '% of a ' + C.scaled(M, 'en', 'word') + '-pack market; the question is whether a new brand can win that much.'
    };
  }
  function chainFunnel(rng, L) {
    var semi = L >= 4, P = pick(rng, semi ? [24, 32, 48, 64, 72] : [20, 40, 50, 60, 80, 100]) * 1e6, seg = pick(rng, semi ? [12.5, 37.5, 62.5, 15] : [10, 20, 25, 50]), ad = pick(rng, semi ? [12.5, 15, 25, 35] : [10, 20, 25, 50]), price = pick(rng, semi ? [24, 36, 48, 60] : [10, 20, 40, 50]);
    var seg_n = clean(P * seg / 100), users = clean(seg_n * ad / 100), ans = clean(users * price);
    var prompt = 'A country has ' + C.scaled(P, 'en', 'word') + ' people. ' + p(seg) + ' of them are in the target age group, ' + p(ad) + ' of those would use a fitness app, paying ' + C.money(price, 'en', 'word') + ' a year. Yearly revenue if all of them subscribe (in €)?';
    var correct = 'People × target-group share × usage share × price';
    var ds = [D('People × usage share × price', 'misread', 'It skips the target-group step, so it counts people who are not in the segment.'),
      D('People × target-group share × price', 'misread', 'It skips the usage step: not everyone in the segment would use the app.'),
      D('People × target-group share × usage share', 'misread', 'This is the number of users, not revenue: it has no price in it.'),
      D('People × (target-group share + usage share) × price', 'setup', 'Shares multiply down a funnel; adding them double counts people.')];
    return {
      params: { variant: 'chain_funnel', people: P, seg: seg, adopt: ad, price: price }, prompt: prompt, answer: ans, unit: '€', unit_hint: 'type e.g. 120m', tags: TAGS, setup: C.setupOptions(rng, correct, ds),
      solution: ['Target group = ' + C.scaled(P, 'en', 'word') + ' × ' + p(seg) + ' = ' + C.scaled(seg_n, 'en', 'word') + ' people.', 'Users = ' + C.scaled(seg_n, 'en', 'word') + ' × ' + p(ad) + ' = ' + C.scaled(users, 'en', 'word') + ' users.', 'Revenue = ' + C.scaled(users, 'en', 'word') + ' users × ' + C.money(price, 'en', 'word') + ' = ' + fm(ans) + ' a year.'],
      sowhat: 'Of ' + C.scaled(P, 'en', 'word') + ' people only ' + C.scaled(users, 'en', 'word') + ' are users, worth ' + fm(ans) + ' a year: each step of the funnel (target group, usage) cuts the prize, which is why the shares matter more than the headline population.'
    };
  }

  var GEN = {
    chain_payback: chainPayback, chain_breakeven_share: chainBreakevenShare, chain_funnel: chainFunnel, breakeven: breakeven, payback: payback, margin: margin, market_sizing: marketSizing, market_share: marketShare,
    cannibalisation: cannibal, churn: churn, capacity: capacity, perpetuity: perpetuity, cost_per_unit: costPerUnit,
    price_volume: priceVolume
  };
  /* What changes per level, in plain words (shown in the Levels view; checked against the code by tests). */
  var LEVEL_NOTES = [
    'Interview level: one-step business formulas with clean numbers that come out exact (breakeven, payback, margin, market sizing, share, churn, capacity, perpetuity, cost per unit), plus small per-pack margins like €0.25.',
    'Interview level: adds cannibalisation (a new product steals sales from your own old one), price-versus-volume effects, and short chains (payback, breakeven volume to market share, population to segment to users to revenue).',
    'Interview level: bigger volumes, fractions and percentages inside the steps, and longer chains. Still clean numbers with exact answers; the difficulty is zeros, decimals and units.',
    'Beyond typical interview level (deliberate overtraining, never blocks a gate): semi-awkward numbers (e.g. €0.35 margins, 12.5% shares) that need a split, a known fraction or a zero shift; the worked solution shows how.',
    'Beyond typical interview level (deliberate overtraining, never blocks a gate): extra twists such as a profit target on top of breakeven or monthly fixed costs, with semi-awkward numbers and more steps.'
  ];
  function kindsFor(level) {
    var k = ['breakeven', 'payback', 'margin', 'market_sizing', 'market_share', 'churn', 'capacity', 'perpetuity', 'cost_per_unit'];
    if (level >= 2) { k = k.concat(['cannibalisation', 'price_volume']); }
    k = k.concat(['chain_payback', 'chain_breakeven_share', 'chain_funnel']);
    if (level >= 3) { k = k.concat(['chain_payback', 'chain_breakeven_share', 'chain_funnel']); }
    return k;
  }
  return {
    module: 'casemath', title: 'Case Math', kinds: Object.keys(GEN), kindsFor: kindsFor, levelNotes: LEVEL_NOTES,
    generate: C.makeGenerate('casemath', GEN, kindsFor), mulberry32: C.mulberry32
  };
});
