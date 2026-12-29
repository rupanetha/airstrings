import { enable, sound } from './audio';
import { clamp } from './strings';

// Each bundle has a luminous core and finer filaments that fan out at its bends.
const ribbons = [
  ['#357cff', '#6ffaff', [0.08, 0.78, -0.237, -0.18, 0.21, 0.15, 0.7]],
  ['#6650ff', '#afadff', [0.65, 0.3, -0.16, 0.02, 0.31, -0.11, -0.45]],
  ['#b55aff', '#ffc2ff', [0.92, 0.01, 0.06, 0.1, 0.04, -0.4, -0.8]],
  ['#ff5381', '#ffa6ba', [0.45, -0.26, 0.22, 0.14, -0.23, -0.34, 0.08]],
  ['#ff793c', '#ffdb87', [-0.22, -0.46, 0.17, 0.25, -0.08, 0.37, 0.05]],
] as const;
const notes = [392, 329.63, 293.66, 261.63, 220];
const tau = Math.PI * 2;
// Catmull–Rom interpolation keeps the tangent continuous across the control points.
function curve(knots: readonly number[], x: number) {
  const t = x * 6,
    i = Math.min(5, Math.floor(t)),
    u = t - i;
  const a = knots[Math.max(0, i - 1)],
    b = knots[i],
    c = knots[i + 1],
    d = knots[Math.min(6, i + 2)];
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}
function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
export function welcome(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const base = document.createElement('canvas'),
    c = base.getContext('2d')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let w = 0,
    h = 0,
    size = 0,
    ratio = 0,
    frame = 0,
    last = 0;
  let previous: { u: number; y: number } | null = null;
  let sparks: { x: number; y: number; t: number; vx: number; vy: number; color: string }[] = [];
  const strikes = ribbons.map(() => -Infinity);
  function y(i: number, x: number) {
    const knots = ribbons[i][2];
    const u = w < h ? x * 0.8 + 0.1 : x;
    return h * 0.529 + size * curve(knots, u);
  }
  function build() {
    if (
      w === canvas.clientWidth &&
      h === canvas.clientHeight &&
      ratio === Math.min(2, window.devicePixelRatio || 1, 2600 / w)
    ) {
      draw(performance.now());
      return;
    }
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    size = Math.min(h * (w / h > 1.95 ? 0.225 : 0.32), w * 0.42);
    ratio = Math.min(2, window.devicePixelRatio || 1, 2600 / w);
    canvas.width = base.width = Math.round(w * ratio);
    canvas.height = base.height = Math.round(h * ratio);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    let seed = 2356;
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    // Deep color under the luminous threads.
    for (const [x, dy, color] of [
      [0.12, 0.23, '#2413736a'],
      [0.35, 0.12, '#31117b52'],
      [0.65, 0, '#53317b30'],
      [0.87, -0.29, '#85324a52'],
    ] as const) {
      glow(c, x * w, h * 0.53 + dy * size, size * 1.57, color);
    }
    for (let j = 0; j < (w * h) / 700; j++) {
      const x = random() * w,
        v = random() * h;
      c.fillStyle = 'rgba(213,215,255,' + random() ** 3 * 0.57 + ')';
      c.fillRect(x, v, random() * 1.4 + 0.4, 1.3);
    }
    ribbons.forEach((_, i) => drawRibbon(i, random));
    for (let k = 0; k < 35; k++) {
      const u = random(),
        i = k % ribbons.length,
        v = y(i, u) + (random() - 0.5) * size * 0.53;
      glow(c, u * w, v, random() * 7 + 2, ribbons[i][0] + 'a8');
      glow(c, u * w, v, 1.7, '#ffffffee');
    }
    draw(performance.now());
  }
  function drawRibbon(i: number, random: () => number) {
    const [color, light] = ribbons[i];
    const path = (amount: number, shift: number, phase: number) => {
      c.beginPath();
      for (let j = 0; j <= 300; j++) {
        const u = j / 300;
        const offset =
          size *
          (shift +
            amount *
              (0.68 * Math.cos(u * tau * 1.32 + phase) + 0.38 * Math.sin(u * tau * 2.4 - i)));
        c.lineTo(u * w, y(i, u) + offset);
      }
    };
    path(0, 0, 0);
    for (const [width, alpha] of [
      [110, 0.018],
      [70, 0.026],
      [40, 0.04],
      [20, 0.056],
      [10, 0.075],
      [5, 0.09],
    ]) {
      c.lineWidth = width * clamp(size / 240, 0.6, 1.8);
      c.strokeStyle = color;
      c.globalAlpha = alpha;
      c.stroke();
    }
    for (let j = 0; j < 86; j++) {
      const f = j / 85 - 0.5;
      path(f * 0.41, f * 0.046, i * 0.58);
      c.lineWidth = random() * 0.9 + 0.24;
      c.globalAlpha = (0.017 + random() ** 3 * 0.32) * (1 - 0.85 * Math.abs(f * 2));
      c.strokeStyle = j % 3 ? color : light;
      c.stroke();
    }
    for (let j = 0; j < 9; j++) {
      path((random() - 0.5) * 0.69, (random() - 0.5) * 0.18, i * 0.58 + random() * 0.6);
      c.globalAlpha = random() * 0.22;
      c.lineWidth = 0.65;
      c.strokeStyle = light;
      c.stroke();
    }
    for (let j = 0; j < w * 1.9; j++) {
      const u = random(),
        d = (random() - 0.5) * random() ** 2;
      const v = y(i, u) + d * size * 1.05;
      const r = 0.3 + random() ** 5 * 1.4;
      c.fillStyle = j % 2 ? light : color;
      c.globalAlpha = 0.12 + random() * 0.65;
      c.fillRect(w * u, v, r, r);
    }
    c.globalAlpha = 1;
    // Brightest strands have clean edges even on retina displays.
    path(0, 0, 0);
    c.strokeStyle = color;
    c.lineWidth = 1.55;
    c.shadowColor = color;
    c.shadowBlur = 12 * ratio;
    c.stroke();
    c.strokeStyle = light;
    c.lineWidth = 0.74;
    c.shadowBlur = 3 * ratio;
    c.stroke();
    c.shadowBlur = 0;
    for (let j = 0; j < 2; j++) {
      path((j === 0 ? 1 : -1) * 0.035, 0, i * 0.58);
      c.lineWidth = 0.66;
      c.strokeStyle = light;
      c.globalAlpha = 0.74;
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  function draw(now: number) {
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(base, 0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [i, [color, light]] of ribbons.entries()) {
      const u =
        [0.132, 0.338, 0.516, 0.693, 0.863][i] +
        (reduced.matches ? 0 : 0.042 * Math.sin(now * 0.00038 + i));
      const x = w * u,
        v = y(i, u),
        r = clamp(size / 220, 0.65, 1.4);
      glow(ctx, x, v, 34 * r, color + 'ba');
      glow(ctx, x, v, 13 * r, light);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x, v, r * 3.1, 0, tau);
      ctx.fill();
      const age = (now - strikes[i]) / 1000;
      if (age >= 0 && age < 1 && !reduced.matches) {
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = light;
        ctx.globalAlpha = Math.exp(-age * 3);
        ctx.beginPath();
        for (let n = 0; n <= 240; n++) {
          const t = n / 240;
          ctx.lineTo(
            w * t,
            y(i, t) +
              Math.sin(t * tau * 2) *
                Math.sin(t * Math.PI) *
                Math.cos(age * 32) *
                30 *
                Math.exp(-age * 3),
          );
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    sparks = sparks.filter((p) => now - p.t < 650);
    for (const p of sparks) {
      const t = (now - p.t) / 650;
      ctx.globalAlpha = 1 - t;
      glow(ctx, p.x + p.vx * t, p.y + p.vy * t + t * t * 44, 3, p.color);
    }
    ctx.restore();
  }
  function tick(t: number) {
    if (t - last > 32) {
      draw(t);
      last = t;
    }
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }
  function start() {
    cancelAnimationFrame(frame);
    build();
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }
  function play(e: PointerEvent, tap: boolean) {
    const x = e.clientX,
      v = e.clientY,
      now = performance.now();
    const u = clamp(x / w, 0, 1);
    let nearest = 0,
      dist = Infinity;
    for (let i = 0; i < 5; i++) {
      const delta = v - y(i, u);
      if (Math.abs(delta) < dist) {
        nearest = i;
        dist = Math.abs(delta);
      }
    }
    for (let i = 0; i < 5; i++) {
      const line = y(i, u);
      const hit = tap
        ? nearest === i && dist < 42
        : previous && (previous.y - y(i, previous.u)) * (v - line) <= 0;
      if (hit && now - strikes[i] > 150) {
        strikes[i] = now;
        sound(notes[i], u, 0.82, u);
        if (!reduced.matches)
          for (let n = 0; n < 28; n++)
            sparks.push({
              x,
              y: line,
              t: now,
              vx: Math.random() * 148 - 74,
              vy: Math.random() * 144 - 92,
              color: ribbons[i][1],
            });
      }
    }
    previous = { u, y: v };
  }
  canvas.onpointerdown = (e) => {
    enable();
    canvas.setPointerCapture(e.pointerId);
    play(e, true);
  };
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) play(e, false);
  };
  canvas.onlostpointercapture = () => (previous = null);
  const observer = new ResizeObserver(build);
  observer.observe(canvas);
  reduced.addEventListener('change', start);
  start();
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    reduced.removeEventListener('change', start);
    canvas.onpointerdown = canvas.onpointermove = canvas.onlostpointercapture = null;
  };
}
