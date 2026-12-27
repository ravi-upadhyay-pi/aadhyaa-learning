/** Tones and noise, the parts that effects and background sounds are made of. */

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
  focus: number;
  level: number;
  dur: number;
  at?: number;
  attack?: number;
}

/** A scale on which any two notes sound good together. `note(0)` is middle C. */
const SCALE = [0, 2, 4, 7, 9];
export function note(step: number): number {
  const octave = Math.floor(step / SCALE.length);
  const halfSteps = SCALE[step - octave * SCALE.length] + 12 * octave;
  return 261.63 * 2 ** (halfSteps / 12);
}

/**
 * Plays one tone into `output`, starting `at` seconds from now.
 *
 * `slide` multiplies the pitch by the end of the tone. `lowpass` removes everything above it.
 * `room` is where the echo goes, and `wet` is how much of the tone goes there.
 */
export function playTone(
  context: AudioContext,
  output: AudioNode,
  frequency: number,
  {
    at = 0, dur = 0.7, level = 0.2, type = 'sine', slide = 1, attack = 0.006, lowpass = 0, room = null, wet = 1,
  }: ToneOptions = {},
): void {
  const start = context.currentTime + at;
  const end = start + dur;
  const oscillator = new OscillatorNode(context, { type, frequency });
  if (slide !== 1) oscillator.frequency.exponentialRampToValueAtTime(frequency * slide, start + dur * 0.65);

  const volume = new GainNode(context, { gain: 0 });
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(level, start + Math.min(attack, dur * 0.4));
  volume.gain.exponentialRampToValueAtTime(0.0005, end);

  const source: AudioNode = lowpass
    ? oscillator.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: lowpass }))
    : oscillator;
  source.connect(volume).connect(output);
  if (room && wet > 0) volume.connect(new GainNode(context, { gain: wet })).connect(room);
  oscillator.start(start);
  oscillator.stop(end + 0.05);
}

/** Plays a short burst of noise around one frequency. A higher `focus` sounds more like a tone. */
export function playNoise(
  context: AudioContext,
  noise: AudioBuffer,
  output: AudioNode,
  { frequency, focus, level, dur, at = 0, attack = 0.002 }: NoiseOptions,
): AudioBufferSourceNode {
  const start = context.currentTime + at;
  const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
  const band = new BiquadFilterNode(context, { type: 'bandpass', frequency, Q: focus });
  const volume = new GainNode(context, { gain: 0 });
  const rise = Math.min(attack, Math.max(0.002, dur * 0.3));
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(level, start + rise);
  volume.gain.setTargetAtTime(0, start + Math.max(rise + 0.002, dur - Math.min(0.06, dur * 0.35)), 0.02);
  source.connect(band).connect(volume).connect(output);
  source.start(start, Math.random());
  source.stop(start + dur + 0.12);
  return source;
}
