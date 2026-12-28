/** Tones and filtered noise primitives shared by procedural effects and world ambience. */

export interface ToneOptions {
  at?: number;
  dur?: number;
  level?: number;
  type?: OscillatorType;
  slide?: number;
  attack?: number;
  lowpass?: number;
  room?: AudioNode | null;
  wet?: number;
}

export interface NoiseOptions {
  frequency: number;
  toFrequency?: number;
  focus: number;
  level: number;
  dur: number;
  at?: number;
  attack?: number;
}

/** Pentatonic scale where any two notes harmonize. `note(0)` is middle C. */
const SCALE = [0, 2, 4, 7, 9];

export function note(step: number): number {
  const octave = Math.floor(step / SCALE.length);
  const halfSteps = SCALE[step - octave * SCALE.length] + 12 * octave;
  return 261.63 * 2 ** (halfSteps / 12);
}

/** Plays one pitched tone into `output`, starting `at` seconds from now. */
export function playTone(
  context: AudioContext,
  output: AudioNode,
  frequency: number,
  {
    at = 0,
    dur = 0.7,
    level = 0.2,
    type = "sine",
    slide = 1,
    attack = 0.006,
    lowpass = 0,
    room = null,
    wet = 1,
  }: ToneOptions = {},
): void {
  const start = context.currentTime + at;
  const end = start + dur;
  const oscillator = context.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slide !== 1) oscillator.frequency.exponentialRampToValueAtTime(frequency * slide, start + dur * 0.65);
  const volume = context.createGain();
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(level, start + Math.min(attack, dur * 0.4));
  // Web Audio exponentialRampToValueAtTime rejects 0, so decay toward a sub-audible floor.
  volume.gain.exponentialRampToValueAtTime(0.0005, end);
  let source: AudioNode = oscillator;
  if (lowpass) {
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = lowpass;
    source = oscillator.connect(filter);
  }
  source.connect(volume).connect(output);
  if (room && wet > 0) {
    const send = context.createGain();
    send.gain.value = wet;
    volume.connect(send).connect(room);
  }
  oscillator.start(start);
  oscillator.stop(end + 0.05);
}

/** Plays a bandpass-filtered noise burst, optionally sweeping to `toFrequency`. */
export function playNoise(
  context: AudioContext,
  noise: AudioBuffer,
  output: AudioNode,
  { frequency, toFrequency, focus, level, dur, at = 0, attack = 0.002 }: NoiseOptions,
): AudioBufferSourceNode {
  const start = context.currentTime + at;
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const band = context.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.setValueAtTime(frequency, start);
  if (toFrequency !== undefined && toFrequency !== frequency) {
    band.frequency.exponentialRampToValueAtTime(toFrequency, start + dur);
  }
  band.Q.value = focus;
  const volume = context.createGain();
  const rise = Math.min(attack, Math.max(0.002, dur * 0.3));
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(level, start + rise);
  volume.gain.setTargetAtTime(0, start + Math.max(rise + 0.002, dur - Math.min(0.06, dur * 0.35)), 0.02);
  source.connect(band).connect(volume).connect(output);
  source.start(start, Math.random());
  source.stop(start + dur + 0.12);
  return source;
}
