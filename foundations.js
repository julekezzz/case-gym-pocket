/* Case Gym module H (Foundations) UI: multiple choice, flashcards and the openings ladder (Spot, Choose, Complete).
 * Zero tokens, no network. Reads GymGen.foundations (generated bank) and GymGen.foundcore (schedule + ladder logic).
 * Results go out as gym-summary records through the host app (GymApp.hooks), so they sync like every other module. */
(function () {
  'use strict';
  var G = window.GymGen || {}, D = G.foundations, K = G.foundcore;
  var host = null, st = null;   // host hooks, run state
  var SESSION_N = { quick: 10, review: 15, cards: 15, spot: 8, choose: 8, complete: 5, type: 10, buckets: 6, subs: 8, start: 6 };
  var MENU_TITLE = { type: 'Type', buckets: 'Areas', subs: 'Sub-areas', start: 'Start', produce: 'Produce' };
  var MENU_HELP = {
    type: 'Read a short prompt and tap the case type.',
    buckets: 'Tick the areas that fit this client; leave out the ones that do not.',
    subs: 'One area: pick the best sub-areas for this client.',
    start: 'Pick the hypothesis, then the area you start with.',
    produce: 'The full opening, out loud at home: /drill structure opening in Claude Code (typed when away).'
  };
  var TYPES = [['profit', 'Profit fell'], ['growth', 'Grow / enter / launch'], ['invest', 'Invest / acquire'], ['price', 'Pricing'], ['operations', 'Operations'], ['impact', 'Public / social impact']];
  var TYPE_Q = { profit: 'What could have caused this?', growth: 'What must be true for this to work?', invest: 'What must be true for it to be worth the money?',
    price: 'What range is possible, and where should we be?', operations: 'Where in the process is the problem?', impact: 'What outcome do we want, and what stops it?' };
  function isMenu(m) { return /^(type|buckets|subs|start)$/.test(m); }
  function isLadder(m) { return /^(spot|choose|complete|type|buckets|subs|start)$/.test(m); }
  function modFor(m) { return (isMenu(m) ? 'menu-' : 'ladder-') + m; }
  function titleOf(m) { return isMenu(m) ? MENU_TITLE[m] : LADDER_TITLE[m]; }
  var LADDER_TITLE = { spot: 'Spot', choose: 'Choose', complete: 'Complete', produce: 'Produce' };
  var LADDER_HELP = {
    spot: 'Read one line of a candidate opening and tap which move it is.',
    choose: 'Two openings for the same prompt. Tap the better one, then see why.',
    complete: 'Areas are given. Pick the hypothesis and the start, then type one sentence.',
    produce: 'The full opening, out loud, at home: /drill structure opening in Claude Code (typed when away).'
  };
  var MOVES = [['recap', 'Recap'], ['clarify', 'Clarifying question'], ['time', 'Ask for time'], ['area', 'Areas (structure)'], ['hypothesis', 'Hypothesis'], ['data', 'Data request / start']];
  var MOVE_LABEL = {};
  MOVES.forEach(function (m) { MOVE_LABEL[m[0]] = m[1]; });
  var TOPIC_LABEL = { format: 'Case format', table: 'Research-project table', blocks: 'Building blocks', numbers: 'Small numbers', moves: 'Opening moves', clarify: 'Clarifying questions',
    types: 'Case types', tailor: 'Tailored trees', after: 'After the opening', stuck: 'When stuck', glossary: 'Glossary', ma: 'Deals and investments', ops: 'Operations', public: 'Public and social', health: 'Healthcare without expertise', ai: 'AI-assisted case', primers: 'Industry primers' };

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { return host.el(tag, cls, text); }
  function clear(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }
  function btn(text, cls, fn) { var b = el('button', cls, text); b.type = 'button'; if (fn) { b.onclick = fn; } return b; }
  function shuffle(a, rng) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function rngNew() { return host.rng(); }
  function ready() { return !!(D && K && D.items && D.items.length); }
  function history() { return host.history(); }
  function itemById(id) {
    for (var i = 0; i < D.items.length; i++) { if (D.items[i].id === id) { return D.items[i]; } }
    var sit = D.sit || [];
    for (var j = 0; j < sit.length; j++) { if (sit[j].id === id) { return sit[j]; } }
    return null;
  }
  function sitReady() { return !!(D && K && D.sit && D.sit.length); }

  // ---- home card -----------------------------------------------------------------------------------
  /* Home: ONLY Quickfire is reachable from the UI (standing preference, 9 Dec 2026: no meta questions, no review, no flashcards, no ladders).
   * The review, flashcard, ladder and menu code below stays, but nothing on screen starts it. */
  function renderCard() {
    var box = $('found-card');
    if (!box) { return; }
    clear(box);
    if (!sitReady()) { box.hidden = true; return; }
    box.hidden = false;
    var h = history();
    var go = btn('Quickfire (10 questions)', 'primary quick-go', function () { start('quick'); });
    go.id = 'quickfire-go';
    box.appendChild(go);
    box.appendChild(el('p', 'quick-level', quickLevel(h)));
    box.appendChild(el('p', 'muted small', 'Real situations, multiple choice: what to say, what to ask, which areas, what the data shows. Misses come back later.'));
  }
  function quickLevel(h) {
    var s = K.tierState(h, D.sit, 'say'), t = K.tierState(h, D.sit, 'situation');
    return 'Level now: say it ' + s.tier + ' of ' + s.top + ' · situation ' + t.tier + ' of ' + t.top + ' · weakest: ' + K.weakestTag(h, D.sit, 'say') + ' / ' + K.weakestTag(h, D.sit, 'situation');
  }
  function quickLine(h) {
    return 'One round: 5 "what do you say?" and 5 situation questions, all multiple choice. Weakest now: ' + K.weakestTag(h, D.sit, 'say') + ' (say it) and ' + K.weakestTag(h, D.sit, 'situation') + ' (situation), about half of each round. Level now: say it ' + K.tierState(h, D.sit, 'say').tier + ' of ' + K.tierState(h, D.sit, 'say').top + ', situation ' + K.tierState(h, D.sit, 'situation').tier + ' of ' + K.tierState(h, D.sit, 'situation').top + ' (about 80% of a round is at your level, you move up at 85% over two rounds). Misses return in the round and after 1, 3 and 7 days.';
  }
  function ladderBlock(box, title, lad, titles, help, dropTo) {
    box.appendChild(el('p', 'step', title + ' · now: ' + titles[lad.current]));
    var lr = el('div', 'found-row ladder-row');
    lad.levels.forEach(function (lv, i) {
      var b = btn((lv.open ? '' : '🔒 ') + titles[lv.name], lv.name === lad.current ? 'primary' : null, function () { if (lv.name === 'produce') { alertInline(help.produce); } else { start(lv.name); } });
      if (!lv.open) { b.disabled = true; b.title = 'Unlocks after 2 sessions at 85% or more in ' + titles[lad.levels[i - 1].name]; }
      lr.appendChild(b);
    });
    box.appendChild(lr);
    var last = lad.levels.filter(function (l) { return l.sessions > 0 && l.name !== 'produce'; }).map(function (l) { return titles[l.name] + ' ' + Math.round(l.last * 100) + '%'; });
    box.appendChild(el('p', 'muted small', last.length ? 'Last sessions: ' + last.join(' · ') + '. Each level unlocks after 2 sessions at 85% or more.' : 'Each level unlocks after 2 sessions at 85% or more.'));
    box.appendChild(btn('Stuck? Drop one level', 'quiet', function () { stuckNow(lad.current === 'produce' ? dropTo : lad.current); }));
  }
  function alertInline(msg) { var box = $('found-card'), p = box.querySelector('.found-note'); if (!p) { p = el('p', 'found-note verdict'); box.appendChild(p); } p.textContent = msg; }
  function stuckNow(level) {
    var rec = { id: host.newId(modFor(level)), date: host.today(), module: modFor(level), items: 0, correct: 0, seconds: 0, notes: 'stuck', results: [], source: 'pocket' };
    host.persist(rec, function () { renderCard(); alertInline('Dropped one level. Rebuild it: now at ' + (isMenu(level) ? MENU_TITLE[K.menuLadder(history()).current] : LADDER_TITLE[K.ladder(history()).current]) + '.'); });
  }

  // ---- sessions ------------------------------------------------------------------------------------
  function start(mode) {
    if (!ready()) { return; }
    var rng = rngNew(), h = history(), today = host.today(), ids = D.items.map(function (x) { return x.id; });
    st = { mode: mode, results: [], idx: 0, t0: Date.now(), tItem: Date.now(), queue: [], answered: false, lad0: isMenu(mode) ? K.menuLadder(h) : K.ladder(h), sm0: K.summary(ids, K.replay(h), today), flagged: {}, studied: {} };
    if (mode === 'quick') { st.levels = { say: K.tierState(h, D.sit, 'say').tier, situation: K.tierState(h, D.sit, 'situation').tier }; }
    if (mode === 'quick') {
      if (!sitReady()) { return; }
      var held = host.reports ? host.reports() : {};
      var pool = D.sit.filter(function (it) { return !(held[it.id] !== undefined && (it.v || 1) <= held[it.id]); });   // reported and not yet fixed
      var picked = K.pickRound(pool, K.replay(h), today, { say: K.weakestTag(h, D.sit, 'say'), situation: K.weakestTag(h, D.sit, 'situation') }, rng, SESSION_N.quick, K.tiersOf(h, D.sit));
      st.queue = picked.map(function (it) { return { id: it.id, retry: false }; });
    } else if (mode === 'review' || mode === 'cards') {
      var q = K.queue(ids, K.replay(h), today), n = SESSION_N[mode];
      var pickIds = q.due.slice(0, n);
      if (pickIds.length < n) { pickIds = pickIds.concat(q.fresh.slice(0, n - pickIds.length)); }
      if (pickIds.length < n) {   // nothing due and nothing new: practise the shakiest ones
        var seen = K.replay(h), rest = ids.filter(function (i) { return pickIds.indexOf(i) < 0; });
        rest.sort(function (a, b) { return (seen[a] ? seen[a].streak : 0) - (seen[b] ? seen[b].streak : 0); });
        pickIds = pickIds.concat(rest.slice(0, n - pickIds.length));
      }
      st.queue = pickIds.map(function (id) { return { id: id, retry: false }; });
    } else if (mode === 'spot') {
      var lines = [];
      D.ladder.spot.forEach(function (t) { t.lines.forEach(function (ln, i) { lines.push({ t: t, i: i }); }); });
      st.queue = shuffle(lines, rng).slice(0, SESSION_N.spot).map(function (x) { return { spot: x }; });
    } else if (mode === 'choose') {
      st.queue = shuffle(D.ladder.choose, rng).slice(0, SESSION_N.choose).map(function (x) { return { choose: x, flip: rng() < 0.5 }; });
    } else if (isMenu(mode)) {
      st.queue = shuffle(D.menu, rng).slice(0, SESSION_N[mode]).map(function (x) { return { menu: x, part: 'h' }; });
    } else {
      st.queue = shuffle(D.ladder.complete, rng).slice(0, SESSION_N.complete).map(function (x) { return { complete: x, part: 'h' }; });
    }
    if (!st.queue.length) { return; }
    document.body.classList.add('found-open');
    $('view-found').hidden = false;
    $('view-home').hidden = true;
    render();
  }
  function total() { return (st.mode === 'complete' || st.mode === 'start') ? st.queue.length * 2 : st.queue.length; }
  function scored() { return st.results.filter(function (r) { return !r.retry; }); }

  function frame(title) {
    var v = $('view-found');
    clear(v);
    var bar = el('div', 'found-bar');
    bar.appendChild(btn('✕', 'quiet found-end', function () { endSession(true); }));
    bar.appendChild(el('span', 'found-prog', title));
    if (st && isLadder(st.mode)) { bar.appendChild(btn('Stuck', 'quiet found-stuck', function () { var m = st.mode; closeView(); stuckNow(m); })); }
    v.appendChild(bar);
    var mid = el('div', 'found-mid'), foot = el('div', 'found-foot');
    v.appendChild(mid);
    v.appendChild(foot);
    return { mid: mid, foot: foot };
  }
  // ---- study cards: shown once per topic (and once per menu step), before its first question, unscored ----
  var STUDY_KEY = 'casegym.found.study.v1';
  function studySeen() { try { var v = JSON.parse(localStorage.getItem(STUDY_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
  function studyMark(key) { var v = studySeen(); v[key] = host.today(); try { localStorage.setItem(STUDY_KEY, JSON.stringify(v)); } catch (e) { /* private mode: the card just shows again */ } }
  function studyFor(cur) {   // the card this question needs and has not shown yet, or null
    var S = D.study || {}, key, src, lang;
    if (cur.id) { var it = itemById(cur.id); if (it.qtype) { return null; } key = 'f:' + it.topic + ':' + it.lang; src = (S.foundations || {})[it.topic]; lang = it.lang; }
    else if (cur.menu) { lang = cur.menu.lang; key = 'm:' + st.mode + ':' + lang; src = (S.menu || {})[st.mode]; }
    else { return null; }
    var card = src && (src[lang] || src.en);
    if (!card || !card.lines || !card.lines.length || st.studied[key] || studySeen()[key]) { return null; }
    return { key: key, title: card.title, lines: card.lines };
  }
  function renderStudy(card) {
    var f = frame(progressText());
    f.mid.appendChild(el('p', 'found-topic muted small', 'Read first · not scored'));
    f.mid.appendChild(el('h3', 'found-study-title', card.title));
    var ul = el('ul', 'found-study');
    card.lines.forEach(function (ln) { ul.appendChild(el('li', null, ln)); });
    f.mid.appendChild(ul);
    f.foot.appendChild(btn('Got it: first question', 'big found-next found-study-go', function () { st.studied[card.key] = true; studyMark(card.key); render(); }));
  }
  function render() {
    if (!st) { return; }
    st.answered = false;
    st.tItem = Date.now();
    if (st.idx >= st.queue.length) { return endSession(false); }
    var cur = st.queue[st.idx];
    if (!cur.retry) { var sc = studyFor(cur); if (sc) { return renderStudy(sc); } }
    if (st.mode === 'review' || st.mode === 'quick') { renderMc(cur); } else if (st.mode === 'cards') { renderCardFace(cur); } else if (st.mode === 'spot') { renderSpot(cur); } else if (st.mode === 'choose') { renderChoose(cur); } else if (st.mode === 'type') { renderType(cur); } else if (st.mode === 'buckets') { renderPick(cur, 'b'); } else if (st.mode === 'subs') { renderPick(cur, 's'); } else if (st.mode === 'start') { renderStart(cur); } else { renderComplete(cur); }
  }
  function progressText() {
    var n = scored().length + 1, t = st.mode === 'review' || st.mode === 'cards' || st.mode === 'quick' ? st.queue.filter(function (q) { return !q.retry; }).length : total();
    return Math.min(n, t) + ' / ' + t + ' · ' + (st.mode === 'review' ? 'Review' : st.mode === 'quick' ? 'Quickfire' : st.mode === 'cards' ? 'Flashcards' : titleOf(st.mode));
  }
  function nextBtn(foot, label) {
    var b = btn(label || 'Next', 'big found-next', function () { st.idx += 1; render(); });
    foot.appendChild(b);
    return b;
  }
  function record(id, ok, extra) {
    var o = { id: id, ok: ok, s: Math.round((Date.now() - st.tItem) / 100) / 10 };
    if (extra) { for (var k in extra) { if (Object.prototype.hasOwnProperty.call(extra, k)) { o[k] = extra[k]; } } }
    st.results.push(o);
    return o;
  }

  // ---- multiple choice (review) --------------------------------------------------------------------
  function renderMc(cur) {
    var it = itemById(cur.id), f = frame(progressText()), rng = rngNew();
    f.mid.appendChild(el('p', 'found-topic muted small', (it.kind ? (it.kind === 'say' ? 'What do you say? · ' : 'Situation · ') + it.tag : (TOPIC_LABEL[it.topic] || it.topic)) + (it.lang === 'nl' ? ' · NL' : '') + (cur.retry ? ' · second try' : '')));
    if (it.situation) { f.mid.appendChild(el('p', 'found-q found-sit', it.situation)); }
    if (it.table && it.situation) { f.mid.appendChild(sitTable(it.table)); }
    f.mid.appendChild(el('p', it.situation ? 'found-ask' : 'found-q', it.q));
    if (it.table && !it.situation) { f.mid.appendChild(sitTable(it.table)); }
    var order = shuffle([0, 1, 2, 3], rng), list = el('div', 'found-opts'), peek = null, rec = null;
    order.forEach(function (oi, pos) {
      var letter = String.fromCharCode(65 + pos);
      var b = btn(letter + '. ' + it.options[oi], 'found-opt', function () {
        if (st.answered) { showWhy(oi, pos, b); return; }   // after the answer every option is tappable: its own explanation
        st.answered = true;
        var ok = oi === it.answer;
        rec = record(it.id, ok, cur.retry ? { retry: true } : null);
        Array.prototype.forEach.call(list.children, function (c, p) { c.setAttribute('aria-live', 'off'); if (order[p] === it.answer) { c.classList.add('right'); } else if (c === b) { c.classList.add('wrong'); } });
        explain(f, ok, it.why, it.cite, [!ok && it.why_wrong && it.why_wrong[oi] ? 'Your pick: ' + it.why_wrong[oi] : '', it.sayit ? 'Say it like this: ' + it.sayit : '']);
        if (it.why_wrong) { f.mid.appendChild(el('p', 'muted small found-tap', 'Tap any option to see why')); peek = el('div', 'found-peek off'); f.mid.appendChild(peek); }
        if (!ok && !cur.retry) { var at = Math.min(st.queue.length, st.idx + 4); st.queue.splice(at, 0, { id: it.id, retry: true }); }
        if (!cur.retry) { f.mid.appendChild(unsureToggle(cur, rec, ok)); }
        f.mid.appendChild(reportBlock(it));
        nextBtn(f.foot);
      });
      list.appendChild(b);
    });
    function showWhy(oi, pos, b) {
      if (!peek) { return; }
      Array.prototype.forEach.call(list.children, function (c) { c.classList.remove('peek'); });
      b.classList.add('peek');
      var best = oi === it.answer, txt = best ? it.why : (it.why_wrong && it.why_wrong[oi]) || '';
      clear(peek);
      peek.className = 'found-peek ' + (best ? 'good' : 'bad');
      peek.appendChild(el('p', 'verdict ' + (best ? 'good' : 'bad'), 'Option ' + String.fromCharCode(65 + pos) + (best ? ' is the best answer' : ' is weaker')));
      peek.appendChild(el('p', null, txt || 'No note for this option.'));
      peek.scrollIntoView && peek.scrollIntoView({ block: 'nearest' });
    }
    f.mid.appendChild(list);
  }
  /* "I was unsure": a right-but-unsure answer still counts as right (accuracy, level), but is scheduled like a miss: back later in this round and after 1 day. */
  function unsureToggle(cur, rec, ok) {
    var b = btn('I was unsure: off', 'quiet found-unsure', null), added = null;
    b.setAttribute('aria-pressed', 'false');
    b.onclick = function () {
      var on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.textContent = 'I was unsure: ' + (on ? 'on' : 'off');
      b.classList.toggle('on', on);
      if (on) {
        rec.unsure = true;
        if (ok && !cur.retry) { added = { id: rec.id, retry: true, unsure: true }; st.queue.splice(Math.min(st.queue.length, st.idx + 4), 0, added); }
      } else {
        delete rec.unsure;
        if (added) { var i = st.queue.indexOf(added); if (i >= 0) { st.queue.splice(i, 1); } added = null; }
      }
    };
    return b;
  }
  var REPORT_REASONS = [['wrong', 'Wrong answer'], ['easy', 'Too easy'], ['unclear', 'Unclear'], ['other', 'Other']];
  /* "Report this question": goes through the outbox like a round; the item stays out of your rounds until it is fixed (its version goes up). */
  function reportBlock(it) {
    var box = el('div', 'found-report'), open = btn('Report this question', 'quiet found-report-link', null);
    open.onclick = function () {
      clear(box);
      box.appendChild(el('p', 'small', 'What is wrong with this question?'));
      var picked = null, row = el('div', 'found-row');
      REPORT_REASONS.forEach(function (r) {
        var rb = btn(r[1], 'found-reason', function () { picked = r[0]; Array.prototype.forEach.call(row.children, function (c) { c.classList.remove('sel'); c.setAttribute('aria-pressed', 'false'); }); rb.classList.add('sel'); rb.setAttribute('aria-pressed', 'true'); send.disabled = false; });
        rb.setAttribute('aria-pressed', 'false');
        row.appendChild(rb);
      });
      box.appendChild(row);
      var note = el('textarea', 'found-note-in'); note.rows = 2; note.maxLength = 300; note.placeholder = 'Optional note'; note.setAttribute('aria-label', 'Optional note');
      box.appendChild(note);
      var send = btn('Send report', 'big', function () {
        if (!picked) { return; }
        var rep = { id: 'rep-' + it.id + '-' + Date.now().toString(36), report: true, item: it.id, v: it.v || 1, reason: picked, note: (note.value || '').trim().slice(0, 300), date: host.today() };
        if (host.report) { host.report(rep); }
        clear(box);
        box.appendChild(el('p', 'verdict good', 'Reported. This question stays out of your rounds until it is fixed.'));
      });
      send.disabled = true;
      var cancel = btn('Cancel', 'quiet', function () { clear(box); box.appendChild(open); });
      var r2 = el('div', 'found-row'); r2.appendChild(send); r2.appendChild(cancel); box.appendChild(r2);
    };
    box.appendChild(open);
    return box;
  }
  function sitTable(t) {
    var wrap = el('div', 'found-table-wrap'), tb = el('table', 'found-table'), hr = el('tr');
    (t.head || []).forEach(function (c) { hr.appendChild(el('th', null, String(c))); });
    tb.appendChild(hr);
    (t.rows || []).forEach(function (r) { var tr = el('tr'); r.forEach(function (c) { tr.appendChild(el('td', null, String(c))); }); tb.appendChild(tr); });
    wrap.appendChild(tb);
    return wrap;
  }
  function explain(f, ok, why, cite, notes) {
    var box = el('div', 'found-explain ' + (ok ? 'good' : 'bad'));
    box.appendChild(el('p', 'verdict ' + (ok ? 'good' : 'bad'), ok ? 'Correct' : 'Not quite'));
    box.appendChild(el('p', null, why));
    (notes || []).forEach(function (n) { if (n) { box.appendChild(el('p', 'found-miss', n)); } });
    if (cite) { box.appendChild(el('p', 'muted small', /^Playbook/.test(cite) ? cite : 'Read more: ' + cite)); }
    f.mid.appendChild(box);
    box.scrollIntoView && box.scrollIntoView({ block: 'nearest' });
  }

  // ---- flashcards (self-graded over the same bank) -------------------------------------------------
  function renderCardFace(cur) {
    var it = itemById(cur.id), f = frame(progressText());
    var front = it.card ? it.card.front : it.q, back = it.card ? it.card.back : (it.options[it.answer] + ' ' + it.why);
    f.mid.appendChild(el('p', 'found-topic muted small', (TOPIC_LABEL[it.topic] || it.topic) + (it.lang === 'nl' ? ' · NL' : '')));
    f.mid.appendChild(el('p', 'found-q', front));
    var backBox = el('div', 'found-explain'); backBox.hidden = true;
    backBox.appendChild(el('p', null, back));
    if (it.cite) { backBox.appendChild(el('p', 'muted small', 'Read more: ' + it.cite)); }
    f.mid.appendChild(backBox);
    var show = btn('Show answer', 'big found-next', function () {
      backBox.hidden = false; clear(f.foot);
      var row = el('div', 'found-row two');
      row.appendChild(btn('Missed it', 'big bad-btn', function () { record(it.id, false, cur.retry ? { retry: true, self: true } : { self: true }); if (!cur.retry) { st.queue.splice(Math.min(st.queue.length, st.idx + 4), 0, { id: it.id, retry: true }); } st.idx += 1; render(); }));
      row.appendChild(btn('Got it', 'big good-btn', function () { record(it.id, true, cur.retry ? { retry: true, self: true } : { self: true }); st.idx += 1; render(); }));
      f.foot.appendChild(row);
    });
    f.foot.appendChild(show);
  }

  // ---- ladder: Spot --------------------------------------------------------------------------------
  function renderSpot(cur) {
    var t = cur.spot.t, line = t.lines[cur.spot.i], f = frame(progressText());
    f.mid.appendChild(el('p', 'found-topic muted small', 'Prompt: ' + t.prompt));
    f.mid.appendChild(el('p', 'found-q found-line', '“' + line.text + '”'));
    f.mid.appendChild(el('p', 'muted small', 'Which move is this line?'));
    var grid = el('div', 'found-moves');
    MOVES.forEach(function (m) {
      var b = btn(m[1], 'found-opt', function () {
        if (st.answered) { return; }
        st.answered = true;
        var ok = m[0] === line.move;
        record(t.id + '#' + cur.spot.i, ok);
        Array.prototype.forEach.call(grid.children, function (c, p) { c.disabled = true; if (MOVES[p][0] === line.move) { c.classList.add('right'); } else if (c === b) { c.classList.add('wrong'); } });
        explain(f, ok, 'This is the ' + MOVE_LABEL[line.move].toLowerCase() + '. ' + ((t.why && t.why[String(cur.spot.i)]) || ''), 'Primer §3');
        nextBtn(f.foot);
      });
      grid.appendChild(b);
    });
    f.mid.appendChild(grid);
  }

  // ---- ladder: Choose ------------------------------------------------------------------------------
  function renderChoose(cur) {
    var c = cur.choose, f = frame(progressText());
    var first = cur.flip ? 'b' : 'a', second = cur.flip ? 'a' : 'b';
    f.mid.appendChild(el('p', 'found-topic muted small', 'Prompt: ' + c.prompt));
    f.mid.appendChild(el('p', 'muted small', 'Which opening is better?'));
    var wrap = el('div', 'found-opts');
    [first, second].forEach(function (k, pos) {
      var b = btn((pos ? 'B. ' : 'A. ') + c[k], 'found-opt found-long', function () {
        if (st.answered) { return; }
        st.answered = true;
        var ok = k === c.better;
        record(c.id, ok);
        Array.prototype.forEach.call(wrap.children, function (n, p) { n.disabled = true; if ([first, second][p] === c.better) { n.classList.add('right'); } else if (n === b) { n.classList.add('wrong'); } });
        explain(f, ok, 'Better: ' + (c.better === first ? 'A' : 'B') + '. ' + c.why, 'the opening, step by step; tailoring');
        nextBtn(f.foot);
      });
      wrap.appendChild(b);
    });
    f.mid.appendChild(wrap);
  }

  // ---- menu ladder: Type, Buckets, Sub-buckets, Start ------------------------------------------------
  function renderType(cur) {
    var m = cur.menu, f = frame(progressText());
    f.mid.appendChild(el('p', 'found-topic muted small', 'Which case type is this?'));
    f.mid.appendChild(el('p', 'found-prompt', m.prompt));
    var grid = el('div', 'found-opts found-moves');
    TYPES.forEach(function (t) {
      var b = btn(t[1], 'found-opt', function () {
        if (st.answered) { return; }
        st.answered = true;
        var ok = t[0] === m.type;
        record(m.id + ':t', ok);
        Array.prototype.forEach.call(grid.children, function (c, p) { c.disabled = true; if (TYPES[p][0] === m.type) { c.classList.add('right'); } else if (c === b) { c.classList.add('wrong'); } });
        explain(f, ok, 'Ask yourself: ' + TYPE_Q[m.type], 'Playbook: ' + TYPES.filter(function (x) { return x[0] === m.type; })[0][1]);
        nextBtn(f.foot, st.idx >= st.queue.length - 1 ? 'Finish' : 'Next');
      });
      grid.appendChild(b);
    });
    f.mid.appendChild(grid);
  }
  function renderPick(cur, kind) {   // 'b' = tick the buckets, 's' = pick the sub-buckets of one bucket
    var m = cur.menu, f = frame(progressText()), labels, right, need, why, ww;
    if (kind === 'b') { ww = function (i) { return i >= 4 ? (m.buckets_why_wrong || [])[i - 4] : ''; }; labels = m.buckets.right.concat(m.buckets.wrong); right = m.buckets.right.map(function (_, i) { return i; }); why = m.buckets_why; need = 'Tick every area that fits; leave out the rest.'; }
    else { ww = function (i) { return (m.sub.why_wrong || [])[i]; }; labels = m.sub.options; right = m.sub.best; why = m.sub.why; need = 'Pick the ' + right.length + ' best sub-areas for this client.'; }
    f.mid.appendChild(el('p', 'found-prompt', m.prompt));
    f.mid.appendChild(el('p', 'step', kind === 'b' ? need : 'Area: ' + m.sub.bucket + '. ' + need));
    var order = shuffle(labels.map(function (_, i) { return i; }), rngNew()), list = el('div', 'found-opts'), chosen = {};
    order.forEach(function (oi) {
      var b = btn(labels[oi], 'found-opt', function () {
        if (st.answered) { return; }
        if (chosen[oi]) { delete chosen[oi]; b.classList.remove('sel'); b.setAttribute('aria-pressed', 'false'); } else { chosen[oi] = true; b.classList.add('sel'); b.setAttribute('aria-pressed', 'true'); }
      });
      b.setAttribute('aria-pressed', 'false');
      list.appendChild(b);
    });
    f.mid.appendChild(list);
    f.foot.appendChild(btn('Check', 'big found-next', function () {
      if (st.answered) { return; }
      st.answered = true;
      var ok = right.length === Object.keys(chosen).length && right.every(function (i) { return chosen[i]; });
      record(m.id + ':' + kind, ok);
      Array.prototype.forEach.call(list.children, function (n, p) {
        n.disabled = true; n.classList.remove('sel');
        var isRight = right.indexOf(order[p]) >= 0;
        if (isRight) { n.classList.add('right'); } else if (chosen[order[p]]) { n.classList.add('wrong'); }
      });
      clear(f.foot);
      var notes = [];
      Object.keys(chosen).forEach(function (k) { if (right.indexOf(+k) < 0 && ww(+k)) { notes.push(labels[+k] + ': ' + ww(+k)); } });
      explain(f, ok, why, 'Playbook: ' + TYPES.filter(function (x) { return x[0] === m.type; })[0][1], notes);
      nextBtn(f.foot, st.idx >= st.queue.length - 1 ? 'Finish' : 'Next');
    }));
  }
  function renderStart(cur) {
    var m = cur.menu, f = frame(progressText()), h = cur.part === 'h', S = m.start;
    f.mid.appendChild(el('p', 'found-prompt', m.prompt));
    f.mid.appendChild(el('p', 'step', h ? 'Pick the hypothesis' : 'Pick the area you start with'));
    var opts = h ? S.hyp_options : S.start_options, right = h ? S.hyp_answer : S.start_answer, why = h ? S.hyp_why : S.start_why, wws = h ? S.hyp_why_wrong : S.start_why_wrong;
    var order = shuffle(opts.map(function (_, i) { return i; }), rngNew()), list = el('div', 'found-opts');
    order.forEach(function (oi, pos) {
      var b = btn(String.fromCharCode(65 + pos) + '. ' + opts[oi], 'found-opt', function () {
        if (st.answered) { return; }
        st.answered = true;
        var ok = oi === right;
        record(m.id + ':' + cur.part, ok);
        Array.prototype.forEach.call(list.children, function (n, p) { n.disabled = true; if (order[p] === right) { n.classList.add('right'); } else if (n === b) { n.classList.add('wrong'); } });
        explain(f, ok, why, 'Playbook: ' + TYPES.filter(function (x) { return x[0] === m.type; })[0][1], !ok && wws && wws[oi] ? ['Your pick: ' + wws[oi]] : null);
        var last = !h && st.idx >= st.queue.length - 1;
        nextBtn(f.foot, h ? 'Next: the start' : (last ? 'Finish' : 'Next')).onclick = function () { if (h) { cur.part = 's'; } else { st.idx += 1; } render(); };
      });
      list.appendChild(b);
    });
    f.mid.appendChild(list);
  }

  // ---- ladder: Complete ----------------------------------------------------------------------------
  function renderComplete(cur) {
    var c = cur.complete, f = frame(progressText());
    f.mid.appendChild(el('p', 'found-topic muted small', 'Prompt: ' + c.prompt));
    f.mid.appendChild(el('p', 'found-areas', 'Areas given: ' + c.given_areas.join(' · ')));
    var h = cur.part === 'h';
    f.mid.appendChild(el('p', 'step', h ? 'Pick the hypothesis' : 'Pick where you start and the data you ask for'));
    var opts = h ? c.hyp_options : c.start_options, right = h ? c.hyp_answer : c.start_answer, why = h ? c.hyp_why : c.start_why;
    var order = shuffle(opts.map(function (_, i) { return i; }), rngNew()), list = el('div', 'found-opts');
    order.forEach(function (oi, pos) {
      var b = btn(String.fromCharCode(65 + pos) + '. ' + opts[oi], 'found-opt', function () {
        if (st.answered) { return; }
        st.answered = true;
        var ok = oi === right;
        record(c.id + ':' + cur.part, ok);
        Array.prototype.forEach.call(list.children, function (n, p) { n.disabled = true; if (order[p] === right) { n.classList.add('right'); } else if (n === b) { n.classList.add('wrong'); } });
        explain(f, ok, why, 'the opening: step 6, hypothesis, starting point and data request');
        if (h) { nextBtn(f.foot, 'Next: the start').onclick = function () { cur.part = 's'; st.picked = true; render(); }; }
        else { nextBtn(f.foot, 'Next: type one sentence').onclick = function () { typedStep(cur); }; }
      });
      list.appendChild(b);
    });
    f.mid.appendChild(list);
  }
  function typedStep(cur) {
    var c = cur.complete, f = frame(progressText());
    f.mid.appendChild(el('p', 'found-topic muted small', 'Prompt: ' + c.prompt));
    f.mid.appendChild(el('p', 'step', 'Type one sentence: your hypothesis and where you start, in your own words.'));
    var ta = el('textarea', 'found-ta');
    ta.rows = 4; ta.setAttribute('aria-label', 'Your sentence'); ta.setAttribute('autocapitalize', 'sentences');
    f.mid.appendChild(ta);
    var model = el('div', 'found-explain'); model.hidden = true;
    model.appendChild(el('p', 'muted small', 'A model opening (compare, do not copy):'));
    model.appendChild(el('p', null, c.model));
    f.mid.appendChild(model);
    f.foot.appendChild(btn('Show the model', 'big found-next', function () {
      model.hidden = false; clear(f.foot);
      var typed = (ta.value || '').trim().slice(0, 300);
      if (typed) { var last = st.results[st.results.length - 1]; last.typed = typed; }
      f.foot.appendChild(btn(cur.part === 's' && st.idx >= st.queue.length - 1 ? 'Finish' : 'Next', 'big found-next', function () { st.idx += 1; render(); }));
    }));
  }

  // ---- module E study cards (unscored): value, unit, source, one line of why --------------------------
  function study(cards, done) {
    var i = 0;
    document.body.classList.add('found-open');
    $('view-found').hidden = false;
    $('view-home').hidden = true;
    function finish(go) {
      document.body.classList.remove('found-open');
      $('view-found').hidden = true;
      $('view-home').hidden = false;
      if (go) { done(); } else { host.home(); }
    }
    function show() {
      var f = frame('Study ' + (i + 1) + ' / ' + cards.length + ' · not scored'), c = cards[i];
      f.mid.appendChild(el('p', 'found-topic muted small', 'Learn it now. You are quizzed on it from the next session.'));
      f.mid.appendChild(el('p', 'found-prompt', c.title));
      f.mid.appendChild(el('h2', null, c.value));
      f.mid.appendChild(el('p', null, c.why));
      f.mid.appendChild(el('p', 'muted small', 'Source: ' + c.source));
      f.foot.appendChild(btn(i + 1 < cards.length ? 'Next card' : 'Done: start', 'big found-next', function () { i += 1; if (i < cards.length) { show(); } else { finish(true); } }));
      var x = f.mid.parentNode.querySelector('.found-end');
      if (x) { x.onclick = function () { finish(false); }; }
    }
    show();
  }

  // ---- end -----------------------------------------------------------------------------------------
  function closeView() {
    st = null;
    document.body.classList.remove('found-open');
    $('view-found').hidden = true;
    $('view-home').hidden = false;
    host.home();
  }
  function endSession(early) {
    var s = st, res = s.results;
    if (!res.length) { return closeView(); }
    var real = res.filter(function (r) { return !r.retry; }), items = real.length, correct = real.filter(function (r) { return r.ok; }).length;
    var secs = Math.round((Date.now() - s.t0) / 100) / 10;
    var modName = s.mode === 'quick' ? 'quickfire' : s.mode === 'review' ? 'foundations' : s.mode === 'cards' ? 'foundations-cards' : modFor(s.mode);
    var times = real.map(function (r) { return r.s; }).filter(function (x) { return typeof x === 'number'; }).sort(function (a, b) { return a - b; });
    var med = times.length ? (times.length % 2 ? times[(times.length - 1) / 2] : (times[times.length / 2 - 1] + times[times.length / 2]) / 2) : 0;
    var rec = { id: host.newId(modName), date: host.today(), module: modName, items: items, correct: correct, seconds: secs, accuracy: items ? Math.round(correct / items * 1000) / 1000 : 0,
      median_seconds: Math.round(med * 10) / 10,
      results: res.map(function (r) { var o = { id: r.id, ok: r.ok, s: r.s }; if (r.retry) { o.retry = true; } if (r.unsure) { o.unsure = true; } if (r.self) { o.self = true; } if (r.typed) { o.typed = r.typed; } return o; }),
      source: 'pocket' };
    if (early) { rec.notes = 'ended early'; }
    if (s.levels) { rec.levels = s.levels; }
    host.persist(rec, function (msg) { var n = $('found-saved'); if (n) { n.textContent = msg; } host.conn(); });
    summary(s, rec, items, correct);
  }
  function quickSummary(f, s, acc) {
    var per = {};
    s.results.forEach(function (r) { if (r.retry) { return; } var it = itemById(r.id); if (!it || !it.tag) { return; } var p = per[it.tag] || (per[it.tag] = { n: 0, ok: 0 }); p.n += 1; if (r.ok) { p.ok += 1; } });
    var lines = Object.keys(per).sort().map(function (t) { return t + ' ' + per[t].ok + '/' + per[t].n; });
    f.mid.appendChild(el('p', acc >= 0.85 ? 'verdict good' : 'verdict', acc >= 0.85 ? 'At or above 85%.' : 'Under 85%. Misses come back after 1, 3 and 7 days; another round now helps.'));
    f.mid.appendChild(el('p', 'muted small', lines.join(' · ')));
  }
  function summary(s, rec, items, correct) {
    var f = frame('Summary');
    f.mid.appendChild(el('h2', null, (s.mode === 'quick' ? 'Quickfire' : s.mode === 'review' ? 'Review' : s.mode === 'cards' ? 'Flashcards' : titleOf(s.mode)) + ': ' + correct + ' / ' + items + (items ? ' (' + Math.round(correct / items * 100) + '%)' : '')));
    var acc = items ? correct / items : 0;
    if (s.mode === 'review') { f.mid.appendChild(el('p', acc >= 0.9 ? 'verdict good' : 'verdict', acc >= 0.9 ? 'At or above the 90% goal.' : 'The goal is 90% or more. Misses return after 1, 3 and 7 days; do another round now.')); }
    if (s.mode === 'cards') { f.mid.appendChild(el('p', 'muted small', 'Self-graded: it feeds the review schedule, not your accuracy.')); }
    if (s.mode === 'quick') { quickSummary(f, s, acc); }
    var h = history(), lad = isMenu(s.mode) ? K.menuLadder(h) : K.ladder(h);
    if (lad.unlocked > s.lad0.unlocked) { f.mid.appendChild(el('p', 'verdict good', 'Unlocked: ' + titleOf(lad.current) + '.')); }
    else if (isLadder(s.mode)) {
      f.mid.appendChild(el('p', 'muted small', acc >= K.UNLOCK_ACC ? 'That session counts toward unlocking the next level (needs 2 in a row at 85% or more).' : 'Below 85%: no progress toward the next level this time.'));
    }
    var missed = s.results.filter(function (r) { return !r.ok && !r.retry; });
    if (missed.length && (s.mode === 'review' || s.mode === 'cards' || s.mode === 'quick')) {
      f.mid.appendChild(el('p', 'step', 'To revisit'));
      var ol = el('ul', 'found-miss');
      missed.forEach(function (r) { var it = itemById(r.id); if (it) { ol.appendChild(el('li', null, (it.kind ? it.options[it.answer] : it.q + ' → ' + it.options[it.answer]))); } });
      f.mid.appendChild(ol);
    }
    var saved = el('p', 'hint'); saved.id = 'found-saved'; saved.textContent = 'Saving…'; f.mid.appendChild(saved);
    var row = el('div', 'found-row two');
    row.appendChild(btn('Home', 'big', function () { closeView(); }));
    row.appendChild(btn('Again', 'big found-next', function () { var m = s.mode; st = null; start(m); }));
    f.foot.appendChild(row);
    st = null;
  }

  window.GymFound = {
    init: function (hooks) { host = hooks; },
    renderCard: function () { if (host) { renderCard(); } },
    study: study,
    startQuickfire: function () { start('quick'); },
    _start: function (m) { start(m); }
  };
})();
