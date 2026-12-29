import { recordingAudio } from './audio';

// Capture just the instrument and its audio, without any browser controls.
export type LogEntry = { action: string; detail: string; color: string };
export function recordStage(
  source: HTMLVideoElement | HTMLCanvasElement,
  overlay: HTMLCanvasElement,
  getLog: () => LogEntry[],
  onStop: (ok: boolean) => void,
) {
  const buffer = document.createElement('canvas');
  // Keep the recording in its initial orientation. Fit the entire stage
  // if the player rotates the device in the middle of a take.
  const ratio = overlay.width / overlay.height;
  const long = Math.min(1280, Math.sqrt(1280 * 720 * Math.max(ratio, 1 / ratio)));
  const width = (buffer.width = 2 * Math.round((long * Math.min(1, ratio)) / 2));
  const height = (buffer.height = 2 * Math.round((long * Math.min(1, 1 / ratio)) / 2));
  const c = buffer.getContext('2d')!;
  const camera = source instanceof HTMLVideoElement;
  function paint() {
    const rw = camera ? source.videoWidth : source.width,
      rh = camera ? source.videoHeight : source.height;
    if (!rw || !rh) return;
    const fit = Math.min(width / overlay.width, height / overlay.height);
    const w = overlay.width * fit,
      h = overlay.height * fit;
    const scale = Math.max(w / rw, h / rh);
    c.fillStyle = '#06060c';
    c.fillRect(0, 0, width, height);
    c.save();
    c.translate((width - w) / 2, (height - h) / 2);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.save();
    c.translate(w / 2, h / 2);
    if (camera) c.scale(-1, 1);
    c.drawImage(source, (-rw * scale) / 2, (-rh * scale) / 2, rw * scale, rh * scale);
    c.restore();
    c.drawImage(overlay, 0, 0, w, h);
    const rows = getLog();
    if (camera && rows.length) {
      c.translate(w - 290, h - 42 - rows.length * 20);
      c.fillStyle = '#080912d9';
      c.fillRect(0, 0, 290, 42 + rows.length * 20);
      c.fillStyle = '#c7b6ff';
      c.font = '13px Mono,monospace';
      c.fillText('STRING EVENTS', 16, 21);
      rows.forEach((row, i) => {
        c.fillStyle = row.color;
        c.fillText(row.action, 16, 42 + 20 * i);
        c.fillText(row.detail, 160, 42 + 20 * i);
      });
    }
    c.restore();
  }
  paint();
  const stream = buffer.captureStream(30);
  const audio = recordingAudio();
  stream.addTrack(audio.track);
  const chunks: Blob[] = [];
  let recorder: MediaRecorder,
    stopped = false;
  function cleanup() {
    stream.getTracks().forEach((t) => t.stop());
    audio.disconnect();
  }
  try {
    const mimeType = [
      'video/mp4;codecs=avc1.42E01F,mp4a.40.2',
      'video/webm;codecs=vp8,opus',
      'video/mp4',
      'video/webm',
    ].find((type) => MediaRecorder.isTypeSupported(type));
    recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: 6500000,
    });
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onstop = () => {
      cleanup();
      if (!chunks.length) {
        onStop(false);
        return;
      }
      const type = chunks[0].type || recorder.mimeType;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob(chunks, { type }));
      link.download = 'Airstrings-' + Date.now() + (type.includes('mp4') ? '.mp4' : '.webm');
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      onStop(true);
    };
    recorder.start(1000);
  } catch (error) {
    cleanup();
    throw error;
  }
  const start = performance.now();
  return {
    paint,
    start,
    stop() {
      if (!stopped && recorder.state !== 'inactive') recorder.stop();
      stopped = true;
    },
  };
}
