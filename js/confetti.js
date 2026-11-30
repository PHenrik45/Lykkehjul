// Enkel konfetti-effekt på et fuldskærms-canvas
window.Confetti = (function () {
  const COLORS = ['#ffd23f', '#ff4d6d', '#2ec4b6', '#6a4cff', '#ff8c2b', '#ffffff', '#1fa4e0'];
  let canvas, ctx, parts = [], running = false;

  function setup() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.className = 'confetti';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    const size = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
    size();
    addEventListener('resize', size);
  }

  function burst() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setup();
    const w = canvas.width;
    for (let i = 0; i < 160; i++) {
      parts.push({
        x: w / 2 + (Math.random() - 0.5) * w * 0.5,
        y: canvas.height * 0.35,
        vx: (Math.random() - 0.5) * 14,
        vy: -Math.random() * 14 - 4,
        r: Math.random() * 6 + 4,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        c: COLORS[(Math.random() * COLORS.length) | 0],
        life: 0,
      });
    }
    if (!running) { running = true; requestAnimationFrame(tick); }
  }

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    parts.forEach((p) => {
      p.vy += 0.32;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life++;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2 + Math.abs(Math.sin(p.life / 6)) * p.r / 2);
      ctx.restore();
    });
    parts = parts.filter((p) => p.y < canvas.height + 30 && p.life < 400);
    if (parts.length) requestAnimationFrame(tick);
    else { running = false; ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }

  return { burst };
})();
