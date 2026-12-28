/** Synthesizes phonics sounds that have no recording, mostly two-letter digraphs. */
import { playNoise, type Mixer } from "@aadhyaa/core";

interface SoundSpec {
  burst?: { frequency: number; level: number };
  hiss?: { frequency: number; focus: number; level: number };
  hum?: readonly [number, number, number];
  level?: number;
  seconds: number;
}

/**
 * `hum` holds the three formants that color a voiced sound. `hiss` is breath, and `burst` is the
 * initial click for sounds like `ch`.
 */
const SOUNDS: Record<string, SoundSpec> = {
  sh: { hiss: { frequency: 3200, focus: 1.5, level: 0.36 }, seconds: 0.52 },
  ch: { burst: { frequency: 2800, level: 0.42 }, hiss: { frequency: 3400, focus: 1.4, level: 0.34 }, seconds: 0.11 },
  th: { hiss: { frequency: 4200, focus: 0.6, level: 0.24 }, seconds: 0.48 },
  ng: { hum: [270, 1200, 2200], level: 0.5, seconds: 0.52 },
  ai: { hum: [510, 2100, 2900], level: 0.55, seconds: 0.44 },
  qu: { burst: { frequency: 1700, level: 0.5 }, hum: [310, 700, 2300], level: 0.55, seconds: 0.18 },
};
const BURST_SECONDS = 0.028;
const HUM_LEVELS = [1, 0.5, 0.22];

/** Plays `sound` into `output` and returns how many seconds it lasts, or 0 when not in `SOUNDS`. */
export function playLetterSound(
  { context, noise }: Pick<Mixer, "context" | "noise">,
  output: AudioNode,
  sound: string,
  { level = 1, stretch = 1 }: { level?: number; stretch?: number } = {},
): number {
  if (!context || !noise || !(sound in SOUNDS)) return 0;
  const { burst, hiss, hum, level: humLevel = 1, seconds } = SOUNDS[sound];
  const dur = seconds * stretch;
  const at = burst ? BURST_SECONDS : 0;
  if (burst) playNoise(context, noise, output, { ...burst, focus: 0.9, level: burst.level * level, dur: 0.038 });
  if (hiss) {
    playNoise(context, noise, output, { ...hiss, level: hiss.level * level, at, dur, attack: Math.min(0.05, dur * 0.25) });
  }
  if (hum) playHum(context, output, hum, { at, dur, level: humLevel * level });
  return at + dur;
}

function playHum(
  context: AudioContext,
  output: AudioNode,
  pitches: readonly [number, number, number],
  { at, dur, level }: { at: number; dur: number; level: number },
): void {
  const start = context.currentTime + at;
  const end = start + dur;
  const volume = context.createGain();
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(level, start + Math.min(0.03, dur * 0.25));
  volume.gain.setValueAtTime(level, start + dur * 0.58);
  volume.gain.linearRampToValueAtTime(0, end);
  volume.connect(output);
  const voice = context.createOscillator();
  voice.type = "sawtooth";
  voice.frequency.setValueAtTime(235, start);
  voice.frequency.linearRampToValueAtTime(205, end);
  const vibrato = context.createOscillator();
  vibrato.frequency.value = 5.2;
  const vibratoDepth = context.createGain();
  vibratoDepth.gain.value = 2.6;
  vibrato.connect(vibratoDepth).connect(voice.frequency);
  pitches.forEach((frequency, i) => {
    const band = context.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = frequency;
    band.Q.value = 7 + i * 3;
    const harmonicGain = context.createGain();
    harmonicGain.gain.value = HUM_LEVELS[i];
    voice.connect(band).connect(harmonicGain).connect(volume);
  });
  for (const oscillator of [voice, vibrato]) {
    oscillator.start(start);
    oscillator.stop(end);
  }
}
