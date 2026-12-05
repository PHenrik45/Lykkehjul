// Værtinden – en original figur tegnet som 2,5D-model på canvas.
// Et simpelt 3D-skelet (cm) drejes om lodret akse og tegnes med bløde skygger,
// så hun kan gå, vende sig glidende og vise ansigtet fra alle vinkler.
(function () {
  'use strict';
  const TAU = Math.PI * 2, DEG = Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
  const wrap01 = (x) => x - Math.floor(x);
  const bump = (x, c, w) => { const d = wrap01(x - c + 0.5) - 0.5; return Math.exp(-(d * d) / (2 * w * w)); };

  const SKIN = { light: '#fde2cd', base: '#f1c3a1', shade: '#cf9270', deep: '#a9664a', line: 'rgba(120,60,35,.35)' };
  const HAIR = { light: '#b8733c', base: '#6e3618', dark: '#2c1105' };
  const DRESS = { light: '#ff6a8c', base: '#cc1a44', dark: '#6b0721', deep: '#3e0313' };
  const GOLD = { light: '#fff4b8', base: '#e3a92a', dark: '#7a4c00' };

  // Kropsmål i cm (inkl. høje hæle: jorden er y=0)
  const B = { ankleY: 13, shin: 42, thigh: 44, hipX: 8.6, shX: 16.4, shY: 142.6, upper: 28, fore: 24, hand: 8.5, headY: 161, height: 176 };
  const TORSO = [ // [y, halv bredde, halv dybde, z-centrum]
    [147.5, 6.5, 5, -0.5], [146, 12.5, 6, -0.6], [143.8, 17.0, 6.6, -0.8], [139, 16.0, 8.6, 0],
    [131, 14.7, 10.4, 1.4], [127, 14.5, 11.4, 2.1], [122, 12.5, 9.3, 1.1], [112, 10.6, 7.9, 0],
    [103, 14.6, 9.8, -0.6], [97, 16.1, 10.6, -0.8], [88, 17.4, 11.6, -0.3], [79, 18.8, 12.9, 0],
  ];
  const DRESS_TOP = 131;
  const HEAD_RINGS = [ // [y rel, rx, rz, zc]
    [13, 2.2, 2.6, -1.2], [11, 6.4, 7.6, -1.2], [8, 8.4, 9.8, -1.0], [4, 9.1, 10.5, -0.6], [0, 9.2, 10.4, -0.2],
    [-3.5, 8.6, 9.7, 0.3], [-7, 7.2, 8.5, 0.7], [-9.8, 5.4, 7.1, 1.3], [-11.8, 3.0, 4.2, 3.4],
  ];

  // ---------- 2D-hjælpere ----------
  function hull(pts) {
    const p = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
    if (p.length < 3) return p;
    const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    up.pop(); lo.pop();
    return lo.concat(up);
  }
  function smoothClosed(ctx, pts) {
    const n = pts.length;
    ctx.beginPath();
    if (n < 3) return;
    const m = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const s = m(pts[n - 1], pts[0]);
    ctx.moveTo(s.x, s.y);
    for (let i = 0; i < n; i++) { const e = m(pts[i], pts[(i + 1) % n]); ctx.quadraticCurveTo(pts[i].x, pts[i].y, e.x, e.y); }
    ctx.closePath();
  }
  function polyPath(ctx, pts) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
  }
  function openCurve(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const e = { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 };
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, e.x, e.y);
    }
    const l = pts[pts.length - 1];
    ctx.lineTo(l.x, l.y);
  }
  // Catmull-Rom gennem led – giver blød midterlinje til arme og ben
  function spline(pts, per = 8) {
    const out = [];
    const n = pts.length;
    for (let i = 0; i < n - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
      for (let k = 0; k < per; k++) {
        const t = k / per, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y), t: (i + t) / (n - 1) });
      }
    }
    out.push({ x: pts[n - 1].x, y: pts[n - 1].y, t: 1 });
    return out;
  }
  function limbShape(c, rf) {
    const n = c.length, L = [], R = [];
    for (let i = 0; i < n; i++) {
      const a = c[Math.max(0, i - 1)], b = c[Math.min(n - 1, i + 1)];
      let tx = b.x - a.x, ty = b.y - a.y;
      const l = Math.hypot(tx, ty) || 1;
      tx /= l; ty /= l;
      const p = c[i];
      p.tx = tx; p.ty = ty; p.nx = -ty; p.ny = tx; p.r = rf(p.t);
      L.push({ x: p.x + p.nx * p.r, y: p.y + p.ny * p.r });
      R.push({ x: p.x - p.nx * p.r, y: p.y - p.ny * p.r });
    }
    const e = c[n - 1], s = c[0], capE = [], capS = [];
    for (let k = 1; k < 8; k++) {
      const th = (k / 8) * Math.PI, co = Math.cos(th), si = Math.sin(th);
      capE.push({ x: e.x + (e.nx * co + e.tx * si) * e.r, y: e.y + (e.ny * co + e.ty * si) * e.r });
      capS.push({ x: s.x + (-s.nx * co - s.tx * si) * s.r, y: s.y + (-s.ny * co - s.ty * si) * s.r });
    }
    return L.concat(capE, R.reverse(), capS);
  }

  // ---------- Selve værtinden ----------
  class Hostess {
    constructor(el) {
      this.el = el;
      this.canvas = document.createElement('canvas');
      this.el.appendChild(this.canvas);
      this.ctx = this.canvas.getContext('2d');
      this.x = 0;
      this.time = 0;
      this.phase = 0;
      this.mode = 'idle';
      this.facing = 'front';
      this.yaw = 0;
      this.targetYaw = 0;
      this.gait = 0;
      this.walk = null;
      this.rate = 1;
      this.blinkT = 2 + Math.random() * 3;
      this.blink = 0;
      this.reachT = null;
      this.P = this.poseTargets('idle', 0);
      this.seq = Array.from({ length: 240 }, () => ({ u: Math.random() * 1.9 - 0.95, v: Math.random(), s: Math.random() * 10 }));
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
      // figuren fylder 83 % af elementets højde; resten er luft til arme over hovedet
      this.cmCss = (r.height * 0.83) / B.height;
      this.s = this.cmCss * this.dpr;
      this.groundY = this.canvas.height - 3 * this.dpr;
      this.cx = this.canvas.width / 2;
    }

    // ----- offentlig styring -----
    place(x) { this.x = x; this.walk = null; this.el.style.transform = `translateX(${x}px)`; }
    walkSpeed() { return (125 / 0.72) * this.cmCss * 0.9; } // px pr. sekund
    reachOffset() { return (B.shX + 20) * this.cmCss; }
    centerOffset() { return this.cssW / 2; }
    walkTo(x) {
      if (this.walk) this.walk.done(false);
      return new Promise((resolve) => {
        if (Math.abs(x - this.x) < 2) { resolve(true); return; }
        this.reachT = null;
        this.facing = x > this.x ? 'right' : 'left';
        // lange stræk: hurtigere skridt, så spillet ikke trækker ud
        this.rate = clamp(Math.abs(x - this.x) / (this.walkSpeed() * 1.1), 1, 1.7);
        this.mode = 'walk';
        this.walk = { x, done: (ok) => { this.walk = null; resolve(ok); } };
      });
    }
    face(dir) {
      this.facing = dir;
      return new Promise((resolve) => {
        const t0 = performance.now();
        const chk = () => {
          if (Math.abs(angDiff(this.yaw, this.yawFor(dir))) < 8 || performance.now() - t0 > 700) resolve();
          else requestAnimationFrame(chk);
        };
        chk();
      });
    }
    setMode(m) { this.mode = m; if (m !== 'reach') this.reachT = null; }
    reachTo(clientX, clientY) {
      const r = this.canvas.getBoundingClientRect();
      this.reachT = { x: (clientX - r.left) * this.dpr, y: (clientY - r.top) * this.dpr };
      this.mode = 'reach';
    }
    yawFor(dir) { return { front: 0, back: 180, right: 64, left: -64 }[dir] ?? 0; }

    // ----- stillinger (vinkler i grader) -----
    poseTargets(mode, t) {
      const P = {
        lUpA: 9, lUpF: 2, lFoA: 4, lFoF: 8, rUpA: 9, rUpF: 2, rFoA: 4, rFoF: 8,
        lTh: 0, lKn: 0, lLegA: 1, rTh: 0, rKn: 0, rLegA: 1, jump: 0, mouth: 0, headTurn: 0, look: 0,
      };
      const breath = Math.sin(t * 1.4);
      if (mode === 'idle' && this.facing === 'front') {
        // hånd på hoften, vægten på ét ben
        Object.assign(P, { lUpA: 34, lUpF: -6, lFoA: -62, lFoF: 6, rUpA: 7 + breath, rFoA: 3, rFoF: 10, lTh: 7, lKn: 14, lLegA: -4, rLegA: 3 });
      }
      if (mode === 'wave') {
        Object.assign(P, { lUpA: 34, lUpF: -6, lFoA: -62, lFoF: 6, rUpA: 132, rUpF: 12, rFoA: 162 + 16 * Math.sin(t * 9), rFoF: 14, lTh: 7, lKn: 14, lLegA: -4, rLegA: 3, mouth: 0.3 });
      }
      if (mode === 'cheer') {
        const j = Math.abs(Math.sin(t * 6));
        Object.assign(P, { lUpA: 148, lUpF: 8, lFoA: 170, lFoF: 10, rUpA: 148, rUpF: 8, rFoA: 170, rFoF: 10, jump: 5 * j, lKn: 12 * (1 - j), rKn: 12 * (1 - j), mouth: 1 });
      }
      return P;
    }

    // ----- animation -----
    tick(now) {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.time += dt;
      // gå
      if (this.walk) {
        const dir = Math.sign(this.walk.x - this.x);
        const step = this.walkSpeed() * this.rate * dt * this.gait;
        if (Math.abs(this.walk.x - this.x) <= step + 0.5) { this.x = this.walk.x; this.mode = 'idle'; this.walk.done(true); }
        else this.x += dir * step;
        this.el.style.transform = `translateX(${this.x}px)`;
      }
      const walking = this.mode === 'walk';
      this.gait = lerp(this.gait, walking ? 1 : 0, 1 - Math.exp(-dt * 8));
      if (this.gait > 0.01) this.phase = wrap01(this.phase + (dt / 0.72) * (this.rate || 1));
      // blink
      this.blinkT -= dt;
      if (this.blinkT < 0) { this.blink = 0.14; this.blinkT = 2.5 + Math.random() * 3.5; }
      this.blink = Math.max(0, this.blink - dt);
      // drej
      this.targetYaw = this.yawFor(this.facing);
      this.yaw += angDiff(this.yaw, this.targetYaw) * (1 - Math.exp(-dt * 7));
      // stilling
      const T = this.poseTargets(walking ? 'walk' : this.mode, this.time);
      if (this.mode === 'reach' && this.reachT) this.solveReach(T);
      const k = 1 - Math.exp(-dt * 10);
      for (const key in T) this.P[key] = lerp(this.P[key], T[key], k);
      this.draw();
    }

    // To-leds IK for højre arm, set bagfra (skærmplan)
    solveReach(T) {
      const sk = this.skeleton(this.P, 0);
      const sh = this.toPx(this.proj(sk.rSh));
      const s = this.s;
      const U = B.upper * s, F = (B.fore + B.hand * 0.75) * s;
      let dx = this.reachT.x - sh.x, dy = -(this.reachT.y - sh.y); // y op
      let d = Math.hypot(dx, dy);
      const maxD = (U + F) * 0.985;
      if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; }
      d = Math.max(d, Math.abs(U - F) + 1);
      const base = Math.atan2(dy, dx);
      const cosB = clamp((U * U + d * d - F * F) / (2 * U * d), -1, 1);
      const beta = Math.acos(cosB);
      const th = base - beta; // albuen peger nedad/udad
      const ex = Math.cos(th) * U, ey = Math.sin(th) * U;
      const fx = dx - ex, fy = dy - ey;
      // skærmretning -> abduktion (bagfra: krop-x = -skærm-x; højre side = -1)
      const toAbd = (vx, vy) => Math.atan2(vx, -vy) / DEG;
      T.rUpA = toAbd(ex, ey); T.rUpF = 0;
      T.rFoA = toAbd(fx, fy); T.rFoF = 0;
      T.look = 1;
    }

    // ----- skelet -----
    dirArm(side, a, f) {
      a *= DEG; f *= DEG;
      return [side * Math.sin(a), -Math.cos(a) * Math.cos(f), Math.cos(a) * Math.sin(f)];
    }
    skeleton(P, gait) {
      const ph = this.phase, add = (a, v, k) => [a[0] + v[0] * k, a[1] + v[1] * k, a[2] + v[2] * k];
      const legs = {};
      for (const [name, side, off] of [['l', 1, 0], ['r', -1, 0.5]]) {
        const p = wrap01(ph + off);
        const gTh = 5 + 18 * Math.cos(TAU * p);
        const gKn = 5 + 9 * bump(p, 0.12, 0.08) + 52 * bump(p, 0.72, 0.12);
        const th = lerp(P[name + 'Th'], gTh, gait), kn = lerp(P[name + 'Kn'], gKn, gait);
        const abd = P[name + 'LegA'] * DEG * (1 - gait);
        const hip = [side * B.hipX, B.ankleY + B.shin + B.thigh, 0];
        const t1 = th * DEG, t2 = (th - kn) * DEG;
        const knee = add(hip, [side * Math.sin(abd), -Math.cos(t1), Math.sin(t1)], B.thigh);
        const ankle = add(knee, [side * Math.sin(abd) * 0.6, -Math.cos(t2), Math.sin(t2)], B.shin);
        const pitch = (th - kn) * 0.55 * DEG - (gait * bump(p, 0.62, 0.1) * 25) * DEG;
        legs[name] = { side, hip, knee, ankle, pitch };
      }
      // fod-geometri for at finde laveste punkt (jordkontakt)
      const footPts = (L) => {
        const cp = Math.cos(L.pitch), sp = Math.sin(L.pitch);
        const local = [[-5, -3.2], [-13, -3.6], [-11.5, 6], [-12.6, 10.5], [-6.5, 5], [-11, 9.5]];
        return local.map(([y, z]) => [L.ankle[0], L.ankle[1] + y * cp - z * sp, L.ankle[2] + y * sp + z * cp]);
      };
      legs.l.foot = footPts(legs.l); legs.r.foot = footPts(legs.r);
      let minY = Infinity;
      for (const L of [legs.l, legs.r]) for (const q of L.foot) minY = Math.min(minY, q[1]);
      const lift = -minY + P.jump;
      const up = (v) => [v[0], v[1] + lift, v[2]];
      const sway = Math.sin(TAU * ph) * 1.1 * gait;
      const swayv = (v) => [v[0] + sway, v[1], v[2]];
      for (const L of [legs.l, legs.r]) {
        L.hip = up(L.hip); L.knee = up(L.knee); L.ankle = up(L.ankle); L.foot = L.foot.map(up);
      }
      const dy = lift - B.ankleY + 0.3 * Math.sin(this.time * 1.4);
      const arms = {};
      for (const [name, side, off] of [['l', 1, 0], ['r', -1, 0.5]]) {
        const p = wrap01(ph + off);
        const swing = -15 * Math.cos(TAU * p);
        const uA = lerp(P[name + 'UpA'], 8, gait), uF = lerp(P[name + 'UpF'], swing, gait);
        const fA = lerp(P[name + 'FoA'], 5, gait), fF = lerp(P[name + 'FoF'], swing + 14, gait);
        const sh = swayv([side * B.shX, B.shY + dy + B.ankleY, -0.6]);
        const el = add(sh, this.dirArm(side, uA, uF), B.upper);
        const fd = this.dirArm(side, fA, fF);
        const wr = add(el, fd, B.fore);
        const hd = add(wr, fd, B.hand);
        arms[name] = { side, sh, el, wr, hd };
      }
      const head = swayv([0, B.headY + dy + B.ankleY, 1]);
      return { legs, arms, head, dy: dy + B.ankleY, sway, lSh: arms.l.sh, rSh: arms.r.sh };
    }

    proj(v, yaw = this.yaw) {
      const c = Math.cos(yaw * DEG), s = Math.sin(yaw * DEG);
      return { x: v[0] * c + v[2] * s, y: v[1], d: -v[0] * s + v[2] * c };
    }
    toPx(p) { return { x: this.cx + p.x * this.s, y: this.groundY - p.y * this.s, d: p.d }; }
    P2(v, yaw) { return this.toPx(this.proj(v, yaw)); }

    // ----- tegning -----
    draw() {
      const ctx = this.ctx, s = this.s;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      const sk = this.skeleton(this.P, this.gait);
      this.sk = sk;
      const c = Math.cos(this.yaw * DEG);

      // skygge på gulvet
      const fx = (this.P2(sk.legs.l.ankle).x + this.P2(sk.legs.r.ankle).x) / 2;
      const g = ctx.createRadialGradient(fx, this.groundY, 0, fx, this.groundY, 18 * s);
      g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.save(); ctx.translate(fx, this.groundY); ctx.scale(1, 0.18); ctx.beginPath(); ctx.arc(0, 0, 18 * s, 0, TAU); ctx.fill(); ctx.restore();

      const parts = [];
      const legD = (L) => this.proj(L.hip).d - 40;
      parts.push({ d: legD(sk.legs.l), f: () => this.drawLeg(sk.legs.l) });
      parts.push({ d: legD(sk.legs.r), f: () => this.drawLeg(sk.legs.r) });
      parts.push({ d: this.proj([0, 0, -8]).d - 0.5, f: () => this.drawHairBack(sk) });
      parts.push({ d: 0, f: () => this.drawTorso(sk) });
      for (const A of [sk.arms.l, sk.arms.r]) parts.push({ d: this.proj(A.sh).d + 3 * Math.abs(c) + 0.2, f: () => this.drawArm(A) });
      parts.push({ d: this.proj(sk.head).d + 0.6, f: () => this.drawHead(sk) });
      for (const side of [1, -1]) parts.push({ d: this.proj([side * 11, 0, 3]).d + 0.1, f: () => this.drawFrontLock(sk, side) });
      parts.sort((a, b) => a.d - b.d).forEach((p) => p.f());
    }

    shadeAlong(ctx, c, light, dark, rScale = 1) {
      // blød cylinder-skygge langs en midterlinje (lys fra øverst til venstre)
      const pts = (off) => c.map((p) => {
        let sg = (p.nx < -0.15 || (Math.abs(p.nx) <= 0.15 && p.ny < 0)) ? 1 : -1;
        return { x: p.x + p.nx * sg * p.r * off, y: p.y + p.ny * sg * p.r * off };
      });
      const avgR = c.reduce((a, p) => a + p.r, 0) / c.length * rScale;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      [[0.95, 1.0, 0.18], [0.85, 0.6, 0.22]].forEach(([off, w, a]) => {
        openCurve(ctx, pts(-off)); ctx.strokeStyle = dark; ctx.globalAlpha = a * 2; ctx.lineWidth = avgR * w; ctx.stroke();
      });
      [[0.35, 0.9, 0.18], [0.42, 0.5, 0.28], [0.45, 0.22, 0.35]].forEach(([off, w, a]) => {
        openCurve(ctx, pts(off)); ctx.strokeStyle = light; ctx.globalAlpha = a; ctx.lineWidth = avgR * w; ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }

    drawLimb(joints, rf, pal, extra) {
      const ctx = this.ctx;
      const c = spline(joints, 9);
      const shape = limbShape(c, rf);
      polyPath(ctx, shape);
      ctx.fillStyle = pal.base; ctx.fill();
      ctx.save(); polyPath(ctx, shape); ctx.clip();
      this.shadeAlong(ctx, c, pal.light, pal.deep);
      if (extra) extra(c);
      ctx.restore();
      polyPath(ctx, shape); ctx.strokeStyle = pal.line || 'rgba(0,0,0,.25)'; ctx.lineWidth = 0.35 * this.s; ctx.stroke();
      return c;
    }

    drawLeg(L) {
      const s = this.s;
      const pts = [L.hip, L.knee, L.ankle].map((v) => this.P2(v));
      // låret starter under kjolen; profil: lår -> knæ -> læg -> ankel
      const rf = (t) => {
        if (t < 0.5) { const u = t / 0.5; return (8.1 - 3.5 * u * u + 0.4 * Math.sin(u * Math.PI)) * s; }
        const u = (t - 0.5) / 0.5;
        return (4.5 + 0.9 * Math.sin(Math.min(1, u / 0.6) * Math.PI * 0.8) * (1 - u) - 1.9 * u * u) * s;
      };
      this.drawLimb(pts, rf, SKIN, (c) => {
        // knæ-markering
        const k = c[Math.round(c.length / 2)];
        const ctx = this.ctx;
        const g = ctx.createRadialGradient(k.x, k.y, 0, k.x, k.y, 3 * s);
        g.addColorStop(0, 'rgba(255,240,228,.35)'); g.addColorStop(1, 'rgba(255,240,228,0)');
        ctx.fillStyle = g; ctx.fillRect(k.x - 3 * s, k.y - 3 * s, 6 * s, 6 * s);
      });
      this.drawShoe(L);
    }

    drawShoe(L) {
      // fod i hud + guldsandal med stiletto-hæl
      const ctx = this.ctx, s = this.s;
      const F = [L.ankle].concat(L.foot);
      const wid = [2.3, 2.0, 0.4, 2.7, 1.3, 2.4, 1.6]; // ankel, hæl, hælspids, fodballe, tå, vrist, tå-top
      const use = [0, 1, 3, 4, 5, 6];
      const pts = [];
      for (const w of [-1, 1]) for (const i of use) pts.push(this.P2([F[i][0] + w * wid[i], F[i][1], F[i][2]]));
      const h = hull(pts);
      smoothClosed(ctx, h);
      const ys = h.map((p) => p.y);
      const g = ctx.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
      g.addColorStop(0, SKIN.light); g.addColorStop(1, SKIN.shade);
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = SKIN.line; ctx.lineWidth = 0.3 * s; ctx.stroke();
      // sål: hæl -> fodballe -> tå
      const sole = [F[1], F[3], F[4]].map((v) => this.P2([v[0], v[1] - 0.4, v[2]]));
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      openCurve(ctx, sole); ctx.strokeStyle = GOLD.dark; ctx.lineWidth = 1.1 * s; ctx.stroke();
      openCurve(ctx, sole); ctx.strokeStyle = GOLD.base; ctx.lineWidth = 0.6 * s; ctx.stroke();
      // stiletto
      const a = this.P2(F[1]), b = this.P2(F[2]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.strokeStyle = GOLD.dark; ctx.lineWidth = 0.95 * s; ctx.stroke();
      ctx.strokeStyle = GOLD.light; ctx.lineWidth = 0.35 * s; ctx.stroke();
      // remme: om anklen og over tæerne
      const strap = (c, r, y) => {
        const q = [];
        for (let k = 0; k <= 16; k++) { const t = (k / 16) * TAU; q.push(this.P2([c[0] + Math.cos(t) * r, c[1] + y, c[2] + Math.sin(t) * r * 0.9])); }
        const front = q.filter((p, k) => this.proj([Math.cos((k / 16) * TAU), 0, Math.sin((k / 16) * TAU)]).d > -0.1);
        if (front.length > 1) { openCurve(ctx, front); ctx.strokeStyle = GOLD.base; ctx.lineWidth = 0.55 * s; ctx.stroke(); }
      };
      strap(F[0], 2.4, 1.2);
      const toe = [lerp(F[5][0], F[6][0], 0.5), lerp(F[5][1], F[6][1], 0.5), lerp(F[5][2], F[6][2], 0.5)];
      strap(toe, 2.5, 0);
    }

    drawArm(A) {
      const s = this.s;
      const pts = [A.sh, A.el, A.wr, A.hd].map((v) => this.P2(v));
      const rf = (t) => {
        const u = t * 3; // 0-1 overarm, 1-2 underarm, 2-3 hånd
        if (u < 1) return (3.9 - 0.9 * u) * s;
        if (u < 2) { const w = u - 1; return (3.0 + 0.3 * Math.sin(Math.min(1, w / 0.5) * Math.PI * 0.6) - 1.0 * w) * s; }
        const w = u - 2; return (2.0 + 0.5 * Math.sin(w * Math.PI) - 0.6 * w) * s;
      };
      this.drawLimb(pts, rf, SKIN, (c) => {
        // negle-glimt ved fingerspidserne
        const e = c[c.length - 2], ctx = this.ctx;
        ctx.beginPath(); ctx.arc(e.x, e.y, 0.7 * s, 0, TAU); ctx.fillStyle = 'rgba(214,60,90,.55)'; ctx.fill();
      });
    }

    torsoOutline(sk, yLimit = -Infinity) {
      const c = Math.cos(this.yaw * DEG), si = Math.sin(this.yaw * DEG);
      const L = [], R = [];
      const breath = 1 + 0.008 * Math.sin(this.time * 1.4);
      TORSO.forEach(([y, w, d, zc], i) => {
        if (y < yLimit) return;
        const flare = i === TORSO.length - 1 ? 1 + 0.04 * Math.sin(TAU * this.phase) * this.gait : 1;
        const ww = w * (i >= 3 && i <= 6 ? breath : 1) * flare;
        const hw = Math.sqrt((ww * c) ** 2 + (d * si) ** 2);
        const cx = zc * si + sk.sway;
        const yy = y + sk.dy;
        L.push(this.toPx({ x: cx - hw, y: yy })); R.push(this.toPx({ x: cx + hw, y: yy }));
      });
      return { L, R };
    }

    drawTorso(sk) {
      const ctx = this.ctx, s = this.s;
      const c = Math.cos(this.yaw * DEG), si = Math.sin(this.yaw * DEG);
      const { L, R } = this.torsoOutline(sk);
      // hals
      const neck = [[0, 144, -1], [0, 153.5, -0.6]].map((v) => this.P2([v[0] + sk.sway, v[1] + sk.dy, v[2]]));
      this.drawLimb(neck, (t) => (3.6 - 0.4 * t) * s, SKIN);
      // silhuet med blød bund (kjolens søm)
      const hemL = L[L.length - 1], hemR = R[R.length - 1];
      const outline = L.concat([{ x: (hemL.x + hemR.x) / 2, y: hemL.y + 1.6 * s }], R.slice().reverse());
      const minX = Math.min(...outline.map((p) => p.x)), maxX = Math.max(...outline.map((p) => p.x));
      smoothClosed(ctx, outline);
      const sg = ctx.createLinearGradient(minX, 0, maxX, 0);
      sg.addColorStop(0, SKIN.shade); sg.addColorStop(0.28, SKIN.light); sg.addColorStop(0.55, SKIN.base); sg.addColorStop(0.9, SKIN.shade); sg.addColorStop(1, SKIN.deep);
      ctx.fillStyle = sg; ctx.fill();
      ctx.save();
      smoothClosed(ctx, outline); ctx.clip();
      // kraveben / skulderblade
      const yS = (y) => this.groundY - (y + sk.dy) * s;
      if (c > 0.2) {
        ctx.strokeStyle = 'rgba(170,100,70,.28)'; ctx.lineWidth = 0.5 * s;
        for (const side of [-1, 1]) {
          const a = this.P2([side * 2 + sk.sway, 144.6 + sk.dy, 5]), b = this.P2([side * 11 + sk.sway, 145.6 + sk.dy, 2]);
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2, a.y + 0.8 * s, b.x, b.y); ctx.stroke();
        }
      }
      // kjolen: alt under overkanten (hjerteformet foran, lav ryg bagpå)
      const topL = L[TORSO.findIndex((r) => r[0] === DRESS_TOP)], topR = R[TORSO.findIndex((r) => r[0] === DRESS_TOP)];
      const front = c >= 0;
      const amt = Math.abs(c);
      const zFront = front ? 1.4 + 10.4 : 1.4 - 10.4;
      const mid = this.P2([sk.sway, DRESS_TOP + sk.dy, zFront]);
      const big = 200 * s;
      ctx.beginPath();
      ctx.moveTo(minX - big, topL.y);
      ctx.lineTo(topL.x, topL.y);
      if (front) {
        const hw = (topR.x - topL.x) / 2;
        ctx.quadraticCurveTo(mid.x - hw * 0.45, topL.y - 1.4 * s * amt, mid.x - hw * 0.1, mid.y + 0.6 * s * amt);
        ctx.quadraticCurveTo(mid.x, mid.y + 2.6 * s * amt, mid.x + hw * 0.1, mid.y + 0.6 * s * amt);
        ctx.quadraticCurveTo(mid.x + hw * 0.45, topR.y - 1.4 * s * amt, topR.x, topR.y);
      } else {
        ctx.quadraticCurveTo(mid.x, mid.y + 5 * s * amt, topR.x, topR.y);
      }
      ctx.lineTo(maxX + big, topR.y);
      ctx.lineTo(maxX + big, this.groundY + big);
      ctx.lineTo(minX - big, this.groundY + big);
      ctx.closePath();
      const dg = ctx.createLinearGradient(minX, 0, maxX, 0);
      dg.addColorStop(0, DRESS.dark); dg.addColorStop(0.22, DRESS.light); dg.addColorStop(0.45, DRESS.base); dg.addColorStop(0.82, DRESS.dark); dg.addColorStop(1, DRESS.deep);
      ctx.fillStyle = dg; ctx.fill();
      ctx.save(); ctx.clip();
      // talje og buste-skygger
      if (c > 0.15) {
        const ub = this.P2([sk.sway, 122 + sk.dy, 10.5]);
        const hw = (R[6].x - L[6].x) / 2;
        ctx.strokeStyle = 'rgba(60,0,15,.35)'; ctx.lineWidth = 0.9 * s;
        ctx.beginPath(); ctx.moveTo(ub.x - hw * 0.8, ub.y - 1.5 * s); ctx.quadraticCurveTo(ub.x - hw * 0.4, ub.y + 1.2 * s, ub.x, ub.y - 0.4 * s);
        ctx.quadraticCurveTo(ub.x + hw * 0.4, ub.y + 1.2 * s, ub.x + hw * 0.8, ub.y - 1.5 * s); ctx.stroke();
        for (const side of [-1, 1]) {
          const b = this.P2([side * 5.6 + sk.sway, 127.5 + sk.dy, 11.5]);
          const hg = ctx.createRadialGradient(b.x - 1 * s, b.y - 1 * s, 0, b.x, b.y, 4.5 * s);
          hg.addColorStop(0, 'rgba(255,190,205,.35)'); hg.addColorStop(1, 'rgba(255,190,205,0)');
          ctx.fillStyle = hg; ctx.fillRect(b.x - 5 * s, b.y - 5 * s, 10 * s, 10 * s);
        }
      }
      // folder i nederdelen
      ctx.lineCap = 'round';
      [-0.55, -0.1, 0.35, 0.7].forEach((u, i) => {
        const y0 = yS(104), y1 = yS(80);
        const xAt = (y, k) => lerp(L[k].x, R[k].x, (u + 1) / 2);
        const sw = Math.sin(TAU * this.phase + i) * this.gait * 1.2 * s;
        ctx.beginPath(); ctx.moveTo(xAt(y0, 8), y0); ctx.quadraticCurveTo(xAt(0, 10) + sw * 0.5, yS(90), xAt(y1, 11) + sw, y1);
        ctx.strokeStyle = i % 2 ? 'rgba(255,150,170,.18)' : 'rgba(50,0,12,.25)'; ctx.lineWidth = 1.1 * s; ctx.stroke();
      });
      // pailletter
      const topY = DRESS_TOP, botY = 79;
      for (const q of this.seq) {
        const y = lerp(topY, botY, q.v);
        let k = TORSO.findIndex((r) => r[0] < y);
        if (k <= 0) k = 1;
        const f = (TORSO[k - 1][0] - y) / (TORSO[k - 1][0] - TORSO[k][0]);
        const lx = lerp(L[k - 1].x, L[k].x, f), rx = lerp(R[k - 1].x, R[k].x, f);
        const px = lerp(lx, rx, (q.u + 1) / 2), py = this.groundY - (y + sk.dy) * s;
        const lit = 0.25 + 0.75 * Math.max(0, Math.sin(this.time * 2.6 + q.s * 7 + this.yaw * 0.05));
        const side = 1 - ((q.u + 1) / 2) * 0.75;
        ctx.globalAlpha = 0.55 * lit * side;
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(px, py, 0.32 * s, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      // kjolens overkant
      ctx.restore();
      // stropper
      ctx.strokeStyle = DRESS.base; ctx.lineWidth = 0.8 * s; ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        const shp = this.P2([side * 10.6 + sk.sway, 145.6 + sk.dy, -0.4]);
        for (const z of [8.8, -8.6]) {
          const p = this.P2([side * 6.6 + sk.sway, (z > 0 ? 131.2 : 128.5) + sk.dy, z]);
          if (this.proj([0, 0, z]).d > -2) { ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(shp.x, shp.y); ctx.stroke(); }
        }
      }
      // halskæde
      if (c > 0.1) {
        ctx.globalAlpha = clamp((c - 0.1) * 3, 0, 1);
        const pts = [[-6, 145.6, 3.4], [-3.4, 141.6, 7.6], [0, 139.6, 9.4], [3.4, 141.6, 7.6], [6, 145.6, 3.4]].map((v) => this.P2([v[0] + sk.sway, v[1] + sk.dy, v[2]]));
        openCurve(ctx, pts); ctx.strokeStyle = GOLD.base; ctx.lineWidth = 0.25 * s; ctx.stroke();
        const pd = pts[2];
        ctx.beginPath(); ctx.ellipse(pd.x, pd.y + 0.9 * s, 0.6 * s, 0.9 * s, 0, 0, TAU); ctx.fillStyle = GOLD.light; ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    hairLevels(sk) {
      // hårmassen bag hovedet og ned ad ryggen
      return [[158, 10.4, -11, 3], [150, 10.9, -10.5, -1], [142, 12.8, -9.6, -3], [133, 12.3, -9.6, -4], [123, 10.8, -9, -5]].map(([y, w, z0, z1]) => {
        const yy = y + sk.dy;
        const xs = [];
        for (const sx of [-w, w]) for (const z of [z0, z1]) xs.push(this.proj([sx + sk.sway, yy, z]).x);
        return { y: yy, l: Math.min(...xs), r: Math.max(...xs) };
      });
    }

    hairFill(top, bot) {
      const g = this.ctx.createLinearGradient(0, top, 0, bot);
      g.addColorStop(0, HAIR.base); g.addColorStop(0.35, HAIR.light); g.addColorStop(0.55, HAIR.base); g.addColorStop(1, HAIR.dark);
      return g;
    }

    drawHairBack(sk) {
      const ctx = this.ctx, s = this.s;
      const lv = this.hairLevels(sk);
      const sway = Math.sin(TAU * this.phase) * this.gait * 1.5;
      const pts = [];
      lv.forEach((q, i) => pts.push(this.toPx({ x: q.l + sway * i * 0.3, y: q.y })));
      const last = lv[lv.length - 1];
      for (let k = 0; k <= 6; k++) {
        const x = lerp(last.l, last.r, k / 6) + sway * 1.2;
        pts.push(this.toPx({ x, y: last.y - (k % 2 ? 2.4 : 0.5) }));
      }
      for (let i = lv.length - 1; i >= 0; i--) pts.push(this.toPx({ x: lv[i].r + sway * i * 0.3, y: lv[i].y }));
      smoothClosed(ctx, pts);
      ctx.fillStyle = this.hairFill(pts[0].y, pts[lv.length + 3].y);
      ctx.fill();
      ctx.save(); smoothClosed(ctx, pts); ctx.clip();
      this.strands(pts, 26, 0.5);
      ctx.restore();
    }

    strands(pts, n, alpha) {
      const ctx = this.ctx, s = this.s;
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        const x0 = lerp(minX, maxX, 0.5 + (u - 0.5) * 0.3), x1 = lerp(minX, maxX, u);
        const wv = Math.sin(i * 2.3) * 1.5 * s;
        ctx.beginPath();
        ctx.moveTo(x0, minY);
        ctx.bezierCurveTo(lerp(x0, x1, 0.6) + wv, lerp(minY, maxY, 0.3), x1 - wv, lerp(minY, maxY, 0.7), x1 + wv * 0.5, maxY);
        ctx.strokeStyle = i % 3 === 0 ? HAIR.light : HAIR.dark;
        ctx.globalAlpha = alpha * (i % 3 === 0 ? 0.55 : 0.4);
        ctx.lineWidth = (i % 3 === 0 ? 0.35 : 0.5) * s;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    drawFrontLock(sk, side) {
      // hår der falder ned langs halsen og ud over skulderen
      const c = Math.cos(this.yaw * DEG);
      if (c < -0.25) return;
      const ctx = this.ctx, s = this.s;
      const sw = Math.sin(TAU * this.phase) * this.gait * 0.8;
      const pts = [[9.6, 159, 0.5], [11.4, 151, 1.2], [12.9, 144.5, 2.2], [13.6, 139.5, 3.2], [12.2, 135.6, 4.4], [10.4, 134.8, 4.8],
        [9.3, 137.5, 4.4], [8.6, 142, 3.0], [8.0, 148, 1.6], [7.6, 154, 0.8]]
        .map(([x, y, z], i) => this.P2([side * x + sk.sway + (y < 145 ? sw : 0), y + sk.dy, z]));
      smoothClosed(ctx, pts);
      ctx.fillStyle = this.hairFill(pts[0].y, pts[5].y + 4 * s);
      ctx.fill();
      ctx.save(); smoothClosed(ctx, pts); ctx.clip(); this.strands(pts, 10, 0.75);
      // mørkere inderkant mod halsen
      const g = ctx.createLinearGradient(pts[8].x, 0, pts[2].x, 0);
      g.addColorStop(0, 'rgba(30,10,0,.45)'); g.addColorStop(0.5, 'rgba(30,10,0,0)');
      ctx.fillStyle = g; ctx.fillRect(Math.min(pts[8].x, pts[2].x), pts[0].y, Math.abs(pts[2].x - pts[8].x), pts[5].y - pts[0].y + 4 * s);
      ctx.restore();
    }

    drawHead(sk) {
      const ctx = this.ctx, s = this.s;
      const c0 = Math.cos(this.yaw * DEG);
      // hovedet drejer lidt ud mod publikum, når hun går
      const walkLook = this.gait * (this.yaw > 0 ? -1 : 1) * 30;
      const hy = this.yaw + walkLook;
      const H = sk.head;
      const hp = (v) => this.P2([H[0] + v[0] * Math.cos(0) , H[1] + v[1], H[2] + v[2]], hy);
      // projicér hovedpunkt (lokalt om hovedets centrum) med hovedets drejning
      const local = (x, y, z) => {
        x *= 1.08; y *= 1.08; z *= 1.08;
        const cc = Math.cos(hy * DEG), ss = Math.sin(hy * DEG);
        const bx = this.proj([H[0], 0, H[2]]).x; // hovedets centrum følger kroppen
        return { x: this.cx + (bx + x * cc + z * ss) * s, y: this.groundY - (H[1] + y) * s, d: -x * ss + z * cc };
      };
      const vis = (nx, nz) => { const cc = Math.cos(hy * DEG), ss = Math.sin(hy * DEG); return -nx * ss + nz * cc; };
      const ringPts = (expand, filter) => {
        const out = [];
        HEAD_RINGS.forEach(([y, rx, rz, zc]) => {
          for (let k = 0; k < 28; k++) {
            const th = (k / 28) * TAU, sn = Math.sin(th), cs = Math.cos(th);
            if (filter && !filter(y, sn, cs)) continue;
            out.push(local((rx + expand) * sn, y, zc + (rz + expand) * cs));
          }
        });
        return out;
      };
      // hårkappe (rammer ansigtet)
      const cap = hull(ringPts(1.0).concat(ringPts(2.0, (y) => y > -2)));
      const capTop = Math.min(...cap.map((p) => p.y)), capBot = Math.max(...cap.map((p) => p.y));
      smoothClosed(ctx, cap); ctx.fillStyle = this.hairFill(capTop, capBot + 20 * s); ctx.fill();
      ctx.save(); smoothClosed(ctx, cap); ctx.clip();
      this.strands(cap, 22, 0.6);
      const sh = ctx.createRadialGradient(local(-3, 8, 6).x, local(-3, 8, 6).y, 0, local(-3, 8, 6).x, local(-3, 8, 6).y, 9 * s);
      sh.addColorStop(0, 'rgba(255,210,160,.35)'); sh.addColorStop(1, 'rgba(255,210,160,0)');
      ctx.fillStyle = sh; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.restore();

      // ansigt
      const faceVis = clamp((Math.cos(hy * DEG) + 0.3) / 0.45, 0, 1);
      if (faceVis <= 0) { this.drawEarrings(local, vis, 1); return; }
      ctx.globalAlpha = faceVis;
      const facePts = hull(ringPts(0, (y, sn, cs) => y <= 8.5 && cs > 0.28).concat([local(0, -12.2, 4.4), local(-2, -11.9, 3.8), local(2, -11.9, 3.8)]));
      smoothClosed(ctx, facePts);
      const fc = local(-1.5, 1, 8);
      const fg = ctx.createRadialGradient(fc.x, fc.y, 1 * s, fc.x, fc.y, 13 * s);
      fg.addColorStop(0, SKIN.light); fg.addColorStop(0.55, SKIN.base); fg.addColorStop(1, SKIN.shade);
      ctx.fillStyle = fg; ctx.fill();
      ctx.save(); smoothClosed(ctx, facePts); ctx.clip();
      const soft = (p, r, col) => { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); ctx.fillStyle = g; ctx.fillRect(p.x - r, p.y - r, 2 * r, 2 * r); };
      // kindben, kæbe, pande
      for (const sx of [-1, 1]) {
        const w = vis(sx * 0.5, 0.85);
        if (w > 0) {
          soft(local(sx * 6.4, -5.2, 6.4), 3.6 * s, `rgba(170,95,65,${0.22 * w})`);
          soft(local(sx * 4.6, -4.0, 8.2), 3.0 * s, `rgba(240,120,120,${0.2 * w})`);
          soft(local(sx * 5.0, -1.6, 8.4), 2.4 * s, `rgba(255,236,220,${0.35 * w})`);
          soft(local(sx * 3.5, 1.6, 8.6), 2.6 * s, `rgba(150,85,60,${0.18 * w})`); // øjenhule
        }
      }
      soft(local(0, 5.5, 9.2), 4 * s, 'rgba(255,238,224,.35)');
      soft(local(0, -11, 5.5), 3 * s, 'rgba(255,236,220,.3)');
      const shadeSide = local(7.5, -2, 4);
      soft(shadeSide, 9 * s, 'rgba(160,90,60,.22)');
      ctx.restore();

      this.drawFeatures(local, vis, s);
      ctx.globalAlpha = 1;
      // pandehår (sideskilning)
      ctx.globalAlpha = faceVis;
      this.drawFringe(local, vis);
      ctx.globalAlpha = 1;
      this.drawEarrings(local, vis, faceVis);
    }

    drawEarrings(local, vis, a) {
      const ctx = this.ctx, s = this.s;
      for (const sx of [-1, 1]) {
        const w = vis(sx, 0.1);
        if (w < -0.35) continue;
        const p = local(sx * 9.1, -4.6, 0.6);
        const sw = Math.sin(this.time * 3 + sx) * 0.6 * s;
        ctx.strokeStyle = GOLD.base; ctx.lineWidth = 0.22 * s;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + sw, p.y + 2.4 * s); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(p.x + sw, p.y + 3.2 * s, 0.75 * s, 1.0 * s, 0, 0, TAU);
        ctx.fillStyle = GOLD.light; ctx.fill(); ctx.strokeStyle = GOLD.dark; ctx.stroke();
      }
    }

    drawFeatures(local, vis, s) {
      const ctx = this.ctx;
      const closed = this.blink > 0;
      const look = this.P.look;
      // øjne
      for (const sx of [-1, 1]) {
        const w = clamp((vis(sx * 0.32, 0.95) - 0.05) / 0.3, 0, 1);
        if (w <= 0) continue;
        const C = local(sx * 3.3, 1.0, 8.5);
        const inner = local(sx * 1.85, 0.95, 8.95), outer = local(sx * 4.85, 1.35, 7.55);
        const up = local(sx * 3.2, 2.05, 8.9), lo = local(sx * 3.2, 0.25, 8.75);
        ctx.globalAlpha *= 1; const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * w;
        // øjenskygge
        const es = ctx.createRadialGradient(up.x, up.y - 0.4 * s, 0, up.x, up.y - 0.4 * s, 2.6 * s);
        es.addColorStop(0, 'rgba(120,60,70,.45)'); es.addColorStop(1, 'rgba(120,60,70,0)');
        ctx.fillStyle = es; ctx.fillRect(up.x - 3 * s, up.y - 3.4 * s, 6 * s, 5 * s);
        const almond = () => {
          ctx.beginPath(); ctx.moveTo(inner.x, inner.y);
          ctx.quadraticCurveTo(up.x, up.y - 0.55 * s, outer.x, outer.y);
          ctx.quadraticCurveTo(lo.x, lo.y + 0.35 * s, inner.x, inner.y); ctx.closePath();
        };
        if (!closed) {
          almond(); ctx.fillStyle = '#fbf6f2'; ctx.fill();
          ctx.save(); almond(); ctx.clip();
          const ix = C.x + (look ? 0 : 0), iy = C.y - (look ? 0.25 * s : 0);
          const ig = ctx.createRadialGradient(ix, iy, 0, ix, iy, 0.68 * s);
          ig.addColorStop(0, '#8a6236'); ig.addColorStop(0.6, '#5a3a1c'); ig.addColorStop(1, '#2a170a');
          ctx.beginPath(); ctx.ellipse(ix, iy, 0.68 * s * Math.max(0.35, w), 0.7 * s, 0, 0, TAU); ctx.fillStyle = ig; ctx.fill();
          ctx.beginPath(); ctx.arc(ix, iy, 0.3 * s, 0, TAU); ctx.fillStyle = '#0d0603'; ctx.fill();
          ctx.beginPath(); ctx.arc(ix - 0.2 * s, iy - 0.25 * s, 0.13 * s, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
          // skygge fra øvre øjenlåg
          ctx.fillStyle = 'rgba(80,40,30,.25)'; ctx.fillRect(inner.x - 3 * s, up.y - 1 * s, 6 * s, 0.9 * s);
          ctx.restore();
          // øvre lågkant med vipper
          ctx.beginPath(); ctx.moveTo(inner.x, inner.y);
          ctx.quadraticCurveTo(up.x, up.y - 0.55 * s, outer.x, outer.y);
          ctx.lineTo(outer.x + (outer.x - inner.x) * 0.12, outer.y - 0.45 * s);
          ctx.strokeStyle = '#1c0d06'; ctx.lineWidth = 0.42 * s; ctx.lineCap = 'round'; ctx.stroke();
          ctx.lineWidth = 0.16 * s;
          for (let k = 0; k < 5; k++) {
            const t = 0.35 + k * 0.15;
            const bx = (1 - t) ** 2 * inner.x + 2 * (1 - t) * t * up.x + t * t * outer.x;
            const by = (1 - t) ** 2 * inner.y + 2 * (1 - t) * t * (up.y - 0.55 * s) + t * t * outer.y;
            ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + (outer.x - inner.x) * 0.08, by - 0.55 * s); ctx.stroke();
          }
          // nedre lågkant + øjenlågsfold
          ctx.beginPath(); ctx.moveTo(inner.x, inner.y); ctx.quadraticCurveTo(lo.x, lo.y + 0.35 * s, outer.x, outer.y);
          ctx.strokeStyle = 'rgba(90,45,30,.35)'; ctx.lineWidth = 0.18 * s; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(lerp(inner.x, up.x, 0.4), up.y - 0.9 * s); ctx.quadraticCurveTo(up.x, up.y - 1.5 * s, lerp(up.x, outer.x, 0.7), outer.y - 0.9 * s);
          ctx.strokeStyle = 'rgba(120,65,45,.4)'; ctx.lineWidth = 0.15 * s; ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(inner.x, inner.y); ctx.quadraticCurveTo(lo.x, lo.y + 0.1 * s, outer.x, outer.y);
          ctx.strokeStyle = '#1c0d06'; ctx.lineWidth = 0.38 * s; ctx.stroke();
        }
        // øjenbryn
        const b1 = local(sx * 1.5, 3.7, 9.1), b2 = local(sx * 4.0, 4.6, 8.6), b3 = local(sx * 6.0, 3.6, 7.0);
        ctx.beginPath(); ctx.moveTo(b1.x, b1.y + 0.25 * s); ctx.quadraticCurveTo(b2.x, b2.y - 0.1 * s, b3.x, b3.y);
        ctx.quadraticCurveTo(b2.x, b2.y + 0.55 * s, b1.x, b1.y - 0.35 * s); ctx.closePath();
        ctx.fillStyle = '#4a240f'; ctx.fill();
        ctx.globalAlpha = a0;
      }
      // næse
      const nw = clamp(vis(0, 1) + 0.6, 0, 1);
      const bridge = local(0, 1.2, 9.5), tip = local(0, -3.2, 11.3), sub = local(0, -4.3, 9.6);
      const sideNose = Math.abs(Math.sin((this.yaw + this.gait * (this.yaw > 0 ? -1 : 1) * 30) * DEG));
      if (sideNose > 0.25) {
        ctx.beginPath(); ctx.moveTo(bridge.x, bridge.y); ctx.quadraticCurveTo(tip.x, tip.y - 1.2 * s, tip.x, tip.y);
        ctx.quadraticCurveTo(tip.x, sub.y, sub.x, sub.y); ctx.closePath(); ctx.fillStyle = SKIN.base; ctx.fill();
      }
      const ns = local(0.9, -1, 9.9);
      ctx.strokeStyle = 'rgba(150,85,60,.35)'; ctx.lineWidth = 0.5 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(local(0.7, 1, 9.4).x, local(0.7, 1, 9.4).y); ctx.quadraticCurveTo(ns.x, ns.y, local(1.2, -3.3, 10.4).x, local(1.2, -3.3, 10.4).y); ctx.stroke();
      for (const sx of [-1, 1]) {
        const w = vis(sx * 0.4, 0.9);
        if (w <= 0.05) continue;
        const n = local(sx * 1.0, -3.9, 9.9);
        ctx.beginPath(); ctx.ellipse(n.x, n.y, 0.45 * s * w, 0.25 * s, 0, 0, TAU); ctx.fillStyle = 'rgba(110,50,35,.55)'; ctx.fill();
      }
      const th = ctx.createRadialGradient(tip.x - 0.3 * s, tip.y - 0.4 * s, 0, tip.x, tip.y, 1.4 * s);
      th.addColorStop(0, 'rgba(255,240,230,.55)'); th.addColorStop(1, 'rgba(255,240,230,0)');
      ctx.fillStyle = th; ctx.fillRect(tip.x - 2 * s, tip.y - 2 * s, 4 * s, 4 * s);
      // mund
      const open = this.P.mouth;
      const cl = local(-2.5, -6.9, 7.6), cr = local(2.5, -6.9, 7.6);
      const pkL = local(-0.6, -6.45, 9.0), pkR = local(0.6, -6.45, 9.0), ct = local(0, -6.75, 9.15);
      const lineM = local(0, -7.4 - open * 0.7, 9.0), bot = local(0, -8.6 - open * 0.9, 8.7);
      const smile = 0.45 * s;
      if (vis(0, 1) > -0.3) {
        // tænder ved åben mund
        if (open > 0.15) {
          ctx.beginPath(); ctx.moveTo(cl.x, cl.y - smile); ctx.quadraticCurveTo(ct.x, ct.y + 0.6 * s, cr.x, cr.y - smile);
          ctx.quadraticCurveTo(lineM.x, lineM.y + 0.4 * s, cl.x, cl.y - smile); ctx.fillStyle = '#5a1420'; ctx.fill();
          ctx.beginPath(); ctx.moveTo(cl.x + 0.4 * s, cl.y - smile); ctx.quadraticCurveTo(ct.x, ct.y + 0.5 * s, cr.x - 0.4 * s, cr.y - smile);
          ctx.quadraticCurveTo(ct.x, ct.y + 1.5 * s * open, cl.x + 0.4 * s, cl.y - smile); ctx.fillStyle = '#fbf8f4'; ctx.fill();
        }
        const lg = ctx.createLinearGradient(0, ct.y, 0, bot.y);
        lg.addColorStop(0, '#b8334f'); lg.addColorStop(0.5, '#d4506b'); lg.addColorStop(1, '#a2263f');
        // overlæbe
        ctx.beginPath(); ctx.moveTo(cl.x, cl.y - smile);
        ctx.quadraticCurveTo(lerp(cl.x, pkL.x, 0.6), pkL.y + 0.1 * s, pkL.x, pkL.y);
        ctx.quadraticCurveTo(ct.x, ct.y + 0.15 * s, pkR.x, pkR.y);
        ctx.quadraticCurveTo(lerp(cr.x, pkR.x, 0.6), pkR.y + 0.1 * s, cr.x, cr.y - smile);
        ctx.quadraticCurveTo(ct.x, (open > 0.15 ? ct.y + 0.9 * s : lineM.y + 0.2 * s), cl.x, cl.y - smile);
        ctx.fillStyle = lg; ctx.fill();
        // underlæbe
        ctx.beginPath(); ctx.moveTo(cl.x + 0.2 * s, cl.y - smile + 0.15 * s);
        ctx.quadraticCurveTo(lineM.x, lineM.y + (open > 0.15 ? 0.9 * s * open : 0.25 * s), cr.x - 0.2 * s, cr.y - smile + 0.15 * s);
        ctx.quadraticCurveTo(bot.x, bot.y + 0.5 * s, cl.x + 0.2 * s, cl.y - smile + 0.15 * s);
        ctx.fillStyle = lg; ctx.fill();
        const hl = ctx.createRadialGradient(bot.x - 0.5 * s, bot.y - 0.5 * s, 0, bot.x - 0.5 * s, bot.y - 0.5 * s, 1.3 * s);
        hl.addColorStop(0, 'rgba(255,230,235,.6)'); hl.addColorStop(1, 'rgba(255,230,235,0)');
        ctx.fillStyle = hl; ctx.fillRect(bot.x - 2 * s, bot.y - 2 * s, 4 * s, 3 * s);
        // smilehuller
        ctx.strokeStyle = 'rgba(150,80,60,.35)'; ctx.lineWidth = 0.2 * s;
        for (const p of [cl, cr]) { ctx.beginPath(); ctx.arc(p.x, p.y - smile, 0.5 * s, 0.2, 2.2); ctx.stroke(); }
      }
    }

    drawFringe(local, vis) {
      const ctx = this.ctx, s = this.s;
      // sideskilning: fejer hen over panden mod hendes højre side
      const sweep = [[2.0, 12.8, 6.6], [-1.5, 11.2, 8.4], [-5.2, 8.5, 8.0], [-8.2, 4.2, 6.0], [-9.4, -1.5, 3.8],
        [-10.4, 2, 1.5], [-9.6, 8.5, 3.0], [-6.4, 12.4, 4.6], [-2, 14.2, 4.0]].map((v) => local(...v));
      const lower = [[0.5, 9.0, 9.6], [-3.4, 8.2, 9.2], [-6.6, 5.5, 7.6]].map((v) => local(...v));
      const pts = [sweep[0], lower[0], lower[1], lower[2], sweep[3], sweep[4], sweep[5], sweep[6], sweep[7], sweep[8]];
      smoothClosed(ctx, pts);
      ctx.fillStyle = this.hairFill(Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y)) + 8 * s);
      ctx.fill();
      ctx.save(); smoothClosed(ctx, pts); ctx.clip(); this.strands(pts, 12, 0.7); ctx.restore();
      // modsatte side: håret strøget tilbage
      const other = [[2.0, 12.8, 6.6], [5.2, 10.6, 7.6], [7.8, 7.4, 6.2], [9.0, 2.5, 4.4], [10.2, 4.5, 2.0], [9.0, 11, 4.2], [5.6, 13.6, 4.8]].map((v) => local(...v));
      smoothClosed(ctx, other);
      ctx.fill();
      ctx.save(); smoothClosed(ctx, other); ctx.clip(); this.strands(other, 8, 0.7); ctx.restore();
    }
  }

  window.Hostess = Hostess;
})();
