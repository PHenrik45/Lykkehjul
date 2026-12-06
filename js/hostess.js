// Værtinden – fotoserier (grøn baggrund fjernet) afspillet som animation på canvas.
// Hvert ark i img/hostess er en række lige store felter, hvor kroppens midte står
// midt i feltet og fødderne på samme linje. Mellem billederne tones blødt over.
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const FIG = 440; // figurhøjde (isse-fod) i arkenes pixels
  // To figurer med hver sit sæt ark i img/hostess/<navn>/
  const CHARS = {
    kvinde: {
      idle: [0, 1, 2, 1, 0, 3, 4, 5, 4, 3],
      sheets: {
        walk: { n: 12, w: 278, h: 458, foot: 452 },
        f2r: { n: 6, w: 128, h: 457, foot: 451 },
        r2b: { n: 6, w: 143, h: 458, foot: 452 },
        reachC: { n: 8, w: 281, h: 458, foot: 452, hand: [[14.6, 428.4], [59.4, 360.3], [129.9, 334.8], [117.5, 364.8], [104.0, 354.9], [119.0, 293.0], [14.3, 429.4], [14.7, 428.8]] },
        reachH: { n: 8, w: 266, h: 466, foot: 460, hand: [[14.7, 427.4], [123.7, 322.2], [122.7, 383.8], [108.4, 437.0], [95.2, 445.0], [104.2, 393.4], [16.2, 429.6], [14.6, 428.2]] },
        reachO: { n: 8, w: 295, h: 470, foot: 464, hand: [[14.0, 429.6], [137.8, 379.1], [126.7, 434.0], [92.7, 454.9], [80.0, 453.0], [108.9, 426.5], [37.4, 392.6], [13.7, 430.0]] },
        wave: { n: 8, w: 271, h: 458, foot: 452 },
        cheer: { n: 8, w: 253, h: 478, foot: 472 },
        idle: { n: 6, w: 139, h: 457, foot: 451 },
      },
    },
    mand: {
      idle: [0, 1, 2, 1, 0, 3, 4, 5, 4, 3],
      sheets: {
        walk: { n: 12, w: 293, h: 459, foot: 453 },
        f2r: { n: 6, w: 148, h: 457, foot: 451 },
        r2b: { n: 6, w: 151, h: 458, foot: 452 },
        reachC: { n: 8, w: 240, h: 459, foot: 453, hand: [[15.4, 427.9], [17.4, 431.1], [106.3, 342.2], [106.8, 379.0], [105.6, 382.0], [105.1, 313.8], [15.1, 430.1], [14.1, 431.4]] },
        reachH: { n: 8, w: 234, h: 462, foot: 456, hand: [[15.8, 429.4], [16.7, 434.6], [105.8, 359.0], [96.3, 417.5], [88.3, 419.9], [92.8, 357.8], [15.5, 437.5], [15.0, 434.6]] },
        reachO: { n: 8, w: 261, h: 474, foot: 468, hand: [[16.0, 428.3], [116.5, 348.8], [108.2, 425.8], [98.3, 454.3], [87.7, 457.8], [100.5, 423.8], [120.0, 293.0], [14.7, 432.9]] },
        wave: { n: 8, w: 254, h: 460, foot: 454 },
        cheer: { n: 8, w: 250, h: 457, foot: 451 },
        idle: { n: 6, w: 164, h: 460, foot: 454 },
      },
    },
  };
  const REACH = ['reachC', 'reachH', 'reachO'];
  const CONTACT = [3, 4]; // felterne hvor hånden rører tavlen

  // Drejering: forfra -> højre profil -> ryg -> venstre profil (spejlet) -> forfra
  function buildRing(S) {
    const R = [];
    for (let i = 0; i < S.f2r.n; i++) R.push(['f2r', i, false]);
    for (let i = 1; i < S.r2b.n; i++) R.push(['r2b', i, false]);
    const back = R.length - 1, right = S.f2r.n - 1;
    for (let k = back - 1; k >= 1; k--) R.push([R[k][0], R[k][1], true]);
    return { ring: R, dir: { front: 0, right, back, left: R.length - right } };
  }
  const TURN_T = 0.065;
  const WALK_T = 0.085;
  const WALK_LOOP = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

  const ver = (() => {
    const s = document.currentScript && document.currentScript.src;
    const m = s && s.match(/[?&]v=([^&]+)/);
    return m && !m[1].startsWith('__') ? m[1] : '';
  })();

  class Hostess {
    constructor(el, who = 'kvinde') {
      this.el = el;
      this.canvas = document.createElement('canvas');
      this.el.appendChild(this.canvas);
      this.ctx = this.canvas.getContext('2d');
      this.imgs = {};
      this.setCharacter(who);
      this.x = 0;
      this.time = 0;
      this.mode = 'idle';
      this.facing = 'front';
      this.ring = 0;
      this.turnT = 0;
      this.walk = null;
      this.rate = 1;
      this.walkT = 0;
      this.action = null;   // engangsforløb: { sheet, seq, dt, t, then }
      this.pending = null;  // handling der venter på, at hun har vendt sig
      this.cheerT = 0;
      this.reachSheet = 'reachH';
      this.cur = null;      // [ark, felt, spejlet] der vises nu
      this.prev = null;
      this.fade = 1;
      this.fadeDur = 0.05;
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
      this.figCss = r.height * 0.83;
      this.sc = (this.figCss * this.dpr) / FIG;
    }

    // ----- offentlig styring -----
    // Skift figur (kan ske midt i spillet); arkene hentes første gang de bruges
    setCharacter(who) {
      if (!CHARS[who]) who = 'kvinde';
      this.who = who;
      const C = CHARS[who];
      this.S = C.sheets;
      this.idleSeq = C.idle;
      const R = buildRing(this.S);
      this.RING = R.ring; this.DIR = R.dir;
      if (!this.imgs[who]) {
        this.imgs[who] = {};
        for (const k in this.S) {
          const im = new Image();
          im.decoding = 'async';
          im.src = `img/hostess/${who}/${k}.webp${ver ? '?v=' + ver : ''}`;
          this.imgs[who][k] = im;
        }
      }
      this.img = this.imgs[who];
      this.ring = this.DIR[this.facing] ?? 0;
      this.action = null;
      this.cur = null; this.prev = null;
    }
    place(x) { this.x = x; if (this.walk) this.walk.done(false); this.el.style.transform = `translateX(${x}px)`; }
    walkSpeed() { return this.figCss * 0.8; }
    centerOffset() { return this.cssW / 2; }
    yawFor(dir) { return this.DIR[dir] ?? 0; }
    // Vælg den rækkehøjde (bryst/hoved/over hovedet), der passer bedst til feltet,
    // og returnér hvor langt til højre for kroppens midte hånden rammer (CSS-px).
    pickReach(clientY) {
      if (clientY != null) {
        const r = this.canvas.getBoundingClientRect();
        const ground = r.bottom - 2;
        const want = ((ground - clientY) / this.figCss) * FIG;
        let best = REACH[0], bd = Infinity;
        for (const k of REACH) {
          const hy = (this.S[k].hand[CONTACT[0]][1] + this.S[k].hand[CONTACT[1]][1]) / 2;
          if (Math.abs(hy - want) < bd) { bd = Math.abs(hy - want); best = k; }
        }
        this.reachSheet = best;
      }
      return this.reachSheet;
    }
    reachOffset(rect) {
      const k = this.pickReach(rect ? rect.top + rect.height * 0.5 : null);
      const hx = (this.S[k].hand[CONTACT[0]][0] + this.S[k].hand[CONTACT[1]][0]) / 2;
      return (hx / FIG) * this.figCss;
    }
    walkTo(x) {
      if (this.walk) this.walk.done(false);
      this.action = null; this.pending = null;
      return new Promise((resolve) => {
        if (Math.abs(x - this.x) < 2) { resolve(true); return; }
        this.facing = x > this.x ? 'right' : 'left';
        this.rate = clamp(Math.abs(x - this.x) / (this.walkSpeed() * 1.1), 1, 1.5);
        this.mode = 'walk';
        this.walk = { x, done: (ok) => { this.walk = null; resolve(ok); } };
      });
    }
    face(dir, instant = false) {
      this.facing = dir;
      if (instant) { this.ring = this.yawFor(dir); this.action = null; }
      return new Promise((resolve) => {
        const t0 = performance.now();
        const chk = () => {
          if (this.ring === this.yawFor(dir) || performance.now() - t0 > 1500) resolve();
          else requestAnimationFrame(chk);
        };
        chk();
      });
    }
    setMode(m) {
      const was = this.mode;
      this.mode = m;
      if (m === 'wave') this.pending = 'wave';
      else if (m === 'cheer') { this.pending = null; this.cheerT = 0; }
      else if (m === 'idle' && was === 'cheer') this.play('cheer', [5, 6, 7], 0.1);
      else if (m === 'idle' && this.pending === 'wave') this.pending = null;
    }
    reachTo(clientX, clientY) {
      this.pickReach(clientY);
      this.mode = 'reach';
      this.pending = 'reach';
    }

    play(sheet, seq, dt, flip = false) { this.action = { sheet, seq, dt, t: 0, flip }; }

    show(f, dur) {
      const c = this.cur;
      if (c && c[0] === f[0] && c[1] === f[1] && c[2] === f[2]) return;
      this.prev = c; this.cur = f; this.fade = 0;
      this.fadeDur = clamp(dur * 0.55, 0.03, 0.18);
    }

    // ----- animation -----
    tick(now) {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.time += dt;
      this.fade = Math.min(1, this.fade + dt / this.fadeDur);
      const want = this.yawFor(this.facing);
      const n = this.RING.length;

      if (this.action) {
        // engangsforløb (vink, vending af bogstav, afslutning på jubel)
        const A = this.action;
        A.t += dt;
        const i = Math.floor(A.t / A.dt);
        if (i >= A.seq.length) {
          this.action = null;
          if (['wave', 'reach'].includes(this.mode)) this.mode = 'idle';
        } else this.show([A.sheet, A.seq[i], A.flip], A.dt);
      }
      if (!this.action) {
        if (this.ring !== want) {
          // drej ét trin ad gangen ad korteste vej rundt
          this.turnT += dt;
          if (this.turnT >= TURN_T) {
            this.turnT = 0;
            const d = (want - this.ring + n) % n;
            this.ring = (this.ring + (d <= n / 2 ? 1 : n - 1)) % n;
          }
          this.show(this.RING[this.ring], TURN_T);
        } else if (this.walk) {
          this.walkT += dt * this.rate;
          const k = WALK_LOOP[Math.floor(this.walkT / WALK_T) % WALK_LOOP.length];
          this.show(['walk', k, this.facing === 'left'], WALK_T / this.rate);
          const dir = Math.sign(this.walk.x - this.x);
          const step = this.walkSpeed() * this.rate * dt;
          if (Math.abs(this.walk.x - this.x) <= step + 0.5) {
            this.x = this.walk.x;
            this.mode = 'idle';
            this.walk.done(true);
          } else this.x += dir * step;
          this.el.style.transform = `translateX(${this.x}px)`;
        } else if (this.pending === 'wave' && this.facing === 'front') {
          this.pending = null;
          this.play('wave', [0, 1, 2, 3, 4, 5, 4, 3, 4, 5, 6, 7], 0.09);
          this.show(['wave', 0, false], 0.09);
        } else if (this.pending === 'reach' && this.facing === 'back') {
          this.pending = null;
          this.play(this.reachSheet, [0, 1, 2, 3, 4, 4, 5, 6, 7], 0.075);
          this.show([this.reachSheet, 0, false], 0.075);
        } else if (this.mode === 'cheer' && this.facing === 'front') {
          this.cheerT += dt;
          const intro = [0, 1, 2, 3], loop = [4, 5, 4, 3];
          const i = Math.floor(this.cheerT / 0.11);
          this.show(['cheer', i < intro.length ? intro[i] : loop[(i - intro.length) % loop.length], false], 0.11);
        } else if (this.facing === 'front') {
          // rolig vejrtrækning: frem og tilbage gennem hvilebillederne
          const seq = this.idleSeq;
          this.show(['idle', seq[Math.floor(this.time / 0.42) % seq.length], false], 0.42);
        } else {
          this.show(this.RING[this.ring], TURN_T);
        }
      }
      this.draw();
    }

    drawFrame(f, alpha) {
      const [k, i, flip] = f;
      const S = this.S[k], im = this.img[k];
      if (!im || !im.complete || !im.naturalWidth) return false;
      const ctx = this.ctx, sc = this.sc;
      let lift = 0;
      if (k === 'cheer' && (i === 3 || i === 4 || i === 5)) lift = FIG * 0.03 * (i === 4 ? 1 : 0.55);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(this.canvas.width / 2, this.canvas.height - 2 * this.dpr - lift * sc);
      if (flip) ctx.scale(-1, 1);
      ctx.scale(sc, sc);
      ctx.drawImage(im, i * S.w, 0, S.w, S.h, -S.w / 2, -S.foot, S.w, S.h);
      ctx.restore();
      return true;
    }

    draw() {
      const ctx = this.ctx, W = this.canvas.width, H = this.canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const ground = H - 2 * this.dpr;
      ctx.save();
      ctx.translate(W / 2, ground);
      ctx.scale(1, 0.16);
      const r = FIG * 0.17 * this.sc;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.restore();
      if (!this.cur) return;
      this.shown = this.cur.join(':');
      // blød overgang: det nye billede tones ind oven på det forrige
      if (this.prev && this.fade < 1) {
        this.drawFrame(this.prev, 1);
        this.drawFrame(this.cur, this.fade);
      } else this.drawFrame(this.cur, 1);
      // gnist ved fingerspidsen, når hånden rører tavlen
      const [k, i] = this.cur;
      if (REACH.includes(k) && CONTACT.includes(i)) {
        const [hx, hy] = this.S[k].hand[i];
        const x = W / 2 + hx * this.sc, y = ground - hy * this.sc;
        const a = 0.75 + 0.25 * Math.sin(this.time * 30);
        const rr = 10 * this.dpr;
        const sg = ctx.createRadialGradient(x, y, 0, x, y, rr);
        sg.addColorStop(0, `rgba(255,255,230,${a})`); sg.addColorStop(1, 'rgba(255,240,150,0)');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
      }
    }
  }

  window.Hostess = Hostess;
})();
