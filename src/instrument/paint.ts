import { distance, mix, clamp } from './strings';
import type { Point, StringNote } from './strings';
import type { Grab, Hand } from './gestures';
type Context = CanvasRenderingContext2D;
const tau = 2 * Math.PI;
function dot(c: Context, p: Point, r: number, color: string | CanvasGradient) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(p.x, p.y, r, 0, tau);
  c.fill();
}
function halo(c: Context, p: Point, r: number, color: string) {
  const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  dot(c, p, r, g);
}
export function landscape(c: Context) {
  let seed = 52;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const sky = c.createLinearGradient(0, 0, 0, 1080);
  for (const [t, color] of [
    [0, '#101127'],
    [0.35, '#272347'],
    [0.6, '#664576'],
    [0.8, '#ec8b8e'],
    [0.92, '#ffa872'],
    [1, '#71415c'],
  ] as const)
    sky.addColorStop(t, color);
  c.fillStyle = sky;
  c.fillRect(0, 0, 1920, 1080);
  halo(c, { x: 1350, y: 925 }, 890, '#ffae7e66');
  halo(c, { x: 310, y: 560 }, 680, '#4745aa40');
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 1920,
      y = rand() * 910,
      r = 0.25 + rand() ** 4 * 1.9;
    c.globalAlpha = (0.35 + 0.65 * rand()) * (1 - y / 1050);
    dot(c, { x, y }, r, '#fff5ef');
    if (r > 1.9) halo(c, { x, y }, 12, '#faddffa0');
  }
  c.globalAlpha = 1;
  const moon = { x: 1580, y: 225 };
  halo(c, moon, 138, '#ffc8c835');
  halo(c, moon, 62, '#fff2d54f');
  c.fillStyle = '#fff1d9';
  c.beginPath();
  c.arc(moon.x, moon.y, 32, -0.55, Math.PI + 0.55);
  c.bezierCurveTo(1551, 245, 1609, 245, moon.x + 27, moon.y - 17);
  c.fill();
  // Fractal mountain ridges get sharper toward the foreground.
  for (let i = 0; i < 6; i++) {
    const colors = ['#67476a', '#503859', '#352947', '#252039', '#171629', '#0c0d1b'];
    c.fillStyle = colors[i];
    const phase = Array.from({ length: 10 }, () => rand() * tau);
    for (let x = 0; x < 1920; x++) {
      const u = x / 1920;
      let y = 833 + i * 47 - (145 + i * 25) * Math.pow(Math.abs(u * 2 - 1), 1.55);
      for (let k = 0; k < 10; k++) y += Math.sin(u * 8.3 * 2 ** k + phase[k]) * 53 * 0.595 ** k;
      y = Math.floor(y);
      c.fillRect(x, y, 1, 1080 - y);
      if (i >= 3 && rand() < 0.35) {
        const h = (4 + rand() ** 3 * 52) * (i - 2) * 0.58 * (0.24 + Math.abs(u - 0.5) * 1.8);
        c.beginPath();
        c.moveTo(x, y - h);
        for (let k = 1; k < 14; k++) {
          const width = k * h * 0.014 * (0.7 + rand() * 0.55);
          c.lineTo(x + width, y - h + (k * h) / 12);
          c.lineTo(x + width * 0.44, y - h + (k * h) / 12);
        }
        for (let k = 13; k > 0; k--) {
          const width = k * h * 0.014 * (0.7 + rand() * 0.55);
          c.lineTo(x - width, y - h + (k * h) / 12);
          c.lineTo(x - width * 0.42, y - h + (k * h) / 12);
        }
        c.fill();
      }
    }
  }
  const vignette = c.createLinearGradient(0, 620, 0, 1080);
  vignette.addColorStop(0, '#08081700');
  vignette.addColorStop(1, '#080817a0');
  c.fillStyle = vignette;
  c.fillRect(0, 620, 1920, 460);
  const pixels = c.getImageData(0, 0, 1920, 1080);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const noise = rand() * 10 - 5;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += noise;
  }
  c.putImageData(pixels, 0, 0);
}

const links = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [5, 9, 10, 11, 12],
  [9, 13, 14, 15, 16],
  [13, 17, 18, 19, 20],
  [17, 0],
];
export function hand(c: Context, h: Hand) {
  c.save();
  c.strokeStyle = '#e6deffd0';
  c.shadowColor = '#231338b0';
  c.shadowBlur = 4;
  c.lineWidth = 2;
  c.beginPath();
  for (const chain of links) {
    for (const [j, i] of chain.entries()) {
      const p = h.p[i];
      if (j) c.lineTo(p.x, p.y);
      else c.moveTo(p.x, p.y);
    }
  }
  c.stroke();
  for (const p of h.p) dot(c, p, 3.5, '#ffffff');
  for (const i of [4, 8]) {
    halo(c, h.p[i], 26, h.pinch ? '#ffbd86dc' : '#ac8affdc');
    dot(c, h.p[i], 5.5, '#ffffff');
  }
  c.lineWidth = 2;
  c.strokeStyle = 'white';
  c.beginPath();
  const p = h.pinch ? h.tip : h.p[8];
  c.arc(p.x, p.y, h.pinch ? 16 : 10, 0, tau);
  c.stroke();
  c.restore();
}

export function drawString(
  c: Context,
  s: StringNote,
  now: number,
  options: {
    preview?: boolean;
    live: boolean;
    index?: number;
    small: boolean;
    grab?: Grab | null;
  },
) {
  const { preview = false, index = 0, live, small, grab } = options;
  const { a, b, color } = s,
    len = distance(a, b);
  if (len < 2) return;
  const age = (now - s.last) / 1000;
  const amplitude = preview ? 3 : age > 1.45 ? 0 : Math.exp(-3.6 * age) * s.force;
  const time = preview ? now / 430 : age * 6.2;
  // In the string's own coordinates pull its midpoint into the fist.
  let bendX = 0,
    bendY = 0;
  if (grab) {
    const mid = mix(a, b, 0.5);
    const dx = grab.point.x - mid.x,
      dy = grab.point.y - mid.y;
    const strength = 0.18 + 0.82 * grab.progress;
    bendX = ((dx * (b.x - a.x) + dy * (b.y - a.y)) * strength) / len;
    bendY = ((dy * (b.x - a.x) - dx * (b.y - a.y)) * strength) / len;
  }
  c.save();
  c.translate(a.x, a.y);
  c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  c.lineCap = 'round';
  c.shadowColor = color;
  // Pinned ends with velocity-driven, damped normal modes.
  const path = (phase: number) => {
    c.beginPath();
    c.moveTo(0, 0);
    for (let i = 1; i <= 90; i++) {
      let u = i / 90,
        y = 0;
      if (amplitude)
        for (let k = 1; k <= 5; k++) {
          y +=
            (Math.sin(Math.PI * k * u) *
              Math.sin(Math.PI * k * (s.hit ?? 0.5)) *
              Math.cos(time * tau * k + phase)) /
            k ** 1.65;
        }
      const pull = 1 - Math.abs(2 * u - 1);
      c.lineTo(u * len + bendX * pull, y * amplitude + bendY * pull);
    }
  };
  if (amplitude && !preview) {
    for (const phase of [-0.8, 0.8]) {
      path(phase);
      c.strokeStyle = color + '99';
      c.lineWidth = 1.5;
      c.stroke();
    }
  }
  path(0);
  c.shadowBlur = 24;
  c.strokeStyle = color + '66';
  c.lineWidth = 8;
  c.stroke();
  c.shadowBlur = 12;
  c.strokeStyle = color;
  c.lineWidth = live ? 5 : 4;
  c.stroke();
  c.shadowBlur = 4;
  c.strokeStyle = '#fff';
  c.lineWidth = live ? 2.5 : 1.65;
  c.stroke();
  for (const x of [0, len]) {
    const p = { x, y: 0 };
    halo(c, p, 31, color + '80');
    dot(c, p, 7, color);
    dot(c, p, 4.7, '#fff');
    c.beginPath();
    c.arc(x, 0, 12, 0, tau);
    c.strokeStyle = color + 'aa';
    c.lineWidth = 1.5;
    c.stroke();
  }
  c.restore();
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  c.shadowColor = '#0b0a17';
  c.shadowBlur = 6;
  c.font = (small ? 36 : 22) + 'px Mono,monospace';
  if (!live && !preview) {
    const left = a.x < b.x ? a : b,
      right = a.x < b.x ? b : a;
    c.fillStyle = '#fff';
    c.fillText(
      s.name,
      left.x > 85 ? left.x - (small ? 60 : 47) : left.x + 40,
      left.x > 85 ? left.y : left.y - 30,
    );
    if (index < 9 && !small && right.x < c.canvas.width - 70) {
      c.font = '17px Mono, monospace';
      c.fillStyle = '#18162788';
      c.strokeStyle = '#ffffff56';
      c.beginPath();
      c.roundRect(right.x + 29, right.y - 15, 30, 30, 7);
      c.fill();
      c.stroke();
      c.fillStyle = '#ffffffdc';
      c.fillText(String(index + 1), right.x + 44, right.y);
    }
  } else if (preview || age < 0.75) {
    const p = mix(a, b, 0.5);
    c.fillText(s.name, p.x, p.y - 40);
  }
  c.restore();
}

export function grabRing(c: Context, grab: Grab) {
  const { point, progress } = grab;
  c.save();
  halo(c, point, 100, '#cab7ff88');
  c.lineWidth = 5;
  c.strokeStyle = '#ffffff66';
  c.beginPath();
  c.arc(point.x, point.y, 48, 0, tau);
  c.stroke();
  c.shadowBlur = 15;
  c.shadowColor = '#b9a1ff';
  c.strokeStyle = 'white';
  c.beginPath();
  c.arc(point.x, point.y, 48, -tau / 4, tau * (progress - 0.25));
  c.stroke();
  c.restore();
}

export function createParticles() {
  let sparks: (Point & {
    t: number;
    vx: number;
    vy: number;
    r: number;
    color: string;
    life: number;
  })[] = [];
  let shock: { point: Point; now: number } | null = null;

  function shatter(strings: StringNote[], point: Point, now: number) {
    shock = { point, now };
    const n = Math.min(80, Math.floor(600 / strings.length));
    for (const s of strings) {
      for (let i = 0; i < n; i++) {
        const end = i % 2 ? s.a : s.b;
        const p = mix(point, end, Math.random() ** 2);
        sparks.push({
          ...p,
          t: now,
          vx: (p.x - point.x) * 0.9 + (Math.random() - 0.5) * 480,
          vy: (p.y - point.y) * 0.8 - Math.random() * 430,
          r: 1 + Math.random() * 3,
          color: i % 5 ? s.color : '#ffffff',
          life: 0.36 + Math.random() * 0.6,
        });
      }
    }
    sparks = sparks.slice(-650);
  }

  function burst(s: StringNote, now: number) {
    const p = mix(s.a, s.b, s.hit);
    for (let i = 0; i < 54; i++) {
      const angle = Math.random() * tau,
        v = 50 + Math.random() * 295;
      sparks.push({
        ...p,
        t: now,
        vx: Math.sin(angle) * v,
        vy: Math.cos(angle) * v - 50,
        r: Math.random() * 2.6 + 0.8,
        color: i % 2 ? s.color : '#ffffff',
        life: 0.24 + Math.random() * 0.56,
      });
    }
    sparks = sparks.slice(-650);
  }

  function draw(c: Context, now: number) {
    sparks = sparks.filter((p) => now - p.t < p.life * 1000);
    c.save();
    c.globalCompositeOperation = 'lighter';
    if (shock) {
      const u = clamp((now - shock.now) / 380, 0, 1);
      const p = shock.point;
      c.globalAlpha = (1 - u) ** 2;
      halo(c, p, 180, '#dbcbffff');
      c.strokeStyle = '#f2dfff';
      c.lineWidth = 6 * (1 - u);
      c.beginPath();
      c.arc(p.x, p.y, 45 + 240 * (1 - (1 - u) ** 2), 0, tau);
      c.stroke();
      if (u === 1) shock = null;
    }
    for (const p of sparks) {
      const t = (now - p.t) / 1000;
      c.globalAlpha = clamp(1 - t / p.life, 0, 1);
      dot(c, { x: p.x + p.vx * t, y: p.y + p.vy * t + 180 * t * t }, p.r, p.color);
    }
    c.restore();
  }

  return { shatter, burst, draw };
}
