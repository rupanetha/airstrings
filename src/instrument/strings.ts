export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type StringNote = {
  a: Point;
  b: Point;
  frequency: number;
  color: string;
  name: string;
  last: number;
  hit: number;
  force: number;
};

export const MIN_LENGTH = 110;
export const MAX_STRINGS = 16;
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const mix = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

const pentatonic = [
  { step: 0, name: 'C', color: '#ffaca0' },
  { step: 2, name: 'D', color: '#ffcf85' },
  { step: 4, name: 'E', color: '#72ffe1' },
  { step: 7, name: 'G', color: '#8bccff' },
  { step: 9, name: 'A', color: '#cf9aff' },
];
const C4_LENGTH = 930;

// The playable range runs from C3 to C6. Halving a length raises it one octave.
const tuning = [-1, 0, 1, 2]
  .flatMap((octave) =>
    pentatonic.map(({ step, name, color }) => ({
      offset: octave * 12 + step,
      name: name + (4 + octave),
      color,
      frequency: 440 * 2 ** ((octave * 12 + step - 9) / 12),
    })),
  )
  .filter((note) => note.offset <= 24);

export function pitch(length: number) {
  const target = 12 * Math.log2(C4_LENGTH / Math.max(1, length));
  const { name, frequency, color } = tuning.reduce((best, note) =>
    Math.abs(note.offset - target) < Math.abs(best.offset - target) ? note : best,
  );
  return { name, frequency, color };
}

export function string(a: Point, b: Point): StringNote {
  return { a, b, ...pitch(distance(a, b)), last: -Infinity, hit: 0.5, force: 0 };
}

export function preset() {
  return [7, 4, 2, 0, -3].map((step, index) => {
    const half = (C4_LENGTH / 2) * 2 ** (-step / 12);
    const y = 181 + 130 * index;
    const slope = half * 0.096;
    return string({ x: 800 - half, y: y + slope }, { x: 800 + half, y: y - slope });
  });
}

export function starter({ width, height }: Size) {
  const strings = preset();
  for (const note of strings) {
    for (const point of [note.a, note.b]) {
      point.x *= width / 1600;
      point.y = height * (0.485 + (point.y / 900 - 0.5) * 0.73);
    }
  }
  return strings;
}

// Project onto the string's axis. t is a fraction of its length, d is
// signed distance to the line, so a sign change means the finger crossed.
function project(point: Point, { a, b }: StringNote) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const x = point.x - a.x,
    y = point.y - a.y;
  const length = Math.hypot(dx, dy);
  return { t: (x * dx + y * dy) / (length * length), d: (dx * y - dy * x) / length };
}

export function nearestString(strings: StringNote[], point: Point, radius: number) {
  let closest: { note: StringNote; t: number } | undefined;
  for (const note of strings) {
    const { t } = project(point, note);
    const gap = distance(point, mix(note.a, note.b, clamp(t, 0, 1)));
    if (gap >= radius) continue;
    radius = gap;
    closest = { note, t };
  }
  return closest;
}

export function crossing(start: Point, end: Point, note: StringNote) {
  const from = project(start, note);
  const to = project(end, note);
  const sameSide = from.d < 0 === to.d < 0;
  if (sameSide) return;
  const t = from.t + ((to.t - from.t) * from.d) / (from.d - to.d);
  if (t < 0 || t > 1) return;
  return { t, speed: Math.abs(from.d - to.d), sign: Math.sign(to.d) };
}

export class Layout {
  size: Size = { width: 1600, height: 900 };
  strings: StringNote[];
  private history: StringNote[][] = [];
  constructor(withPreset = false) {
    this.strings = withPreset ? starter(this.size) : [];
  }

  get canUndo() {
    return this.history.length > 0;
  }

  replace(next: StringNote[]) {
    this.history.push(this.strings);
    if (this.history.length > 50) this.history.shift();
    this.strings = next;
  }

  undo() {
    this.strings = this.history.pop() ?? this.strings;
  }

  resize(size: Size) {
    if (this.size.width === size.width && this.size.height === size.height) return;
    // History shares string objects. Scale each only once and keep its pitch.
    const all = new Set([...this.strings, ...this.history.flat()]);
    for (const note of all) {
      for (const point of [note.a, note.b]) {
        point.x *= size.width / this.size.width;
        point.y *= size.height / this.size.height;
      }
    }
    this.size = size;
  }
}
