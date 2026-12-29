import { clamp, distance, mix, MIN_LENGTH, type Point } from './strings.ts';

export type Hand = {
  id: number;
  p: Point[];
  span: number;
  pinch: boolean;
  fist: boolean;
  tip: Point;
  center: Point;
  seen: number;
  openAt: number;
  from: Point | null;
};
export type Grab = {
  id: number;
  start: number;
  origin: Point;
  point: Point;
  travel: number;
  progress: number;
};
type Anchor = { id: number; pos: Point; fixed: boolean };
type Gesture = { kind: 'clear'; point: Point } | { kind: 'add' | 'sweep'; a: Point; b: Point };

// Match the mirrored, center-cropped video shown on the stage.
export function mirrored(points: Point[], w: number, h: number, width = 1600, height = 900) {
  const scale = Math.max(width / w, height / h);
  return points.map((p) => ({
    x: width / 2 + (0.5 - p.x) * w * scale,
    y: height / 2 + (p.y - 0.5) * h * scale,
  }));
}

function openPalm(p: Point[]) {
  const size = distance(p[0], p[9]);
  return (
    [8, 12, 16, 20].every((i) => distance(p[i], p[0]) > distance(p[i - 2], p[0]) + size * 0.23) &&
    distance(p[8], p[20]) > size * 0.65 &&
    distance(p[4], p[8]) > size * 0.66
  );
}

function closedFist(p: Point[], span: number) {
  // A curled fingertip lies back toward the wrist from its middle joint.
  // Require the index plus at least two others, allowing one occluded finger.
  const curled = (i: number) =>
    distance(p[i], p[0]) < distance(p[i - 2], p[0]) - 0.08 * span &&
    distance(p[i], p[0]) < 1.08 * span;
  return curled(8) && [12, 16, 20].filter(curled).length >= 2;
}

// Match wrists geometrically instead of trusting the detector's output order.
function match(points: Point[][], previous: Hand[]) {
  if (!points.length || !previous.length) return [];
  const d = (i: number, j: number) => distance(points[i][0], previous[j].p[0]);
  if (points.length === 2 && previous.length === 2)
    return d(0, 0) + d(1, 1) <= d(0, 1) + d(1, 0) ? previous : [previous[1], previous[0]];
  if (points.length === 2 && d(1, 0) < d(0, 0)) return [null, previous[0]];
  if (previous.length === 2 && d(0, 1) < d(0, 0)) return [previous[1]];
  return [previous[0]];
}

export class Gestures {
  hands: Hand[] = [];
  pending: { ids: number[]; target: number } | null = null;
  draft: Anchor[] | null = null;
  grab: Grab | null = null;
  retry = false;
  private lastSeen = 0;
  private coolUntil = 0;
  private nextID = 0;

  reset() {
    this.hands = [];
    this.pending = null;
    this.draft = null;
    this.grab = null;
    this.retry = false;
    this.coolUntil = 0;
    this.lastSeen = 0;
  }

  private beginPull(active: Hand[]) {
    // A failed start has to be released. Moving two already-pinched hands
    // together must not silently turn a wide start into a valid gesture.
    if (!this.hands.some((h) => h.pinch)) this.retry = false;
    if (
      this.pending &&
      !this.pending.ids.every((id) => this.hands.some((h) => h.id === id && h.pinch))
    ) {
      this.pending = null;
      this.retry = this.hands.some((h) => h.pinch);
    }
    if (this.retry || active.length !== 2 || !active.every((h) => h.pinch)) return;

    const [a, b] = active;
    const gap = distance(a.tip, b.tip);
    if (!this.pending) {
      // Use perceived palm size for a similar physical motion at different
      // camera distances. Freeze both thresholds for this pinch.
      const palm = (a.span + b.span) / 2;
      if (gap > clamp(1.25 * palm, 115, 220)) {
        this.retry = true;
        return;
      }
      this.pending = {
        ids: [a.id, b.id],
        target: Math.max(MIN_LENGTH, gap + clamp(0.8 * palm, 80, 145)),
      };
      return;
    }
    if (gap < this.pending.target) return;
    this.draft = this.pending.ids.map((id) => ({
      id,
      pos: active.find((h) => h.id === id)!.tip,
      fixed: false,
    }));
    this.pending = null;
  }
  private updateGrab(active: Hand[], now: number, events: Gesture[]) {
    if (this.pending || this.draft || this.retry || now < this.coolUntil) {
      this.grab = null;
      for (const h of active) h.openAt = -Infinity;
      return;
    }
    if (!this.grab) {
      const fist = active.find((h) => h.fist && now - h.openAt < 550);
      if (!fist) return;
      fist.openAt = -Infinity;
      this.grab = {
        id: fist.id,
        start: now,
        origin: fist.center,
        point: fist.center,
        travel: clamp(fist.span * 1.1, 100, 190),
        progress: 0,
      };
      return;
    }
    const g = this.grab;
    const hand = active.find((h) => h.id === g.id);
    if (!hand || !hand.fist || now - g.start > 900) {
      this.grab = null;
      return;
    }
    const dx = Math.abs(hand.center.x - g.origin.x);
    const dy = hand.center.y - g.origin.y;
    if (dx > g.travel * 0.85 || dy < -g.travel * 0.5) {
      this.grab = null;
      return;
    }
    g.point = hand.center;
    g.progress = clamp(dy / g.travel, 0, 1);
    if (g.progress === 1) {
      events.push({ kind: 'clear', point: g.point });
      this.grab = null;
      this.coolUntil = now + 250;
    }
  }
  private trackHands(points: Point[][], now: number): Hand[] {
    if (now - this.lastSeen > 220) {
      this.hands = [];
      this.pending = null;
      this.draft = null;
      this.grab = null;
    }
    const previous = match(points, this.hands);
    const active = points.map((raw, i) => {
      let old = previous[i];
      if (old && (distance(raw[0], old.p[0]) > 360 || now - old.seen > 220)) old = null;
      const p = raw.map((v, j) =>
        old ? mix(old.p[j], v, clamp(0.36 + distance(old.p[j], v) / 125, 0.36, 0.95)) : v,
      );
      const span = Math.max(distance(p[0], p[9]), distance(p[5], p[17]), 30);
      const fist = closedFist(p, span);
      const pinch = !fist && distance(p[4], p[8]) / span < (old?.pinch ? 0.44 : 0.29);
      const tip = mix(p[4], p[8], 0.5);
      return {
        p,
        span,
        fist,
        center: mix(p[0], p[9], 0.6),
        openAt: openPalm(p) ? now : (old?.openAt ?? -Infinity),
        pinch,
        tip,
        id: old?.id ?? this.nextID++,
        seen: now,
        from: old && !old.pinch && !old.fist && now - old.seen < 110 ? old.p[8] : null,
      };
    });
    this.hands = [
      ...active,
      ...this.hands.filter((h) => now - h.seen < 170 && !active.some((a) => a.id === h.id)),
    ].slice(0, 2);
    if (active.length) this.lastSeen = now;
    return active;
  }

  update(points: Point[][], now: number): Gesture[] {
    const events: Gesture[] = [];
    const active = this.trackHands(points, now);
    if (!this.draft) this.beginPull(active);
    this.updateGrab(active, now, events);
    if (this.draft) {
      this.updateAnchors(this.draft, active, now, events);
      return events;
    }
    if (this.grab || now < this.coolUntil) return events;
    for (const hand of active) {
      if (hand.fist || hand.pinch || !hand.from) continue;
      const tip = hand.p[8];
      if (distance(hand.from, tip) < 340) events.push({ kind: 'sweep', a: hand.from, b: tip });
    }
    return events;
  }

  private updateAnchors(anchors: Anchor[], active: Hand[], now: number, events: Gesture[]) {
    for (const anchor of anchors) {
      const h = active.find((h) => h.id === anchor.id);
      if (!h || anchor.fixed) continue;
      if (h.pinch) anchor.pos = h.tip;
      else anchor.fixed = true;
    }
    const [a, b] = anchors.map((v) => v.pos);
    if (anchors.some((v) => !this.hands.some((h) => h.id === v.id) && !v.fixed)) {
      this.draft = null; // a tracking loss should never create a phantom string
    } else if (anchors.every((v) => v.fixed)) {
      if (distance(a, b) >= MIN_LENGTH) events.push({ kind: 'add', a, b });
      this.draft = null;
      this.coolUntil = now + 175;
    }
  }
}
