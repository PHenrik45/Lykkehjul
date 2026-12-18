(function () {
  'use strict';

  // ---------- Konstanter ----------
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅ';
  const VOWELS = 'AEIOUYÆØÅ';
  const CONSONANTS = [...LETTERS].filter((l) => !VOWELS.includes(l)).join('');
  const FREQ = 'ERNTDAISLGOKMVFUBPHÅØJYÆCWZXQ'; // dansk bogstavhyppighed
  const VOWEL_PRICE = 250;
  const SOLVE_BONUS = 500;
  const SOLO_MISTAKES = 5;
  const BONUS_CONS = 5;
  // Risiko for spilleren: 0 = normal, 1 = «Mindre risiko» (75 % af FALLIT/MIST TUR drejes om), 2 = «Ingen risiko»
  const RISK_AVOID = [0, 0.75, 1];
  const RISK_TEXT = ['', '🍀 Mindre risiko', '🛡️ Ingen risiko'];
  const BONUS_VOWELS = 2;
  const BONUS_TIME = 15; // sekunder
  const BONUS_PRIZES = [10000, 15000, 20000, 25000, 30000, 40000, 50000, 75000, 100000];
  const LEVELS = ['Let', 'Mellem', 'Svær'];
  const CPU_NAMES = ['Birthe', 'Kaj'];
  const COLORS = ['#ff4d6d', '#ffc23c', '#2ec4b6'];
  const ROWS = [
    { start: 1, len: 12 },
    { start: 0, len: 14 },
    { start: 0, len: 14 },
    { start: 1, len: 12 },
  ];
  const KEY_ROWS = ['QWERTYUIOPÅ', 'ASDFGHJKLÆØ', 'ZXCVBNM'];

  const SEGMENTS = [
    1000, 400, 600, 300, 'F', 700, 450, 350, 800, 'M', 300, 400,
    550, 800, 500, 300, 900, 'F', 500, 650, 300, 700, 450, 600,
  ].map((v) => {
    if (v === 'F') return { type: 'bankrupt', label: 'FALLIT' };
    if (v === 'M') return { type: 'lose', label: 'MIST TUR' };
    return { type: 'value', value: v, label: String(v) };
  });

  // ---------- Hjælpere ----------
  const $ = (s) => document.querySelector(s);
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  const kr = (n) => `${n.toLocaleString('da-DK')} kr`;
  const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const isLetter = (ch) => LETTERS.includes(ch);
  const byFreq = (arr) => [...arr].sort((a, b) => FREQ.indexOf(a) - FREQ.indexOf(b));

  // ---------- Indstillinger ----------
  const DEFAULTS = { name: 'Dig', mode: 'cpu', levels: [0, 1], rounds: 4, animate: true, sound: true, bonus: true, host: 'kvinde' };
  function loadSettings() {
    try {
      const s = JSON.parse(localStorage.getItem('ordhjulet-settings') || 'null');
      return Object.assign({}, DEFAULTS, s || {});
    } catch (e) { return Object.assign({}, DEFAULTS); }
  }
  function saveSettings() {
    try { localStorage.setItem('ordhjulet-settings', JSON.stringify(settings)); } catch (e) { /* ignorer */ }
  }
  const settings = loadSettings();
  Sound.enabled = settings.sound;

  // ---------- Tavle-layout ----------
  function wrap(words, caps) {
    const lines = [''];
    let li = 0;
    for (const w of words) {
      if (w.length > 14) return null;
      const cand = lines[li] ? `${lines[li]} ${w}` : w;
      if (cand.length <= caps[li]) lines[li] = cand;
      else {
        li++;
        if (li >= caps.length || w.length > caps[li]) return null;
        lines[li] = w;
      }
    }
    return lines.length === caps.length ? lines : null;
  }
  function layoutPuzzle(text) {
    const words = text.split(' ');
    const options = [[1], [1, 2], [0, 1, 2], [1, 2, 3], [0, 1, 2, 3]];
    for (const rows of options) {
      const lines = wrap(words, rows.map((r) => ROWS[r].len));
      if (lines) return { rows, lines };
    }
    return null;
  }
  const VALID_PUZZLES = window.PUZZLES.filter((p) => layoutPuzzle(p.a));

  // ---------- DOM ----------
  const el = {
    board: $('#board'),
    boardWrap: $('#boardWrap'),
    hostess: $('#hostess'),
    category: $('#category'),
    message: $('#message'),
    players: $('#players'),
    keyboard: $('#keyboard'),
    roundInfo: $('#roundInfo'),
    btnSpin: $('#btnSpin'),
    btnVowel: $('#btnVowel'),
    btnSolve: $('#btnSolve'),
    menuOverlay: $('#menuOverlay'),
    safeBadge: $('#safeBadge'),
    pointer: $('#pointer'),
    btnAnim: $('#btnAnim'),
    btnSound: $('#btnSound'),
    btnMenu: $('#btnMenu'),
    startOverlay: $('#startOverlay'),
    roundOverlay: $('#roundOverlay'),
    solveOverlay: $('#solveOverlay'),
    solvePattern: $('#solvePattern'),
    solveTimer: $('#solveTimer'),
  };

  const hostess = new Hostess(el.hostess, settings.host);
  const wheel = new Wheel($('#wheel'), SEGMENTS);
  wheel.onTick = () => {
    Sound.tick();
    el.pointer.classList.remove('flick');
    void el.pointer.offsetWidth;
    el.pointer.classList.add('flick');
  };

  // ---------- Spiltilstand ----------
  let G = null;
  const ABORT = { abort: true };
  function alive(t) { if (!G || t !== G.token) throw ABORT; }
  async function wait(ms) { const t = G.token; await delay(ms); alive(t); }
  function run(p) { Promise.resolve(p).catch((e) => { if (e !== ABORT) console.error(e); }); }
  const cur = () => G.players[G.cur];

  function remaining(pool) {
    return [...new Set(G.cells.filter((c) => !c.open && pool.includes(c.ch)).map((c) => c.ch))];
  }
  const allOpen = () => G.cells.every((c) => c.open);
  const unusedIn = (pool) => [...pool].filter((l) => !G.used.has(l));
  const canSpin = () => remaining(CONSONANTS).length > 0 && unusedIn(CONSONANTS).length > 0;
  const canBuyVowel = (p) => p.round >= VOWEL_PRICE && remaining(VOWELS).length > 0;

  // ---------- Opsætning ----------
  function newGame() {
    const players = [{ name: (settings.name || 'Dig').trim().slice(0, 14) || 'Dig', cpu: false, level: null }];
    if (settings.mode === 'cpu') {
      players.push({ name: CPU_NAMES[0], cpu: true, level: settings.levels[0] });
      players.push({ name: CPU_NAMES[1], cpu: true, level: settings.levels[1] });
    }
    players.forEach((p, i) => Object.assign(p, { color: COLORS[i], round: 0, total: 0 }));
    G = {
      token: Symbol('game'),
      players,
      cur: 0,
      round: 0,
      totalRounds: settings.rounds,
      used: new Set(),
      usedPuzzles: new Set(),
      lastCategory: null,
      phase: 'idle',
      spinValue: 0,
      mistakes: 0,
      cells: [],
      bonus: null,
      risk: 0, // starter altid med normal risiko
    };
    refreshToggles();
    hide(el.startOverlay);
    hide(el.roundOverlay);
    Sound.playIntro();
    Sound.loadClip();
    run(startRound());
  }

  function pickPuzzle(extra = () => true) {
    let pool = VALID_PUZZLES.filter((p) => !G.usedPuzzles.has(p.a) && p.c !== G.lastCategory && extra(p));
    if (!pool.length) pool = VALID_PUZZLES.filter((p) => !G.usedPuzzles.has(p.a));
    if (!pool.length) { G.usedPuzzles.clear(); pool = VALID_PUZZLES; }
    const p = rand(pool);
    G.usedPuzzles.add(p.a);
    G.lastCategory = p.c;
    return p;
  }

  async function startRound() {
    G.round++;
    const pz = pickPuzzle();
    G.puzzle = pz;
    G.answer = pz.a;
    G.layout = layoutPuzzle(pz.a);
    G.used = new Set();
    G.mistakes = 0;
    G.spinValue = 0;
    G.players.forEach((p) => { p.round = 0; });
    G.cur = (G.round - 1) % G.players.length;
    G.phase = 'intro';
    renderBoard();
    renderKeyboard();
    el.category.textContent = pz.c;
    el.category.classList.remove('pop');
    void el.category.offsetWidth;
    el.category.classList.add('pop');
    hostessHome(true);
    updateUI();
    setMessage(`Runde ${G.round} af ${G.totalRounds} – kategorien er «${pz.c}»`);
    await wait(G.round === 1 ? 3400 : 1800);
    await beginTurn();
  }

  // ---------- Tavle ----------
  function renderBoard() {
    el.board.innerHTML = '';
    G.cells = [];
    const grid = Array.from({ length: 4 }, () => Array(14).fill(null));
    G.layout.rows.forEach((r, k) => {
      const line = G.layout.lines[k];
      const off = ROWS[r].start + Math.floor((ROWS[r].len - line.length) / 2);
      [...line].forEach((ch, j) => { grid[r][off + j] = ch; });
    });
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 14; c++) {
        const d = document.createElement('div');
        d.className = 'cell';
        const ch = grid[r][c];
        if ((r === 0 || r === 3) && (c === 0 || c === 13)) d.classList.add('void');
        else if (!ch || ch === ' ') d.classList.add('blank');
        else {
          d.classList.add('letter');
          d.innerHTML = `<div class="tile"><div class="face front"></div><div class="face back">${ch}</div></div>`;
          if (isLetter(ch)) G.cells.push({ ch, el: d, open: false });
          else d.classList.add('open', 'punct');
        }
        el.board.appendChild(d);
      }
    }
  }

  function openCell(c) {
    c.open = true;
    c.el.classList.remove('lit');
    c.el.classList.add('open');
  }

  async function revealCells(cells, { fast = false } = {}) {
    if (!cells.length) return;
    const animate = settings.animate && !fast;
    for (const c of cells) {
      c.el.classList.add('lit');
      Sound.ding();
      await wait(fast ? 40 : animate ? 200 : 110);
    }
    await wait(animate ? 300 : 250);
    if (!animate) {
      for (const c of cells) { openCell(c); Sound.flip(); await wait(fast ? 25 : 70); }
      await wait(350);
      return;
    }
    for (const c of cells) {
      await hostessGoTo(c.el);
      const r = c.el.getBoundingClientRect();
      hostess.reachTo(r.left + r.width / 2, r.top + r.height * 0.55);
      await wait(380);
      openCell(c);
      Sound.flip();
      await wait(260);
      hostess.setMode('idle');
      await wait(120);
    }
    await wait(120);
    // hun går hjem igen, vender sig mod publikum og vinker
    const tok = G.token;
    run((async () => {
      if (await hostess.walkTo(homeX()) && G.token === tok) {
        await hostess.face('front');
        if (hostess.mode !== 'idle') return;
        hostess.setMode('wave');
        await wait(1100);
        if (hostess.mode === 'wave') hostess.setMode('idle');
      }
    })());
  }

  // ---------- Værtinden ----------
  function homeX() {
    const tile = el.board.firstElementChild ? el.board.firstElementChild.getBoundingClientRect().width : 44;
    return 1.2 * tile + 2 - hostess.centerOffset();
  }
  function hostessHome(instant) {
    if (instant) { hostess.place(homeX()); hostess.face('front', true); hostess.setMode('idle'); return; }
    hostess.walkTo(homeX()).then((ok) => { if (ok) { hostess.face('front'); hostess.setMode('idle'); } });
  }
  function hostessCheer() {
    // et skridt ind på scenen, så de løftede arme ikke skæres af tavlens kant
    const tile = el.board.firstElementChild ? el.board.firstElementChild.getBoundingClientRect().width : 44;
    const x = Math.max(hostess.x, homeX() + 0.6 * tile);
    hostess.walkTo(x).then((ok) => { if (ok) { hostess.face('front'); hostess.setMode('cheer'); } });
  }
  async function hostessGoTo(cellEl) {
    const wr = el.boardWrap.getBoundingClientRect();
    const r = cellEl.getBoundingClientRect();
    const cx = r.left - wr.left - el.boardWrap.clientLeft + r.width / 2;
    const target = cx - hostess.centerOffset() - hostess.reachOffset(r);
    if (hostess.mode === 'wave' || hostess.mode === 'cheer') hostess.setMode('idle');
    await hostess.walkTo(target);
    await hostess.face('back');
    hostess.setMode('idle');
  }

  // ---------- Tastatur ----------
  function renderKeyboard() {
    el.keyboard.innerHTML = '';
    KEY_ROWS.forEach((row) => {
      const r = document.createElement('div');
      r.className = 'krow';
      for (const L of row) {
        const b = document.createElement('button');
        b.className = `key ${VOWELS.includes(L) ? 'vowel' : 'cons'}`;
        b.textContent = L;
        b.dataset.letter = L;
        b.addEventListener('click', () => onLetter(L));
        r.appendChild(b);
      }
      el.keyboard.appendChild(r);
    });
  }
  function markKey(L, cls) {
    const b = el.keyboard.querySelector(`[data-letter="${L}"]`);
    if (b) b.classList.add(cls);
  }

  // ---------- UI ----------
  function setMessage(text, tone) {
    el.message.textContent = text;
    el.message.className = `message ${tone || ''}`;
    el.message.classList.remove('bump');
    void el.message.offsetWidth;
    el.message.classList.add('bump');
  }

  function renderPlayers() {
    el.players.innerHTML = '';
    el.players.classList.toggle('solo', G.players.length === 1);
    G.players.forEach((p, i) => {
      const d = document.createElement('div');
      d.className = `player${i === G.cur && G.phase !== 'over' ? ' active' : ''}${p.cpu && i === G.cur && G.phase !== 'over' ? ' thinking' : ''}`;
      d.style.setProperty('--pc', p.color);
      const tag = p.cpu ? `<span class="tag">${LEVELS[p.level]}</span>` : '<span class="tag you">Dig</span>';
      let extra = '';
      if (G.players.length === 1) {
        const dots = Array.from({ length: SOLO_MISTAKES }, (_, k) => `<i class="${k < G.mistakes ? 'x' : ''}"></i>`).join('');
        extra = `<div class="mistakes" title="Fejl i denne runde">Fejl ${dots}</div>`;
      }
      d.innerHTML = `
        <div class="p-head"><span class="avatar">${p.name[0].toUpperCase()}</span><span class="p-name">${escapeHtml(p.name)}</span>${tag}</div>
        <div class="p-round">${kr(p.round)}</div>
        <div class="p-total">I alt: <b>${kr(p.total)}</b></div>${extra}`;
      el.players.appendChild(d);
    });
  }

  function updateUI() {
    if (!G) return;
    renderPlayers();
    el.roundInfo.textContent = G.phase === 'over' ? 'Spillet er slut' : G.bonus ? 'Bonusrunde' : `Runde ${G.round} af ${G.totalRounds}`;
    const p = cur();
    const human = !p.cpu;
    const turn = G.phase === 'turn' && human;
    el.btnSpin.disabled = !(turn && canSpin());
    el.btnVowel.disabled = !((turn || (G.phase === 'vowel' && human)) && canBuyVowel(p));
    el.btnVowel.classList.toggle('selected', G.phase === 'vowel');
    el.btnSolve.disabled = !turn;
    document.body.classList.toggle('human-turn', turn);
    el.keyboard.querySelectorAll('.key').forEach((b) => {
      const L = b.dataset.letter;
      const used = G.used.has(L);
      b.classList.toggle('used', used);
      let enabled = false;
      if (human && !used) {
        if (G.phase === 'consonant') enabled = !VOWELS.includes(L);
        if (G.phase === 'vowel') enabled = VOWELS.includes(L);
        if (G.phase === 'bonus-pick') enabled = bonusNeeds() === 'cons' ? !VOWELS.includes(L) : bonusNeeds() === 'vowel' && VOWELS.includes(L);
      }
      b.disabled = !enabled;
      b.classList.toggle('pick', enabled);
    });
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ---------- Turforløb ----------
  async function beginTurn() {
    G.phase = 'turn';
    G.spinValue = 0;
    const p = cur();
    updateUI();
    if (p.cpu) {
      setMessage(`${p.name} har turen …`);
      await wait(1000 + Math.random() * 700);
      await cpuTurn();
    } else {
      const parts = [];
      if (canSpin()) parts.push('drej hjulet');
      else parts.push('der er ikke flere konsonanter');
      if (canBuyVowel(p)) parts.push('køb en vokal');
      parts.push('løs opgaven');
      const prefix = G.players.length > 1 ? `Din tur, ${p.name}: ` : '';
      const txt = parts.join(', ').replace(/, ([^,]*)$/, ' eller $1');
      setMessage(prefix + txt.charAt(0).toUpperCase() + txt.slice(1) + '.');
    }
  }

  async function doSpin() {
    Sound.stopIntro(true);
    const p = cur();
    G.phase = 'spinning';
    updateUI();
    setMessage(`${p.name} drejer hjulet …`);
    const t = G.token;
    const seg = await wheel.spin({ avoid: !p.cpu ? RISK_AVOID[G.risk || 0] : 0 });
    alive(t);
    if (seg.type === 'bankrupt') {
      Sound.bankrupt();
      const lost = p.round;
      p.round = 0;
      updateUI();
      flashPlayer('bad');
      setMessage(lost > 0 ? `FALLIT! ${p.name} mister ${kr(lost)}.` : `FALLIT! ${p.name} mister turen.`, 'bad');
      await wait(2000);
      return nextPlayer();
    }
    if (seg.type === 'lose') {
      Sound.buzz();
      setMessage(`MIST TUR! ${p.name} må give turen videre.`, 'bad');
      await wait(1800);
      return nextPlayer();
    }
    G.spinValue = seg.value;
    G.phase = 'consonant';
    updateUI();
    if (p.cpu) {
      setMessage(`${kr(seg.value)} – ${p.name} vælger en konsonant …`);
      await wait(1100 + Math.random() * 600);
      return guessLetter(cpuPick(CONSONANTS), 'consonant');
    }
    setMessage(`${kr(seg.value)} pr. bogstav – vælg en konsonant!`, 'good');
  }

  async function guessLetter(L, kind) {
    const p = cur();
    G.used.add(L);
    G.phase = 'revealing';
    if (kind === 'vowel') { p.round -= VOWEL_PRICE; Sound.coin(); }
    updateUI();
    setMessage(kind === 'vowel' ? `${p.name} køber et «${L}»` : `${p.name} siger «${L}»`);
    await wait(700);
    const cells = G.cells.filter((c) => c.ch === L && !c.open);
    if (!cells.length) {
      markKey(L, 'miss');
      Sound.buzz();
      setMessage(`Desværre – der er intet ${L}.`, 'bad');
      await wait(1600);
      return nextPlayer();
    }
    markKey(L, 'hit');
    const n = cells.length;
    const count = n === 1 ? `ét ${L}` : `${n} × ${L}`;
    if (kind === 'consonant') {
      const won = n * G.spinValue;
      p.round += won;
      setMessage(`Der er ${count}! +${kr(won)}`, 'good');
    } else {
      setMessage(`Der er ${count}!`, 'good');
    }
    updateUI();
    await revealCells(cells);
    if (allOpen()) return roundWon(G.cur);
    if (kind === 'consonant' && remaining(CONSONANTS).length === 0) {
      // ingen konsonanter tilbage: klokken ringer, nu kan der kun købes vokaler eller løses
      Sound.bell(4);
      setMessage('🔔 Der er ikke flere konsonanter – køb en vokal eller løs opgaven!', 'good');
      await wait(1900);
    }
    await wait(400);
    return beginTurn();
  }

  async function doSolve(guess) {
    const p = cur();
    G.phase = 'revealing';
    updateUI();
    setMessage(`${p.name}: «${guess}»`);
    await wait(1500);
    if (isCorrect(guess)) return roundWon(G.cur);
    Sound.buzz();
    flashPlayer('bad');
    setMessage('Desværre, det var ikke rigtigt.', 'bad');
    await wait(1700);
    return nextPlayer();
  }

  function norm(s) {
    return s.toUpperCase().replace(/[^A-ZÆØÅ]/g, '');
  }
  function isCorrect(guess) {
    const a = norm(G.answer), g = norm(guess);
    if (a === g) return true;
    const alt = (s) => s.replace(/AA/g, 'Å').replace(/AE/g, 'Æ').replace(/OE/g, 'Ø');
    return alt(a) === alt(g);
  }

  async function nextPlayer() {
    G.spinValue = 0;
    if (G.players.length === 1) {
      G.mistakes++;
      updateUI();
      if (G.mistakes >= SOLO_MISTAKES) return roundLost();
      await wait(300);
      return beginTurn();
    }
    G.cur = (G.cur + 1) % G.players.length;
    return beginTurn();
  }

  async function roundWon(i) {
    G.phase = 'won';
    const p = G.players[i];
    const win = Math.max(0, p.round) + SOLVE_BONUS;
    Sound.solved();
    setMessage(`${p.name} løste opgaven!`, 'good');
    const rest = G.cells.filter((c) => !c.open);
    run(revealCells(rest, { fast: true }));
    hostessCheer();
    Confetti.burst();
    p.total += win;
    updateUI();
    await wait(1800 + rest.length * 60);
    showRoundOverlay({
      title: G.players.length === 1 ? 'Flot klaret!' : `${p.name} vinder runden!`,
      color: p.color,
      text: `+${kr(win)} (inkl. ${kr(SOLVE_BONUS)} i løsningsbonus)`,
    });
  }

  async function roundLost() {
    G.phase = 'won';
    Sound.bankrupt();
    setMessage('Ikke flere forsøg i denne runde.', 'bad');
    const rest = G.cells.filter((c) => !c.open);
    run(revealCells(rest, { fast: true }));
    await wait(1800 + rest.length * 60);
    showRoundOverlay({ title: 'Opgaven blev ikke løst', color: '#888', text: 'Rundens gevinst går tabt.' });
  }

  function showRoundOverlay({ title, color, text }) {
    const last = G.round >= G.totalRounds;
    const card = el.roundOverlay.querySelector('.card');
    card.style.setProperty('--pc', color);
    card.innerHTML = `
      <div class="ro-cat">${escapeHtml(G.puzzle.c)}</div>
      <div class="ro-answer">${escapeHtml(G.answer)}</div>
      <h2>${escapeHtml(title)}</h2>
      <p class="ro-win">${escapeHtml(text)}</p>
      <div class="standings">${standingsHtml()}</div>
      <button class="btn primary" id="btnNext">${last ? (settings.bonus ? 'Til bonusrunden' : 'Se slutresultatet') : 'Næste runde'}</button>`;
    show(el.roundOverlay);
    const btn = card.querySelector('#btnNext');
    btn.focus();
    btn.addEventListener('click', () => {
      hide(el.roundOverlay);
      hostess.setMode('idle');
      if (last && settings.bonus) run(startBonus());
      else if (last) gameOver();
      else run(startRound());
    });
  }

  function standingsHtml() {
    const sorted = [...G.players].sort((a, b) => b.total - a.total);
    return sorted.map((p, i) => `
      <div class="st-row" style="--pc:${p.color}"><span class="st-pos">${i + 1}.</span>
      <span class="st-name">${escapeHtml(p.name)}${p.cpu ? ` <small>(${LEVELS[p.level]})</small>` : ''}</span>
      <span class="st-total">${kr(p.total)}</span></div>`).join('');
  }

  function gameOver() {
    G.phase = 'over';
    updateUI();
    const sorted = [...G.players].sort((a, b) => b.total - a.total);
    const winner = sorted[0];
    const youWon = !winner.cpu;
    const card = el.roundOverlay.querySelector('.card');
    card.style.setProperty('--pc', winner.color);
    let title;
    if (G.players.length === 1) title = `Du vandt ${kr(winner.total)}!`;
    else if (sorted[1] && sorted[1].total === winner.total) title = 'Uafgjort!';
    else title = youWon ? 'Tillykke – du vandt!' : `${winner.name} vinder spillet`;
    const me = G.players.find((p) => !p.cpu);
    const canSave = me && me.total > 0;
    card.innerHTML = `
      <div class="ro-cat">Slutresultat</div>
      <h2 class="big">${escapeHtml(title)}</h2>
      <div class="standings">${standingsHtml()}</div>
      ${canSave ? `<div class="hs-save">
        <div class="hs-save-t">Gem dine ${kr(me.total)} på highscorelisten</div>
        <div class="hs-save-row"><input id="hsName" maxlength="20" autocomplete="off" aria-label="Navn til highscorelisten" value="${escapeHtml(me.name === 'Dig' ? '' : me.name)}" placeholder="Dit navn">
        <button class="btn gold" id="hsSave">Gem</button></div>
        <div class="hs-msg" id="hsMsg"></div>
      </div>` : ''}
      <div class="hs-list small" id="hsInline"></div>
      <div class="row-btns"><button class="btn primary" id="btnAgain">Spil igen</button>
      <button class="btn" id="btnSettings">Indstillinger</button></div>`;
    show(el.roundOverlay);
    const inline = card.querySelector('#hsInline');
    loadHighscores(inline);
    if (canSave) {
      const btn = card.querySelector('#hsSave'), input = card.querySelector('#hsName'), msg = card.querySelector('#hsMsg');
      const save = async () => {
        const navn = input.value.trim();
        if (!navn) { msg.textContent = 'Skriv dit navn først.'; msg.className = 'hs-msg bad'; input.focus(); return; }
        btn.disabled = true; input.disabled = true;
        msg.textContent = 'Gemmer …'; msg.className = 'hs-msg';
        const r = await hsRequest({ navn, beloeb: me.total });
        if (r.ok) {
          msg.textContent = r.rank <= 10 ? `Du kom ind som nr. ${r.rank} på listen! 🎉` : `Gemt – du blev nr. ${r.rank}.`;
          msg.className = 'hs-msg good';
          renderHighscores(inline, r.list, r.id);
          if (navn !== settings.name) { settings.name = navn; saveSettings(); nameInput.value = navn; }
        } else {
          msg.textContent = r.fejl; msg.className = 'hs-msg bad';
          btn.disabled = false; input.disabled = false;
        }
      };
      btn.addEventListener('click', save);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    }
    if (youWon) { Sound.fanfare(); Confetti.burst(); Confetti.burst(); }
    setMessage('Tak for spillet!');
    card.querySelector('#btnAgain').addEventListener('click', newGame);
    card.querySelector('#btnSettings').addEventListener('click', () => { hide(el.roundOverlay); openStart(); });
  }

  // ---------- Highscoreliste (api/highscore.php på webhotellet) ----------
  const HS_URL = 'api/highscore.php';
  async function hsRequest(body) {
    try {
      const res = await fetch(HS_URL, body
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        : { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (data && typeof data.ok === 'boolean') return data.ok ? data : { ok: false, fejl: data.fejl || 'Ukendt fejl.' };
      return { ok: false, fejl: 'Highscorelisten kan ikke nås lige nu.' };
    } catch (e) {
      return { ok: false, fejl: 'Highscorelisten kan ikke nås lige nu.' };
    }
  }
  function renderHighscores(box, list, mark) {
    if (!list.length) { box.innerHTML = '<p class="hs-empty">Listen er tom – bliv den første!</p>'; return; }
    const dato = (c) => { const d = new Date(String(c).replace(' ', 'T')); return isNaN(d) ? '' : d.toLocaleDateString('da-DK'); };
    box.innerHTML = `<ol>${list.map((r, i) => `
      <li class="${r.id === mark ? 'me' : ''}"><span class="hs-rank">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
        <span class="hs-name">${escapeHtml(r.navn)}</span><span class="hs-date">${dato(r.created)}</span>
        <b class="hs-amt">${kr(r.beloeb)}</b></li>`).join('')}</ol>`;
  }
  async function loadHighscores(box) {
    box.innerHTML = '<p class="hs-empty">Henter highscorelisten …</p>';
    const r = await hsRequest();
    if (r.ok) renderHighscores(box, r.list);
    else box.innerHTML = `<p class="hs-empty">${escapeHtml(r.fejl)}</p>`;
  }
  const hsOverlay = $('#hsOverlay');
  $('#btnHighscore').addEventListener('click', () => { show(hsOverlay); loadHighscores($('#hsList')); setTimeout(() => $('#hsClose').focus(), 50); });
  $('#hsClose').addEventListener('click', () => hide(hsOverlay));

  // ---------- Bonusrunde ----------
  function bonusNeeds() {
    if (!G.bonus) return null;
    const cons = G.bonus.picks.filter((l) => !VOWELS.includes(l)).length;
    const vow = G.bonus.picks.length - cons;
    if (cons < BONUS_CONS) return 'cons';
    if (vow < BONUS_VOWELS) return 'vowel';
    return null;
  }

  async function startBonus() {
    const sorted = [...G.players].sort((a, b) => b.total - a.total);
    const player = sorted[0];
    G.cur = G.players.indexOf(player);
    const pz = pickPuzzle((p) => p.a.replace(/[^A-ZÆØÅ]/g, '').length >= 10);
    G.puzzle = pz;
    G.answer = pz.a;
    G.layout = layoutPuzzle(pz.a);
    G.used = new Set();
    G.spinValue = 0;
    G.players.forEach((p) => { p.round = 0; });
    G.bonus = { player, picks: [], prize: rand(BONUS_PRIZES), submit: null };
    G.phase = 'bonus-intro';
    renderBoard();
    renderKeyboard();
    el.category.textContent = pz.c;
    el.category.classList.remove('pop');
    void el.category.offsetWidth;
    el.category.classList.add('pop');
    hostessHome(true);
    updateUI();
    Sound.start();
    setMessage(`Bonusrunde for ${player.name}! Kategorien er «${pz.c}»`, 'good');
    await wait(2200);
    G.phase = 'bonus-pick';
    updateUI();
    if (player.cpu) return cpuBonus();
    setMessage(`Vælg ${BONUS_CONS} konsonanter og ${BONUS_VOWELS} vokaler – start med konsonanterne`);
  }

  function bonusPick(L) {
    const need = bonusNeeds();
    if (!need || (need === 'cons') === VOWELS.includes(L)) return;
    G.bonus.picks.push(L);
    G.used.add(L);
    Sound.flip();
    updateUI();
    const next = bonusNeeds();
    const picked = G.bonus.picks.join(' ');
    const nCons = G.bonus.picks.filter((l) => !VOWELS.includes(l)).length;
    const nVow = G.bonus.picks.length - nCons;
    if (next === 'cons') {
      const n = BONUS_CONS - nCons;
      setMessage(`Valgt: ${picked} – vælg ${n} konsonant${n === 1 ? '' : 'er'} mere`);
    } else if (next === 'vowel') {
      const n = BONUS_VOWELS - nVow;
      setMessage(`Valgt: ${picked} – vælg ${n === BONUS_VOWELS ? 'nu' : ''} ${n} vokal${n === 1 ? '' : 'er'}${n === BONUS_VOWELS ? '' : ' mere'}`.replace('  ', ' '));
    }
    else run(bonusReveal());
  }

  async function bonusReveal() {
    G.phase = 'revealing';
    updateUI();
    const picks = G.bonus.picks;
    setMessage(`${G.bonus.player.name} har valgt ${picks.join(', ')}`);
    await wait(1000);
    picks.forEach((L) => markKey(L, G.cells.some((c) => c.ch === L) ? 'hit' : 'miss'));
    const cells = G.cells.filter((c) => picks.includes(c.ch) && !c.open);
    if (cells.length) await revealCells(cells);
    else { Sound.buzz(); setMessage('Ingen af bogstaverne er med …', 'bad'); await wait(1200); }
    if (allOpen()) return bonusDone(true);
    await wait(500);
    G.phase = 'bonus-solve';
    updateUI();
    return G.bonus.player.cpu ? cpuBonusSolve() : humanBonusSolve();
  }

  function humanBonusSolve() {
    const t = G.token;
    setMessage(`Du har ${BONUS_TIME} sekunder – løs opgaven!`);
    onSolvePattern();
    el.solveTimer.hidden = false;
    $('#solveCancel').hidden = true;
    show(el.solveOverlay);
    focusFirstSlot();
    setTimeout(focusFirstSlot, 50);
    return new Promise((resolve) => {
      const end = performance.now() + BONUS_TIME * 1000;
      let lastSec = BONUS_TIME + 1;
      const finish = (ok) => {
        clearInterval(id);
        G.bonus.submit = null;
        el.solveTimer.hidden = true;
        $('#solveCancel').hidden = false;
        hide(el.solveOverlay);
        resolve(bonusDone(ok));
      };
      const id = setInterval(() => {
        if (!G || t !== G.token) { clearInterval(id); return; }
        const left = Math.max(0, (end - performance.now()) / 1000);
        const sec = Math.ceil(left);
        el.solveTimer.querySelector('b').textContent = sec;
        el.solveTimer.querySelector('i').style.width = `${(left / BONUS_TIME) * 100}%`;
        el.solveTimer.classList.toggle('urgent', left <= 5);
        if (sec < lastSec) { lastSec = sec; if (sec <= 5 && sec > 0) Sound.tone(880, 0.12, { type: 'square', vol: 0.05 }); }
        if (left <= 0) finish(false);
      }, 100);
      G.bonus.submit = (v) => {
        if (isCorrect(v)) finish(true);
        else {
          Sound.buzz();
          slots().forEach((x) => { x.value = ''; });
          refreshSolveOk();
          el.solvePattern.classList.remove('shake');
          void el.solvePattern.offsetWidth;
          el.solvePattern.classList.add('shake');
          focusFirstSlot();
        }
      };
    });
  }

  async function cpuBonus() {
    const p = G.bonus.player;
    setMessage(`${p.name} vælger bogstaver …`);
    while (bonusNeeds()) {
      await wait(900);
      const L = cpuPick(bonusNeeds() === 'cons' ? CONSONANTS : VOWELS);
      G.bonus.picks.push(L);
      G.used.add(L);
      Sound.flip();
      updateUI();
      setMessage(`${p.name} vælger: ${G.bonus.picks.join(' ')}`);
    }
    await wait(700);
    return bonusReveal();
  }

  async function cpuBonusSolve() {
    const p = G.bonus.player;
    const frac = G.cells.filter((c) => c.open).length / G.cells.length;
    const base = [0.2, 0.35, 0.55][p.level];
    const success = Math.random() < Math.min(0.95, base + frac * 0.6);
    const solveAt = success ? 2 + Math.random() * (BONUS_TIME - 4) : BONUS_TIME + 1;
    for (let s = BONUS_TIME; s > 0; s--) {
      setMessage(`${p.name} tænker … ${s}`);
      if (s <= 5) Sound.tone(880, 0.12, { type: 'square', vol: 0.05 });
      await wait(1000);
      if (BONUS_TIME - s + 1 >= solveAt) {
        setMessage(`${p.name}: «${G.answer}»`);
        await wait(1200);
        return bonusDone(true);
      }
    }
    return bonusDone(false);
  }

  async function bonusDone(won) {
    G.phase = 'won';
    const p = G.bonus.player;
    const prize = G.bonus.prize;
    const rest = G.cells.filter((c) => !c.open);
    run(revealCells(rest, { fast: true }));
    if (won) {
      p.total += prize;
      Sound.solved();
      Confetti.burst();
      hostessCheer();
      setMessage(`${p.name} løste bonusopgaven!`, 'good');
    } else {
      Sound.bankrupt();
      setMessage('Tiden er gået!', 'bad');
    }
    updateUI();
    await wait(1800 + rest.length * 60);
    const card = el.roundOverlay.querySelector('.card');
    card.style.setProperty('--pc', won ? p.color : '#888');
    const you = !p.cpu;
    const title = won ? (you ? 'Du klarede bonusrunden!' : `${p.name} klarede bonusrunden!`) : 'Bonusopgaven blev ikke løst';
    card.innerHTML = `
      <div class="ro-cat">Bonusrunde · ${escapeHtml(G.puzzle.c)}</div>
      <div class="ro-answer">${escapeHtml(G.answer)}</div>
      <h2>${escapeHtml(title)}</h2>
      <div class="envelope ${won ? 'won' : ''}"><span>I kuverten lå</span><b>${kr(prize)}</b></div>
      <div class="standings">${standingsHtml()}</div>
      <button class="btn primary" id="btnNext">Se slutresultatet</button>`;
    show(el.roundOverlay);
    const btn = card.querySelector('#btnNext');
    btn.focus();
    btn.addEventListener('click', () => {
      hide(el.roundOverlay);
      hostess.setMode('idle');
      gameOver();
    });
  }

  function flashPlayer(cls) {
    const d = el.players.children[G.cur];
    if (!d) return;
    d.classList.remove('flash-bad');
    void d.offsetWidth;
    d.classList.add(`flash-${cls}`);
  }

  // ---------- Computerspillere ----------
  async function cpuTurn() {
    const p = cur();
    const lvl = p.level;
    const total = G.cells.length;
    const open = G.cells.filter((c) => c.open).length;
    const frac = open / total;
    const remCons = remaining(CONSONANTS);
    const remVow = remaining(VOWELS);
    const unknown = remCons.length + remVow.length;
    const threshold = [0.82, 0.68, 0.52][lvl];

    const wantsSolve =
      frac >= threshold ||
      (lvl === 2 && unknown <= 2 && frac > 0.35) ||
      (lvl >= 1 && unknown <= 1) ||
      (!canSpin() && !canBuyVowel(p));
    if (wantsSolve) return cpuSolve(frac);

    const vowelChance = [0.25, 0.4, 0.55][lvl];
    const wantVowel = canBuyVowel(p) && (!canSpin() || Math.random() < vowelChance);
    if (wantVowel) {
      G.phase = 'vowel';
      updateUI();
      setMessage(`${p.name} køber en vokal …`);
      await wait(900);
      return guessLetter(cpuPick(VOWELS), 'vowel');
    }
    if (canSpin()) return doSpin();
    return cpuSolve(frac);
  }

  function cpuPick(pool) {
    const lvl = cur().level;
    const cand = unusedIn(pool);
    const inPuzzle = cand.filter((l) => G.cells.some((c) => c.ch === l && !c.open));
    const pCorrect = [0.4, 0.62, 0.86][lvl];
    if (inPuzzle.length && Math.random() < pCorrect) {
      if (lvl === 2) {
        const cnt = (l) => G.cells.filter((c) => c.ch === l && !c.open).length;
        return inPuzzle.sort((a, b) => cnt(b) - cnt(a))[0];
      }
      if (lvl === 1) return byFreq(inPuzzle)[0];
      return rand(inPuzzle);
    }
    const sorted = byFreq(cand);
    if (lvl === 0) {
      // Vægtet tilfældigt efter hyppighed – men lidt tilfældigt
      const weights = sorted.map((_, i) => sorted.length - i + 3);
      let r = Math.random() * weights.reduce((a, b) => a + b, 0);
      for (let i = 0; i < sorted.length; i++) { r -= weights[i]; if (r <= 0) return sorted[i]; }
      return sorted[0];
    }
    const k = Math.min(lvl === 1 ? 4 : 2, sorted.length);
    return sorted[Math.floor(Math.random() * k)];
  }

  async function cpuSolve(frac) {
    const p = cur();
    const lvl = p.level;
    const pRight = lvl === 2 ? 1 : lvl === 1 ? Math.min(0.97, 0.55 + frac * 0.5) : Math.min(0.9, 0.35 + frac * 0.6);
    setMessage(`${p.name} vil gerne løse opgaven …`);
    await wait(1200);
    const guess = Math.random() < pRight ? G.answer : fakeGuess();
    return doSolve(guess);
  }

  function fakeGuess() {
    let k = 0;
    let changed = false;
    const common = FREQ.slice(0, 16);
    const chars = [...G.answer].map((ch) => {
      if (!isLetter(ch)) return ch;
      const cell = G.cells[k++];
      if (cell.open) return ch;
      const r = rand([...common].filter((l) => l !== ch));
      if (Math.random() < 0.6 || !changed) { changed = true; return r; }
      return ch;
    });
    return chars.join('');
  }

  // ---------- Menneskelige handlinger ----------
  function humanCan(phase) { return G && G.phase === phase && !cur().cpu; }

  function onSpin() {
    Sound.ensure();
    if (!humanCan('turn') || !canSpin()) return;
    run(doSpin());
  }
  function onVowel() {
    if (!G || cur().cpu) return;
    if (G.phase === 'vowel') { run(beginTurn()); return; }
    if (G.phase !== 'turn' || !canBuyVowel(cur())) return;
    G.phase = 'vowel';
    updateUI();
    setMessage(`Vælg en vokal (koster ${kr(VOWEL_PRICE)}).`);
  }
  function onLetter(L) {
    if (!G || cur().cpu || G.used.has(L)) return;
    if (G.phase === 'bonus-pick') { bonusPick(L); return; }
    if (G.phase === 'consonant' && !VOWELS.includes(L)) run(guessLetter(L, 'consonant'));
    else if (G.phase === 'vowel' && VOWELS.includes(L)) run(guessLetter(L, 'vowel'));
  }
  function onSolve() {
    if (!humanCan('turn')) return;
    G.phase = 'solving';
    updateUI();
    onSolvePattern();
    show(el.solveOverlay);
    focusFirstSlot();
    setTimeout(focusFirstSlot, 50);
  }

  // Løs-dialogen: kun de manglende bogstaver kan udfyldes – ét felt pr. bogstav
  function onSolvePattern() {
    let k = 0;
    const words = G.answer.split(' ').map((w) => [...w].map((ch) => {
      if (!isLetter(ch)) return `<span class="ch open">${escapeHtml(ch)}</span>`;
      const c = G.cells[k++];
      return c.open
        ? `<span class="ch open">${ch}</span>`
        : '<input class="ch slot" maxlength="2" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Manglende bogstav">';
    }).join(''));
    el.solvePattern.innerHTML = words.map((w) => `<span class="word">${w}</span>`).join('<span class="sp"></span>');
    el.solvePattern.classList.remove('shake');
    refreshSolveOk();
  }
  const slots = () => [...el.solvePattern.querySelectorAll('.slot')];
  function focusFirstSlot() {
    const all = slots();
    const empty = all.find((x) => !x.value) || all[0];
    if (empty) empty.focus();
  }
  function refreshSolveOk() {
    $('#solveOk').disabled = slots().some((x) => !x.value);
  }
  function readGuess() {
    const vals = slots().map((x) => x.value);
    if (vals.some((v) => !v)) return null;
    let k = 0, j = 0;
    return [...G.answer].map((ch) => {
      if (!isLetter(ch)) return ch;
      return G.cells[k++].open ? ch : vals[j++];
    }).join('');
  }
  el.solvePattern.addEventListener('input', (e) => {
    const x = e.target;
    if (!x.classList.contains('slot')) return;
    const L = [...x.value.toUpperCase()].filter(isLetter).pop() || '';
    x.value = L;
    refreshSolveOk();
    if (L) {
      // Videre til næste tomme felt; er alle udfyldt, flyttes fokus til «Løs»,
      // så ekstra tastetryk ikke overskriver noget
      const all = slots();
      const i = all.indexOf(x);
      const next = all.slice(i + 1).find((y) => !y.value) || all.slice(0, i).find((y) => !y.value);
      if (next) { next.focus(); next.select(); } else $('#solveOk').focus();
    }
  });
  el.solvePattern.addEventListener('keydown', (e) => {
    const x = e.target;
    if (!x.classList.contains('slot')) return;
    const all = slots();
    const i = all.indexOf(x);
    if (e.key === 'Backspace' && !x.value && i > 0) {
      e.preventDefault();
      all[i - 1].value = '';
      all[i - 1].focus();
      refreshSolveOk();
    } else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); all[i - 1].focus(); }
    else if (e.key === 'ArrowRight' && i < all.length - 1) { e.preventDefault(); all[i + 1].focus(); }
    else if (e.key === 'Enter') { e.preventDefault(); submitSolve(); }
    else if (e.key === 'Escape') cancelSolve();
  });
  el.solvePattern.addEventListener('focusin', (e) => { if (e.target.classList.contains('slot')) e.target.select(); });

  function submitSolve() {
    const v = readGuess();
    if (!v) { focusFirstSlot(); return; }
    if (G && G.phase === 'bonus-solve') { if (G.bonus.submit) G.bonus.submit(v); return; }
    hide(el.solveOverlay);
    run(doSolve(v));
  }
  function cancelSolve() {
    if (G && G.phase === 'bonus-solve') return;
    hide(el.solveOverlay);
    if (G && G.phase === 'solving') { G.phase = 'turn'; updateUI(); }
  }

  el.btnSpin.addEventListener('click', onSpin);
  $('#wheel').addEventListener('click', onSpin);
  el.btnVowel.addEventListener('click', onVowel);
  el.btnSolve.addEventListener('click', onSolve);
  $('#solveOk').addEventListener('click', submitSolve);
  $('#solveCancel').addEventListener('click', cancelSolve);

  document.addEventListener('keydown', (e) => {
    if (!G || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!el.solveOverlay.hidden && !e.target.classList.contains('slot')) {
      // Bogstav tastet uden fokus i et felt: sæt det i første tomme felt
      const L = e.key.toUpperCase();
      const empty = slots().find((x) => !x.value);
      if (L.length === 1 && isLetter(L) && empty) {
        e.preventDefault();
        empty.value = L;
        empty.dispatchEvent(new Event('input', { bubbles: true }));
      } else if (e.key === 'Backspace') {
        // Tilbage fra «Løs»-knappen: slet sidste udfyldte bogstav
        e.preventDefault();
        const filled = slots().filter((x) => x.value);
        const last = filled[filled.length - 1];
        if (last) { last.value = ''; last.focus(); refreshSolveOk(); }
      } else if (e.key === 'Enter' && e.target.id !== 'solveOk') submitSolve();
      return;
    }
    if (!el.menuOverlay.hidden) { if (e.key === 'Escape') closeMenu(); return; }
    if (!hsOverlay.hidden) { if (e.key === 'Escape') hide(hsOverlay); return; }
    if (!el.solveOverlay.hidden || !el.startOverlay.hidden || !el.roundOverlay.hidden) return;
    const k = e.key.toUpperCase();
    if (k.length === 1 && isLetter(k)) { onLetter(k); return; }
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onSpin(); }
  });

  // ---------- Overlays ----------
  function show(o) { o.hidden = false; requestAnimationFrame(() => o.classList.add('show')); }
  function hide(o) { o.classList.remove('show'); o.hidden = true; }

  // ---------- Startskærm ----------
  function bindSeg(name, get, set) {
    const group = document.querySelector(`[data-seg="${name}"]`);
    const btns = [...group.querySelectorAll('button')];
    const refresh = () => btns.forEach((b) => b.classList.toggle('on', b.dataset.v === String(get())));
    btns.forEach((b) => b.addEventListener('click', () => { set(b.dataset.v); refresh(); refreshStart(); }));
    refresh();
  }
  function refreshStart() {
    $('#cpuSettings').classList.toggle('disabled', settings.mode !== 'cpu');
  }
  bindSeg('mode', () => settings.mode, (v) => { settings.mode = v; });
  bindSeg('lvl0', () => settings.levels[0], (v) => { settings.levels[0] = +v; });
  bindSeg('lvl1', () => settings.levels[1], (v) => { settings.levels[1] = +v; });
  bindSeg('rounds', () => settings.rounds, (v) => { settings.rounds = +v; });
  bindSeg('bonus', () => (settings.bonus ? '1' : '0'), (v) => { settings.bonus = v === '1'; });
  bindSeg('animate', () => (settings.animate ? '1' : '0'), (v) => { settings.animate = v === '1'; refreshToggles(); });
  bindSeg('host', () => settings.host, (v) => setHost(v));
  bindSeg('menuHost', () => settings.host, (v) => setHost(v));
  // Vælg vært: damen (standard) eller manden – kan også skiftes under spillet
  function setHost(v) {
    settings.host = v === 'mand' ? 'mand' : 'kvinde';
    hostess.setCharacter(settings.host);
    saveSettings();
    document.querySelectorAll('[data-seg="host"] button, [data-seg="menuHost"] button').forEach((b) =>
      b.classList.toggle('on', b.dataset.v === settings.host));
  }
  const nameInput = $('#nameInput');
  nameInput.value = settings.name;
  refreshStart();

  function openStart() {
    show(el.startOverlay);
  }
  $('#btnStart').addEventListener('click', () => {
    settings.name = nameInput.value.trim() || 'Dig';
    saveSettings();
    Sound.ensure();
    newGame();
  });
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#btnStart').click(); });

  function refreshToggles() {
    const risk = (G && G.risk) || 0;
    const setSw = (id, on) => {
      const input = $(id);
      input.checked = on;
      const label = input.closest('.switch');
      label.classList.toggle('on', on);
      label.querySelector('.sw-state').textContent = on ? 'TIL' : 'FRA';
    };
    document.querySelectorAll('[data-seg="menuRisk"] button').forEach((b) => b.classList.toggle('on', +b.dataset.v === risk));
    setSw('#menuAnim', settings.animate);
    setSw('#menuSound', settings.sound);
    el.safeBadge.hidden = !risk;
    el.safeBadge.textContent = RISK_TEXT[risk];
    el.btnAnim.textContent = settings.animate ? 'Værten vender' : 'Vend med det samme';
    el.btnAnim.classList.toggle('off', !settings.animate);
    el.btnSound.textContent = settings.sound ? '🔊' : '🔇';
    el.btnSound.title = settings.sound ? 'Slå lyd fra' : 'Slå lyd til';
    document.querySelectorAll('[data-seg="animate"] button').forEach((b) =>
      b.classList.toggle('on', b.dataset.v === (settings.animate ? '1' : '0')));
  }
  // ---------- Menu under spillet ----------
  const gameRunning = () => G && G.players && G.round > 0 && G.phase !== 'over' && el.startOverlay.hidden;
  function openMenu() {
    $('#menuRiskRow').classList.toggle('disabled', !gameRunning());
    refreshToggles();
    show(el.menuOverlay);
    setTimeout(() => $('#menuResume').focus(), 50);
  }
  function closeMenu() { hide(el.menuOverlay); }
  // Kontakterne er rigtige afkrydsningsfelter: deres egen tilstand er sandheden
  document.querySelectorAll('[data-seg="menuRisk"] button').forEach((b) => b.addEventListener('click', () => {
    if (gameRunning()) G.risk = +b.dataset.v;
    refreshToggles();
  }));
  $('#menuAnim').addEventListener('change', (e) => {
    settings.animate = e.target.checked;
    saveSettings();
    refreshToggles();
  });
  $('#menuSound').addEventListener('change', (e) => {
    settings.sound = e.target.checked;
    Sound.enabled = settings.sound;
    if (!settings.sound) Sound.stopIntro();
    saveSettings();
    refreshToggles();
  });
  $('#menuResume').addEventListener('click', closeMenu);
  el.menuOverlay.addEventListener('click', (e) => { if (e.target === el.menuOverlay) closeMenu(); });
  $('#menuQuit').addEventListener('click', () => {
    if (!confirm('Vil du afslutte det igangværende spil?')) return;
    closeMenu();
    quitToStart();
  });
  el.btnAnim.addEventListener('click', () => { settings.animate = !settings.animate; saveSettings(); refreshToggles(); });
  el.btnSound.addEventListener('click', () => {
    settings.sound = !settings.sound;
    Sound.enabled = settings.sound;
    if (!settings.sound) Sound.stopIntro();
    saveSettings();
    refreshToggles();
  });
  el.btnMenu.addEventListener('click', () => {
    if (gameRunning()) { openMenu(); return; }
    quitToStart();
  });
  function quitToStart() {
    if (G) { G.token = Symbol('aborted'); G.risk = 0; }
    refreshToggles();
    Sound.stopIntro();
    el.solveTimer.hidden = true;
    $('#solveCancel').hidden = false;
    hide(el.roundOverlay);
    hide(el.solveOverlay);
    openStart();
  }
  refreshToggles();

  window.addEventListener('resize', () => { if (G && G.phase !== 'revealing') hostessHome(true); });

  // Demo-tavle bag startskærmen
  G = { token: Symbol('demo'), players: [{ name: 'Dig', cpu: false, color: COLORS[0], round: 0, total: 0 }], cur: 0, phase: 'idle', used: new Set(), cells: [], round: 0, totalRounds: 0 };
  G.layout = layoutPuzzle('VELKOMMEN TIL ORDHJULET');
  G.answer = 'VELKOMMEN TIL ORDHJULET';
  renderBoard();
  G.cells.forEach(openCell);
  renderKeyboard();
  el.category.textContent = 'Velkommen';
  hostessHome(true);
  updateUI();
  el.players.innerHTML = '';
  setMessage('Vælg indstillinger og tryk «Start spillet».');
  openStart();

  // Til test/fejlfinding
  window.__ordhjulet = { get G() { return G; }, layoutPuzzle, VALID_PUZZLES, wheel, hostess };
})();

// ---------- Projektmenu (domænets adgangssystem) ----------
// Menuen hentes fra api/menu.php. Er enheden ikke tilmeldt (redirect) eller har brugeren ikke
// adgang (403), vises spillet blot uden menu.
(function () {
  'use strict';
  const box = document.getElementById('pmenu');
  const btn = document.getElementById('pmBtn');
  const drop = document.getElementById('pmDrop');
  if (!box || !btn || !drop || !window.fetch) return;

  function setOpen(open, focusBtn) {
    drop.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) {
      const r = btn.getBoundingClientRect();
      drop.style.setProperty('--pm-top', Math.round(r.bottom + 6) + 'px');
    }
    if (!open && focusBtn) btn.focus();
  }

  async function hent(qs) {
    let r;
    try {
      r = await fetch('api/menu.php' + (qs || ''), { credentials: 'same-origin', redirect: 'manual', cache: 'no-store' });
    } catch (e) { return; }
    if (r.type === 'opaqueredirect' || r.redirected || !r.ok) return;           // ikke tilmeldt / ingen adgang
    if (!(r.headers.get('content-type') || '').includes('application/json')) return;
    const d = await r.json().catch(() => null);
    if (!d || !d.ok || typeof d.html !== 'string') return;
    drop.innerHTML = d.html;
    // Nummervalget skal sendes til api/menu.php (siden selv er statisk) uden at forlade spillet
    drop.querySelectorAll('form').forEach(f => {
      const send = () => {
        const p = new URLSearchParams(new FormData(f));
        const n = p.get('adgang_nummer');
        if (n !== null) hent('?adgang_nummer=' + encodeURIComponent(n)).then(() => drop.querySelector('select, button, a')?.focus());
      };
      f.submit = send;
      f.addEventListener('submit', ev => { ev.preventDefault(); send(); });
    });
    box.hidden = false;
  }

  btn.addEventListener('click', () => setOpen(drop.hidden));
  drop.addEventListener('click', ev => { if (ev.target.closest('a')) setOpen(false); });
  document.addEventListener('click', ev => { if (!drop.hidden && !box.contains(ev.target)) setOpen(false); });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && !drop.hidden) { ev.stopPropagation(); setOpen(false, true); }
  }, true);
  window.addEventListener('resize', () => { if (!drop.hidden) setOpen(true); });
  hent();
})();
