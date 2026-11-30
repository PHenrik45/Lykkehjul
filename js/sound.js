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

  tick() { this.tone(2200, 0.025, { type: 'square', vol: 0.04 }); },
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
};
