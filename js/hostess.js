// Værtinden – fotografier (grøn baggrund fjernet) sat sammen til en animeret figur.
// Samme styring som før: place, walkTo, face, setMode, reachTo.
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // Billedmål (px) fra img/hostess: bredde, højde, vandret ankerpunkt (kroppens midte) og fodlinje.
  // Alle billeder er skaleret, så hun er FIG px høj (isse til fødder).
  const FIG = 660;
  const FRAMES = {
    pose_01: { w: 182, h: 674, ax: 90.4, foot: 666 },
    pose_02: { w: 222, h: 673, ax: 132.8, foot: 666 },
    pose_03: { w: 400, h: 695, ax: 195.9, foot: 688 },
    pose_04: { w: 245, h: 695, ax: 77.7, foot: 688, hand: [225.0, 6] },
    pose_05: { w: 233, h: 692, ax: 108.0, foot: 685 },
    pose_08: { w: 203, h: 682, ax: 95.6, foot: 674 },
    walk_01: { w: 167, h: 670, ax: 79.1, foot: 664 },
    walk_02: { w: 225, h: 662, ax: 101.5, foot: 657 },
    walk_03: { w: 267, h: 655, ax: 115.4, foot: 650 },
    walk_04: { w: 282, h: 649, ax: 128.9, foot: 644 },
    walk_05: { w: 282, h: 644, ax: 148.1, foot: 638 },
    walk_06: { w: 256, h: 643, ax: 154.3, foot: 638 },
    walk_07: { w: 249, h: 644, ax: 162.7, foot: 639 },
    walk_08: { w: 248, h: 645, ax: 151.6, foot: 639 },
  };
  const WALK = ['walk_02', 'walk_03', 'walk_04', 'walk_05', 'walk_06', 'walk_07', 'walk_08'];
  const STEP_T = 0.1; // sek. pr. gangbillede
  // Drejning: vinkler (grader) med de billeder, der viser hende fra den vinkel
  const VIEWS = [
    { a: 0, f: 'front' }, { a: 45, f: 'pose_05' }, { a: 90, f: 'walk_01' },
    { a: 180, f: 'pose_04' }, { a: 270, f: 'walk_01', flip: true }, { a: 315, f: 'pose_05', flip: true },
  ];
  const DIR_A = { front: 0, right: 90, back: 180, left: 270 };
  const TURN_T = 0.09;

  const ver = (() => {
    const s = document.currentScript && document.currentScript.src;
    const m = s && s.match(/[?&]v=([^&]+)/);
    return m && !m[1].startsWith('__') ? m[1] : '';
  })();

  class Hostess {
    constructor(el) {
      this.el = el;
      this.canvas = document.createElement('canvas');
      this.el.appendChild(this.canvas);
      this.ctx = this.canvas.getContext('2d');
      this.img = {};
      for (const k in FRAMES) {
        const im = new Image();
        im.decoding = 'async';
        im.src = `img/hostess/${k}.webp${ver ? '?v=' + ver : ''}`;
        this.img[k] = im;
      }
      this.x = 0;
      this.time = 0;
      this.mode = 'idle';
      this.facing = 'front';
      this.view = 0;          // indeks i VIEWS
      this.turnT = 0;
      this.walk = null;
      this.rate = 1;
      this.walkT = 0;
      this.idleAlt = false;
      this.idleT = 6;
      this.reachT = 0;
      this.resize();
      if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(this.el);
      this.last = performance.now();
      const loop = (now) => { this.tick(now); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    }

    resize() {
      const r = this.el.getBoundingClientRect();
      this.cssW = r.width; this.cssH = r.height;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.round(r.width * this.dpr));
      this.canvas.height = Math.max(1, Math.round(r.height * this.dpr));
      this.canvas.style.width = '100%';
      this.canvas.style.height = '100%';
      this.figCss = r.height * 0.83;              // hendes højde i CSS-px
      this.sc = (this.figCss * this.dpr) / FIG;   // billed-px -> canvas-px
    }

    // ----- offentlig styring -----
    place(x) { this.x = x; if (this.walk) this.walk.done(false); this.el.style.transform = `translateX(${x}px)`; }
    walkSpeed() { return this.figCss * 0.95; } // px pr. sekund
    reachOffset() { const f = FRAMES.pose_04; return ((f.hand[0] - f.ax) / FIG) * this.figCss; }
    centerOffset() { return this.cssW / 2; }
    yawFor(dir) { return DIR_A[dir] ?? 0; }
    walkTo(x) {
      if (this.walk) this.walk.done(false);
      return new Promise((resolve) => {
        if (Math.abs(x - this.x) < 2) { resolve(true); return; }
        this.facing = x > this.x ? 'right' : 'left';
        this.rate = clamp(Math.abs(x - this.x) / (this.walkSpeed() * 1.1), 1, 1.6);
        this.mode = 'walk';
        this.walk = { x, done: (ok) => { this.walk = null; resolve(ok); } };
      });
    }
    face(dir) {
      this.facing = dir;
      return new Promise((resolve) => {
        const t0 = performance.now();
        const chk = () => {
          if (VIEWS[this.view].a === this.yawFor(dir) || performance.now() - t0 > 900) resolve();
          else requestAnimationFrame(chk);
        };
        chk();
      });
    }
    setMode(m) { this.mode = m; if (m === 'reach') this.reachT = 0; }
    reachTo() { this.mode = 'reach'; this.reachT = 0; }

    // ----- animation -----
    tick(now) {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.time += dt;
      this.reachT += dt;
      // drej trinvis mod den ønskede retning ad korteste vej
      const want = this.yawFor(this.facing);
      const cur = VIEWS[this.view].a;
      if (cur !== want) {
        this.turnT += dt;
        if (this.turnT >= TURN_T) {
          this.turnT = 0;
          const diff = ((want - cur + 540) % 360) - 180;
          const n = VIEWS.length;
          this.view = (this.view + (diff > 0 || diff === -180 ? 1 : n - 1)) % n;
        }
      } else this.turnT = 0;
      const turned = VIEWS[this.view].a === want;
      // gå (først når hun har vendt sig)
      if (this.walk && turned) {
        this.walkT += dt * this.rate;
        const dir = Math.sign(this.walk.x - this.x);
        const step = this.walkSpeed() * this.rate * dt;
        if (Math.abs(this.walk.x - this.x) <= step + 0.5) { this.x = this.walk.x; this.mode = 'idle'; this.walk.done(true); }
        else this.x += dir * step;
        this.el.style.transform = `translateX(${this.x}px)`;
      }
      // skift lidt mellem to hvilestillinger forfra, så hun virker levende
      if (this.mode === 'idle' && this.facing === 'front' && turned) {
        this.idleT -= dt;
        if (this.idleT < 0) { this.idleAlt = !this.idleAlt; this.idleT = this.idleAlt ? 3 + Math.random() * 2 : 6 + Math.random() * 4; }
      } else { this.idleAlt = false; this.idleT = 6; }
      this.draw(turned);
    }

    frameNow(turned) {
      const v = VIEWS[this.view];
      if (this.walk && turned) {
        const i = Math.floor(this.walkT / STEP_T) % WALK.length;
        return { f: WALK[i], flip: this.facing === 'left' };
      }
      if (v.f === 'front') {
        if (!turned) return { f: 'pose_01' };
        if (this.mode === 'wave') return { f: 'pose_02' };
        if (this.mode === 'cheer') return { f: 'pose_03' };
        return { f: this.idleAlt ? 'pose_08' : 'pose_01' };
      }
      return { f: v.f, flip: !!v.flip };
    }

    draw(turned) {
      const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const { f, flip } = this.frameNow(turned);
      this.shown = f;
      const im = this.img[f], m = FRAMES[f];
      const cx = W / 2, ground = H - 2 * this.dpr, sc = this.sc;
      // skygge på gulvet
      ctx.save();
      ctx.translate(cx, ground);
      ctx.scale(1, 0.16);
      const r = FIG * 0.17 * sc;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.restore();
      if (!im || !im.complete || !im.naturalWidth) return;
      let lift = 0, sy = 1;
      if (this.mode === 'cheer' && f === 'pose_03') lift = Math.abs(Math.sin(this.time * 6)) * FIG * 0.035;
      else if (!this.walk) sy = 1 + 0.004 * Math.sin(this.time * 1.5); // vejrtrækning
      if (this.mode === 'reach' && f === 'pose_04') lift = Math.min(1, this.reachT / 0.15) * FIG * 0.012; // strækker sig
      ctx.save();
      ctx.translate(cx, ground - lift * sc);
      if (flip) ctx.scale(-1, 1);
      ctx.scale(sc, sc * sy);
      ctx.drawImage(im, -m.ax, -m.foot, m.w, m.h);
      ctx.restore();
      // gnist ved fingeren, når hun vender et bogstav
      if (this.mode === 'reach' && f === 'pose_04') {
        const hx = cx + (m.hand[0] - m.ax) * sc * (flip ? -1 : 1);
        const hy = ground - lift * sc + (m.hand[1] - m.foot) * sc;
        const a = clamp(this.reachT / 0.12, 0, 1) * (0.7 + 0.3 * Math.sin(this.time * 30));
        const rr = 9 * this.dpr;
        const sg = ctx.createRadialGradient(hx, hy, 0, hx, hy, rr);
        sg.addColorStop(0, `rgba(255,255,230,${a})`); sg.addColorStop(1, 'rgba(255,240,150,0)');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(hx, hy, rr, 0, TAU); ctx.fill();
      }
    }
  }

  window.Hostess = Hostess;
})();
