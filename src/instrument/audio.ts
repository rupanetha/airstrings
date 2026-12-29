// Each interaction excites a single string. Overtones fade faster than the fundamental.
let context: AudioContext;
let master: GainNode;
let limiter: DynamicsCompressorNode;
let volume = 0.68;
export function setVolume(v: number) {
  volume = v;
  if (master) master.gain.setTargetAtTime(v, context.currentTime, 0.015);
}
export function enable() {
  if (!context) {
    context = new AudioContext({ latencyHint: 'interactive' });
    master = context.createGain();
    master.gain.value = volume;
    limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.004;
    limiter.connect(master).connect(context.destination);
  }
  if (context.state === 'suspended') context.resume();
}
export function sound(frequency: number, position: number, strength: number, panPosition: number) {
  if (!context || !volume) return;
  const start = context.currentTime;
  const pan = context.createStereoPanner();
  pan.pan.value = (panPosition * 2 - 1) * 0.7;
  pan.connect(limiter);
  for (const [i, level] of [0.32, 0.126, 0.083, 0.054, 0.022, 0.018, 0.011, 0.008].entries()) {
    const k = i + 1;
    const osc = context.createOscillator(),
      gain = context.createGain();
    const peak = level * strength * (0.41 + 0.59 * Math.abs(Math.sin(position * k * Math.PI)));
    const f = frequency * k * Math.sqrt(1 + 0.00011 * k * k);
    const end = start + 2.7 / Math.pow(k, 0.74);
    osc.frequency.setValueAtTime(f * 1.003, start);
    osc.frequency.exponentialRampToValueAtTime(f, start + 0.06);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.00001, end);
    osc.connect(gain).connect(pan);
    osc.start(start);
    osc.stop(end + 0.01);
    if (i === 0) osc.onended = () => pan.disconnect();
  }
}
export function recordingAudio() {
  enable();
  const output = context.createMediaStreamDestination();
  master.connect(output);
  return { track: output.stream.getAudioTracks()[0], disconnect: () => master.disconnect(output) };
}
