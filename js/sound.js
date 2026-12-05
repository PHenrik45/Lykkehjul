// Små syntetiske lydeffekter via Web Audio (ingen lydfiler nødvendige)
window.Sound = {
  ctx: null,
  enabled: true,

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },

  tone(freq, dur, { type = 'sine', vol = 0.2, when = 0, slide = null } = {}) {
    if (!this.enabled) return;
    const c = this.ensure();
    if (!c) return;
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  },

  // Mekanisk «dik»: et lavt bump fra pinden + et kort, træagtigt klik fra viseren
  tick() {
    if (!this.enabled) return;
    const c = this.ensure();
    if (!c) return;
    const t = c.currentTime;
    const v = 0.9 + Math.random() * 0.2;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(260 * v, t);
    o.frequency.exponentialRampToValueAtTime(90, t + 0.05);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + 0.08);
    const s = c.createBufferSource();
    s.buffer = this.noise();
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 950 * v;
    f.Q.value = 4;
    const g2 = c.createGain();
    g2.gain.setValueAtTime(0.55, t);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.025);
    s.connect(f).connect(g2).connect(c.destination);
    s.start(t, Math.random() * 0.5);
    s.stop(t + 0.035);
  },
  // Klokke der ringer et par gange (ingen konsonanter tilbage): uharmoniske deltoner med lang udklingning
  bell(times = 4) {
    if (!this.enabled) return;
    const c = this.ensure();
    if (!c) return;
    const f0 = 830;
    const parts = [[1, 0.5, 2.2], [2.76, 0.28, 1.3], [5.4, 0.16, 0.8], [8.93, 0.08, 0.5], [0.5, 0.12, 2.6]];
    for (let i = 0; i < times; i++) {
      const t = c.currentTime + i * 0.34;
      parts.forEach(([m, v, d]) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f0 * m, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(v * 0.32, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(c.destination);
        o.start(t);
        o.stop(t + d + 0.05);
      });
      this.hit(i * 0.34, { dur: 0.03, vol: 0.12, freq: 3500 }); // anslag
    }
  },
  ding() { this.tone(1318, 0.6, { vol: 0.16 }); this.tone(2637, 0.3, { vol: 0.04 }); },
  flip() { this.tone(500, 0.09, { type: 'triangle', vol: 0.08, slide: 950 }); },
  buzz() {
    this.tone(130, 0.5, { type: 'sawtooth', vol: 0.1 });
    this.tone(138, 0.5, { type: 'sawtooth', vol: 0.08 });
  },
  bankrupt() {
    this.tone(420, 1.0, { type: 'sawtooth', vol: 0.11, slide: 55 });
    this.tone(210, 1.0, { type: 'square', vol: 0.05, slide: 40 });
  },
  coin() {
    this.tone(988, 0.08, { type: 'square', vol: 0.05 });
    this.tone(1319, 0.25, { type: 'square', vol: 0.05, when: 0.07 });
  },
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) =>
      this.tone(f, 0.3, { type: 'triangle', vol: 0.14, when: i * 0.11 }));
    this.tone(1047, 0.9, { type: 'triangle', vol: 0.12, when: 0.46 });
    this.tone(1319, 0.9, { type: 'triangle', vol: 0.08, when: 0.46 });
  },
  start() {
    [392, 523, 659].forEach((f, i) =>
      this.tone(f, 0.25, { type: 'triangle', vol: 0.1, when: i * 0.09 }));
  },

  // ---------- Intro-musik ----------
  // Sæt til fx 'audio/intro.mp3' for at bruge jeres egen lydfil (som I har rettighederne til).
  // Er den null, spilles spillets egen syntetiske jingle.
  INTRO_FILE: 'audio/intro.mp3',

  playIntro() {
    if (!this.enabled) return;
    if (this.INTRO_FILE) {
      let fellBack = false;
      const fallback = () => { if (!fellBack) { fellBack = true; this.intro(); } };
      const a = new Audio(this.INTRO_FILE);
      a.volume = 0.8;
      a.addEventListener('error', fallback);
      a.play().catch(fallback);
      this.introAudio = a;
      return;
    }
    this.intro();
  },

  // Lyd når en runde er vundet: hele WIN_FILE. Mangler den, bruges sekund 7–10 af
  // intromusikken, og ellers den indbyggede fanfare. Filerne afkodes én gang med Web Audio.
  WIN_FILE: 'audio/round-win.mp3',
  SOLVE_CLIP: [7, 10],
  _buffers: {},
  loadBuffer(url) {
    if (!url) return Promise.resolve(null);
    if (this._buffers[url]) return this._buffers[url];
    const c = this.ensure();
    if (!c) return Promise.resolve(null);
    this._buffers[url] = fetch(url)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((b) => new Promise((ok, fail) => c.decodeAudioData(b, ok, fail)))
      .catch(() => null);
    return this._buffers[url];
  },
  loadClip() {
    this.loadBuffer(this.INTRO_FILE);
    return this.loadBuffer(this.WIN_FILE);
  },
  playBuffer(buf, from = 0, len = buf.duration - from, vol = 0.9) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    const t = c.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.setValueAtTime(vol, t + Math.max(0, len - 0.3));
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    src.connect(g).connect(c.destination);
    src.start(t, from, len);
    this.clipSource = src;
    return src;
  },
  async solved() {
    if (!this.enabled) return;
    this.stopIntro();
    const win = await this.loadBuffer(this.WIN_FILE);
    if (!this.enabled) return;
    if (win) { this.lastSolveSound = 'win-file'; this.playBuffer(win, 0, win.duration, 1); return; }
    const intro = await this.loadBuffer(this.INTRO_FILE);
    if (!this.enabled) return;
    if (intro) {
      const [from, to] = this.SOLVE_CLIP;
      this.lastSolveSound = 'intro-clip';
      this.playBuffer(intro, from, to - from);
      return;
    }
    this.lastSolveSound = 'fanfare';
    this.fanfare();
  },

  // Stop intro-musikken – blidt udtonet hvis fade er sand

  stopIntro(fade = false) {
    const a = this.introAudio;
    if (!a) return;
    this.introAudio = null;
    if (!fade || a.paused) { a.pause(); return; }
    const start = a.volume, steps = 15;
    let i = 0;
    const id = setInterval(() => {
      i++;
      a.volume = Math.max(0, start * (1 - i / steps));
      if (i >= steps) { clearInterval(id); a.pause(); }
    }, 80);
  },

  noise() {
    if (this._noise) return this._noise;
    const c = this.ctx;
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (this._noise = b);
  },

  // Messinglignende tone: to let forstemte savtakker gennem et åbnende lavpasfilter
  brass(freq, when, dur, vol = 0.07) {
    const c = this.ctx, t = c.currentTime + when;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 2;
    f.frequency.setValueAtTime(500, t);
    f.frequency.exponentialRampToValueAtTime(3200, t + 0.06);
    f.frequency.exponentialRampToValueAtTime(1400, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.setValueAtTime(vol * 0.8, t + Math.max(0.04, dur - 0.08));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
    f.connect(g).connect(c.destination);
    [-6, 6].forEach((det) => {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      o.detune.value = det;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.2);
    });
  },

  kick(when) {
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + 0.25);
  },

  hit(when, { dur = 0.12, vol = 0.12, freq = 1800, type = 'bandpass' } = {}) {
    const c = this.ctx, t = c.currentTime + when;
    const s = c.createBufferSource();
    s.buffer = this.noise();
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(c.destination);
    s.start(t);
    s.stop(t + dur + 0.05);
  },

  // Original jingle (ca. 4 sek.) i C-dur
  intro() {
    if (!this.enabled) return;
    const c = this.ensure();
    if (!c) return;
    const b = 60 / 152; // ét slag
    const N = { G3: 196, C4: 262, E4: 330, G4: 392, A4: 440, B4: 494, C5: 523, D5: 587, E5: 659, F5: 698, G5: 784, A5: 880, C6: 1047 };
    // Melodi: [tone, start (slag), længde (slag)]
    const melody = [
      ['G4', 0, 0.5], ['C5', 0.5, 0.5], ['E5', 1, 0.5], ['G5', 1.5, 1],
      ['E5', 2.5, 0.5], ['G5', 3, 0.5], ['A5', 3.5, 1],
      ['G5', 4.5, 0.5], ['F5', 5, 0.5], ['D5', 5.5, 0.5], ['E5', 6, 0.5], ['C6', 6.5, 2.5],
    ];
    melody.forEach(([n, s, l]) => this.brass(N[n], s * b, l * b * 0.95, 0.075));
    // Akkorder under
    const chords = [[0, 2.5, ['C4', 'E4', 'G4']], [2.5, 2, ['C4', 'F5', 'A4']], [4.5, 2, ['B4', 'D5', 'G4']], [6.5, 2.5, ['C4', 'E4', 'G4', 'C5']]];
    chords.forEach(([s, l, notes]) => notes.forEach((n) => this.brass(N[n] * (n === 'F5' ? 0.5 : 1), s * b, l * b * 0.95, 0.03)));
    // Bas
    [[0, 'C4'], [1, 'G3'], [2.5, 'C4'], [3.5, 'C4'], [4.5, 'G3'], [5.5, 'G3'], [6.5, 'C4']].forEach(([s, n]) =>
      this.tone(N[n] / 2, b * 0.9, { type: 'triangle', vol: 0.22, when: s * b }));
    // Trommer
    for (let i = 0; i < 6.5; i += 1) this.kick(i * b);
    [1, 2, 3, 4, 5, 6].forEach((i) => this.hit(i * b - b * 0.0, { vol: 0.07 }));
    [5.75, 6, 6.25].forEach((i) => this.hit(i * b, { vol: 0.1, freq: 1200 }));
    this.kick(6.5 * b);
    this.hit(6.5 * b, { dur: 1.6, vol: 0.09, freq: 6000, type: 'highpass' }); // bækken
  },
};
