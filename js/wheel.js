// Det grafiske hjul, tegnet på canvas.
(function () {
  const TAU = Math.PI * 2;
  const PALETTE = [
    { bg: '#e8364f', fg: '#fff' },
    { bg: '#ff8c2b', fg: '#fff' },
    { bg: '#ffd23f', fg: '#3a2a00' },
    { bg: '#2fbf71', fg: '#fff' },
    { bg: '#1fa4e0', fg: '#fff' },
    { bg: '#6a4cff', fg: '#fff' },
    { bg: '#ff5fb4', fg: '#fff' },
    { bg: '#12b5a5', fg: '#fff' },
  ];

  class Wheel {
    constructor(canvas, segments) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.segs = segments;
      this.seg = TAU / segments.length;
      this.rot = Math.random() * TAU;
      this.spinning = false;
      this.bulbPhase = 0;
      this.onTick = null;
      this.resize();
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(canvas);
      window.addEventListener('resize', () => this.resize());
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => { this.face = null; this.resize(true); });
      }
      setInterval(() => {
        if (!this.spinning) { this.bulbPhase++; this.draw(); }
      }, 500);
    }

    resize(force) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const size = Math.round(this.c.clientWidth * dpr);
      if (!size) return;
      if (!force && this.c.width === size && this.face) return;
      this.c.width = this.c.height = size;
      this.size = size;
      this.R = (size / 2) * 0.86;
      this.buildFace();
      this.draw();
    }

    styleFor(s, i) {
      if (s.type === 'bankrupt') return { bg: '#0b0b10', fg: '#fff' };
      if (s.type === 'lose') return { bg: '#f6f6f6', fg: '#1a1a1a' };
      if (s.value >= 1000) return { bg: 'gold', fg: '#4a2c00' };
      return PALETTE[i % PALETTE.length];
    }

    buildFace() {
      const R = this.R;
      const f = document.createElement('canvas');
      f.width = f.height = Math.ceil(R * 2);
      const x = f.getContext('2d');
      x.translate(R, R);
      const n = this.segs.length, a = this.seg;

      this.segs.forEach((s, i) => {
        const a0 = -Math.PI / 2 + i * a, a1 = a0 + a;
        const st = this.styleFor(s, i);
        x.beginPath();
        x.moveTo(0, 0);
        x.arc(0, 0, R, a0, a1);
        x.closePath();
        if (st.bg === 'gold') {
          const g = x.createLinearGradient(Math.cos(a0) * R, Math.sin(a0) * R, Math.cos(a1) * R, Math.sin(a1) * R);
          g.addColorStop(0, '#fff6c2');
          g.addColorStop(0.35, '#ffd54a');
          g.addColorStop(0.65, '#e2a400');
          g.addColorStop(1, '#fff1a6');
          x.fillStyle = g;
        } else {
          x.fillStyle = st.bg;
        }
        x.fill();
        x.strokeStyle = 'rgba(255,255,255,0.75)';
        x.lineWidth = Math.max(1, R * 0.008);
        x.stroke();

        // Tekst: bogstaver stablet langs radius, læses fra kanten og ind
        const label = s.label;
        const chars = [...label];
        const isWord = s.type !== 'value';
        const fs = isWord ? R * 0.072 : (chars.length >= 4 ? R * 0.098 : R * 0.112);
        const step = fs * (isWord ? 0.95 : 0.9);
        x.save();
        x.rotate(a0 + a / 2);
        x.font = `700 ${fs}px Fredoka, "Arial Rounded MT Bold", Arial, sans-serif`;
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        let d = R * 0.86;
        for (const ch of chars) {
          if (ch === ' ') { d -= step * 0.55; continue; }
          x.save();
          x.translate(d, 0);
          x.rotate(Math.PI / 2);
          if (st.fg === '#fff') {
            x.lineWidth = fs * 0.14;
            x.strokeStyle = 'rgba(0,0,0,0.35)';
            x.strokeText(ch, 0, 0);
          }
          x.fillStyle = st.fg;
          x.fillText(ch, 0, 0);
          x.restore();
          d -= step;
        }
        x.restore();
      });

      // Dybde/skygge
      const g = x.createRadialGradient(0, 0, 0, 0, 0, R);
      g.addColorStop(0, 'rgba(255,255,255,0.22)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.0)');
      g.addColorStop(0.92, 'rgba(0,0,0,0.12)');
      g.addColorStop(1, 'rgba(0,0,0,0.35)');
      x.beginPath();
      x.arc(0, 0, R, 0, TAU);
      x.fillStyle = g;
      x.fill();

      // Pinde mellem felterne
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI / 2 + i * a;
        const px = Math.cos(ang) * R * 0.955, py = Math.sin(ang) * R * 0.955;
        const pg = x.createRadialGradient(px - R * 0.006, py - R * 0.006, 0, px, py, R * 0.02);
        pg.addColorStop(0, '#fffbe0');
        pg.addColorStop(0.5, '#f5c542');
        pg.addColorStop(1, '#8a5a00');
        x.beginPath();
        x.arc(px, py, R * 0.018, 0, TAU);
        x.fillStyle = pg;
        x.fill();
      }
      this.face = f;
    }

    indexAt(rot) {
      const a = ((-rot % TAU) + TAU) % TAU;
      return Math.floor(a / this.seg) % this.segs.length;
    }

    draw() {
      if (!this.face) return;
      const x = this.ctx, S = this.size, R = this.R;
      const Rf = S / 2 - 1;
      x.clearRect(0, 0, S, S);
      x.save();
      x.translate(S / 2, S / 2);

      // Ydre ramme
      const fg = x.createLinearGradient(-Rf, -Rf, Rf, Rf);
      fg.addColorStop(0, '#fff3b0');
      fg.addColorStop(0.3, '#e0a526');
      fg.addColorStop(0.55, '#fff0a0');
      fg.addColorStop(0.8, '#b97a10');
      fg.addColorStop(1, '#ffe27a');
      x.beginPath();
      x.arc(0, 0, Rf, 0, TAU);
      x.fillStyle = fg;
      x.fill();
      x.beginPath();
      x.arc(0, 0, Rf * 0.965, 0, TAU);
      x.fillStyle = '#1a0f3d';
      x.fill();

      // Pærer
      const nb = 40;
      const br = (R + Rf * 0.965) / 2;
      for (let i = 0; i < nb; i++) {
        const ang = (i / nb) * TAU;
        const on = (i + this.bulbPhase) % 3 === 0;
        const bx = Math.cos(ang) * br, by = Math.sin(ang) * br;
        const rr = (Rf * 0.965 - R) * 0.26;
        if (on) {
          const gl = x.createRadialGradient(bx, by, 0, bx, by, rr * 3);
          gl.addColorStop(0, 'rgba(255,240,160,0.9)');
          gl.addColorStop(1, 'rgba(255,200,60,0)');
          x.fillStyle = gl;
          x.beginPath();
          x.arc(bx, by, rr * 3, 0, TAU);
          x.fill();
        }
        x.beginPath();
        x.arc(bx, by, rr, 0, TAU);
        x.fillStyle = on ? '#fffbe6' : '#7a5a1a';
        x.fill();
      }

      // Selve hjulet
      x.save();
      x.shadowColor = 'rgba(0,0,0,0.6)';
      x.shadowBlur = R * 0.06;
      x.rotate(this.rot);
      x.drawImage(this.face, -R, -R, R * 2, R * 2);
      x.restore();

      // Nav i midten
      const hr = R * 0.17;
      const hg = x.createRadialGradient(-hr * 0.3, -hr * 0.3, hr * 0.1, 0, 0, hr);
      hg.addColorStop(0, '#fffbe0');
      hg.addColorStop(0.5, '#f5c542');
      hg.addColorStop(1, '#8a5a00');
      x.beginPath();
      x.arc(0, 0, hr, 0, TAU);
      x.fillStyle = hg;
      x.fill();
      x.beginPath();
      x.arc(0, 0, hr * 0.78, 0, TAU);
      const ig = x.createRadialGradient(0, -hr * 0.3, 0, 0, 0, hr * 0.8);
      ig.addColorStop(0, '#4b2fd0');
      ig.addColorStop(1, '#1a0f3d');
      x.fillStyle = ig;
      x.fill();
      // stjerne
      x.save();
      x.rotate(this.rot);
      x.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 === 0 ? hr * 0.55 : hr * 0.23;
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        x.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      x.closePath();
      x.fillStyle = '#ffd54a';
      x.fill();
      x.restore();

      x.restore();
    }

    // Hvor langt hjulet skal dreje. Lander det på FALLIT/MIST TUR, drejes der om med sandsynligheden avoid.
    pickExtra(start, avoid = 0) {
      const one = () => (2.8 + Math.random() * 1.7) * TAU + Math.random() * TAU;
      let extra = one();
      if (this.segs[this.indexAt(start + extra)].type !== 'value' && Math.random() < avoid) {
        for (let i = 0; i < (avoid >= 1 ? 500 : 20); i++) {
          extra = one();
          if (this.segs[this.indexAt(start + extra)].type === 'value') break;
        }
      }
      return extra;
    }

    // avoid: sandsynlighed (0–1) for at et udfald på FALLIT/MIST TUR bliver drejet om (1 = aldrig)
    spin({ avoid = 0 } = {}) {
      if (this.spinning) return Promise.resolve(null);
      this.spinning = true;
      return new Promise((resolve) => {
        const start = this.rot;
        const extra = this.pickExtra(start, avoid);
        const dur = 6000 + Math.random() * 1600;
        const t0 = performance.now();
        let last = this.indexAt(start);
        const step = (now) => {
          const t = Math.min(1, (now - t0) / dur);
          const e = 1 - Math.pow(1 - t, 3.4);
          this.rot = start + extra * e;
          const idx = this.indexAt(this.rot);
          if (idx !== last) {
            last = idx;
            if (this.onTick) this.onTick();
          }
          this.bulbPhase = Math.floor(now / 90);
          this.draw();
          if (t < 1) requestAnimationFrame(step);
          else {
            this.rot = this.rot % TAU;
            this.spinning = false;
            resolve(this.segs[idx]);
          }
        };
        requestAnimationFrame(step);
      });
    }
  }

  window.Wheel = Wheel;
})();
