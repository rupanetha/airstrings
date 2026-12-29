import { enable, sound } from './audio';
import { Gestures, mirrored } from './gestures';
import { createParticles, drawString, grabRing, hand, landscape } from './paint';
import { recordStage, type LogEntry } from './record';
import {
  clamp,
  crossing,
  distance,
  Layout,
  MAX_STRINGS,
  MIN_LENGTH,
  mix,
  nearestString,
  starter,
  string,
  type Point,
  type StringNote,
} from './strings';
import type { Camera } from '../useCamera';

export type Tool = 'play' | 'draw' | 'erase';
export type Preferences = { showHands: boolean; showLog: boolean };
export type StageView = {
  tool: Tool;
  hint: string;
  log: LogEntry[];
  canUndo: boolean;
  canClear: boolean;
  timer: string;
  saving: boolean;
};
type StageOptions = {
  canvas: HTMLCanvasElement;
  source: HTMLVideoElement | HTMLCanvasElement;
  layout: Layout;
  camera: Camera | null;
  preferences: Preferences;
  update: (view: StageView) => void;
  notify: (message: string) => void;
  onCameraError: () => void;
};

function cameraHint(tracker: Gestures, handCount: number, hasStrings: boolean, played: boolean) {
  if (tracker.grab && hasStrings) return 'Pull your fist down to clear';
  if (tracker.retry) return 'Release both pinches, then start closer together';
  if (tracker.pending) return 'Keep pinching and pull apart';
  if (tracker.draft) return 'Release to place the string';
  if (hasStrings) return played ? '' : 'Swipe across a string with your index finger';
  if (handCount < 2) return 'Show both hands to the camera';
  return 'Bring hands close, pinch, then pull apart';
}

// A session owns the frame loop. React only needs updates when a control,
// prompt or note changes, not every time the detector returns a new hand.
export function startSession(options: StageOptions) {
  const { canvas, source, camera, layout, notify } = options;
  const ctx = canvas.getContext('2d')!;
  const tracker = new Gestures();
  const particles = createParticles();
  const video = source instanceof HTMLVideoElement ? source : null;
  const coarsePointer = matchMedia('(pointer:coarse)');
  const listeners = new AbortController();
  const { signal } = listeners;
  let preferences = options.preferences;
  let tool: Tool = 'play';
  let drag: { start: Point; last: Point; id: number } | null = null;
  let played = false;
  let handCount = 0;
  let log: LogEntry[] = [];
  let recording: ReturnType<typeof recordStage> | null = null;
  let timer = '';
  let saving = false;
  let dirty = true;
  let animateUntil = 0;
  let frame = 0;

  function hint() {
    if (camera) return cameraHint(tracker, handCount, layout.strings.length > 0, played);
    if (drag) return '';
    if (tool === 'erase') return 'Tap a string to remove it';
    if (tool === 'draw') return 'Drag between two points to draw a string';
    return layout.strings.length
      ? 'Drag across the strings to play'
      : 'Select Draw to create a string';
  }

  let previousHint = '';
  function update() {
    dirty = true;
    previousHint = hint();
    options.update({
      tool,
      hint: previousHint,
      log,
      canUndo: layout.canUndo,
      canClear: layout.strings.length > 0,
      timer,
      saving,
    });
  }

  function report(action: string, note?: StringNote) {
    if (camera) {
      const detail = note
        ? note.name + ' · ' + Math.round(note.frequency) + ' Hz'
        : layout.strings.length + ' strings';
      log = [{ action, detail, color: note?.color ?? '#c1bace' }, ...log.slice(0, 5)];
    }
    update();
  }

  function cancelGesture() {
    drag = null;
    tracker.reset();
  }

  function select(next: Tool) {
    if (camera) return;
    tool = next;
    drag = null;
    update();
  }

  function clearStrings() {
    if (!layout.strings.length) return;
    layout.replace([]);
    played = false;
    report('Clear');
  }

  function reset() {
    cancelGesture();
    tool = 'play';
    layout.replace(starter(layout.size));
    report('Reset');
  }

  function undo() {
    if (!layout.canUndo) return;
    cancelGesture();
    layout.undo();
    report('Undo');
  }

  function pluck(note: StringNote, position = 0.5, force = 30, now = performance.now()) {
    note.last = now;
    note.hit = clamp(position, 0.1, 0.9);
    note.force = force;
    const pan = mix(note.a, note.b, position).x / layout.size.width;
    sound(note.frequency, note.hit, clamp(Math.abs(force) / 34, 0.4, 1.1), pan);
    particles.burst(note, now);
    animateUntil = now + 1500;
    report('Pluck', note);
  }

  function add(a: Point, b: Point) {
    if (distance(a, b) < MIN_LENGTH) return notify('Stretch a little farther');
    if (layout.strings.length >= MAX_STRINGS)
      return notify('16 strings reached. Erase one to draw another.');
    const note = string(a, b);
    layout.replace([...layout.strings, note]);
    report('Pin', note);
    pluck(note, 0.5, 19);
  }

  function sweep(a: Point, b: Point, now: number, fromCamera = false) {
    // Landmark jitter needs a longer cooldown than mouse or touch input.
    const cooldown = fromCamera ? 145 : 78;
    for (const note of layout.strings) {
      const hit = crossing(a, b, note);
      if (!hit || now - note.last < cooldown) continue;
      if (fromCamera && hit.speed < 3) continue;
      played = true;
      pluck(note, hit.t, hit.sign * clamp(16 + hit.speed * 0.64, 16, 59), now);
    }
  }

  function point(event: PointerEvent): Point {
    const rect = canvas.getBoundingClientRect();
    const { width, height } = layout.size;
    return {
      x: clamp(((event.clientX - rect.left) * width) / rect.width, 0, width),
      y: clamp(((event.clientY - rect.top) * height) / rect.height, 0, height),
    };
  }

  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (drag || event.button !== 0) return;
      enable();
      const start = point(event);
      const hit = nearestString(layout.strings, start, event.pointerType === 'touch' ? 48 : 23);
      if (tool === 'erase') {
        if (hit) {
          layout.replace(layout.strings.filter((note) => note !== hit.note));
          report('Erase', hit.note);
        }
        return;
      }
      if (tool === 'play' && hit) {
        played = true;
        pluck(hit.note, hit.t);
      }
      canvas.setPointerCapture(event.pointerId);
      drag = { start, last: start, id: event.pointerId };
      update();
    },
    { signal },
  );

  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (drag?.id !== event.pointerId) return;
      const next = point(event);
      if (tool === 'play') sweep(drag.last, next, performance.now());
      drag.last = next;
    },
    { signal },
  );

  canvas.addEventListener(
    'pointerup',
    (event) => {
      if (drag?.id !== event.pointerId) return;
      if (tool === 'draw') add(drag.start, point(event));
      else sweep(drag.last, point(event), performance.now());
      drag = null;
      update();
    },
    { signal },
  );
  canvas.addEventListener(
    'lostpointercapture',
    () => {
      drag = null;
      update();
    },
    { signal },
  );

  function toggleRecording() {
    if (saving) return;
    if (recording) {
      saving = true;
      recording.stop();
      recording = null;
      update();
      return;
    }
    try {
      recording = recordStage(
        source,
        canvas,
        () => (preferences.showLog ? log : []),
        (ok) => {
          if (signal.aborted) return;
          recording = null;
          saving = false;
          timer = '';
          if (!ok) notify('Recording failed. Try Chrome or Safari.');
          update();
        },
      );
      timer = '0:00';
      update();
    } catch {
      notify('Recording is unavailable in this browser.');
    }
  }

  let trackingPaused = false;
  let lastFrame = -1,
    lastTick = 0;
  function track(now: number) {
    if (!camera || !video || video.readyState < 2 || trackingPaused) return;
    if (lastFrame === video.currentTime || now - lastTick < 29) return;
    lastFrame = video.currentTime;
    lastTick = now;
    const { landmarks } = camera.detector.detectForVideo(video, now);
    const { width, height } = layout.size;
    const hands = landmarks.map((points) =>
      mirrored(points, video.videoWidth, video.videoHeight, width, height),
    );
    handCount = hands.length;
    for (const event of tracker.update(hands, now)) {
      switch (event.kind) {
        case 'add':
          add(event.a, event.b);
          break;
        case 'sweep':
          sweep(event.a, event.b, now, true);
          break;
        case 'clear':
          if (layout.strings.length) {
            particles.shatter(layout.strings, event.point, now);
            animateUntil = now + 1000;
            clearStrings();
          }
      }
    }
    if (previousHint !== hint()) update();
  }

  function paint(now: number) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const style = { live: !!camera, small: canvas.clientWidth < 680 || coarsePointer.matches };
    if (preferences.showHands) for (const pose of tracker.hands) hand(ctx, pose);
    layout.strings.forEach((note, index) =>
      drawString(ctx, note, now, { ...style, index, grab: tracker.grab }),
    );
    if (tracker.grab && layout.strings.length) grabRing(ctx, tracker.grab);
    if (tracker.draft) {
      const [a, b] = tracker.draft;
      drawString(ctx, string(a.pos, b.pos), now, { ...style, preview: true });
    }
    if (tool === 'draw' && drag)
      drawString(ctx, string(drag.start, drag.last), now, { ...style, preview: true });
    particles.draw(ctx, now);
  }

  function render(now: number) {
    if (camera) {
      try {
        track(now);
      } catch (error) {
        console.error(error);
        options.onCameraError();
        return;
      }
    }
    if (camera || recording || drag || dirty || now <= animateUntil) {
      paint(now);
      dirty = false;
    }
    if (recording) {
      recording.paint();
      const seconds = Math.max(0, Math.floor((now - recording.start) / 1000));
      const elapsed = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
      if (timer !== elapsed) {
        timer = elapsed;
        update();
      }
    }
    frame = requestAnimationFrame(render);
  }

  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const width = clamp(1440 * aspect, 960, 1600);
    layout.resize({ width, height: width / aspect });
    canvas.width = Math.round(width);
    canvas.height = Math.round(layout.size.height);
    cancelGesture();
    update();
  }

  if (camera && video) {
    video.srcObject = camera.stream;
    video.play().catch(() => {
      if (!signal.aborted) options.onCameraError();
    });
    report('Ready');
  } else if (source instanceof HTMLCanvasElement) {
    landscape(source.getContext('2d')!);
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.fonts.ready.then(() => {
    dirty = true;
  });
  frame = requestAnimationFrame(render);

  return {
    reset,
    undo,
    select,
    toggleRecording,
    notify,
    clear() {
      cancelGesture();
      clearStrings();
    },
    pauseTracking(paused: boolean) {
      trackingPaused = paused;
      if (paused) cancelGesture();
    },
    setPreferences(next: Preferences) {
      preferences = next;
      dirty = true;
    },
    playNote(index: number) {
      const note = layout.strings[index];
      if (note) {
        enable();
        pluck(note);
      }
    },
    dispose() {
      listeners.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      recording?.stop();
      if (video) video.srcObject = null;
    },
  };
}

export type Session = ReturnType<typeof startSession>;
