/** A quiet background sound for each world, faded from one to the next. */
import { type ToneOptions, note, playTone } from './instruments.ts';
import type { Mixer } from './mixer.ts';

const FADE_SECONDS = 0.35;
// The music volume is very low, so notes with a normal volume are made louder first.
const NOTE_BOOST = 28;

interface WorldSound {
  context: AudioContext;
  channel: GainNode;
  noise: AudioBuffer;
  play: (frequency: number, options?: ToneOptions) => void;
  repeat: (waitMs: () => number, action: () => void) => void;
}

export class Ambience {
  private mixer: Mixer;
  private world = -1;
  private channels = new Map<number, GainNode>();

  constructor(mixer: Mixer) {
    this.mixer = mixer;
  }

  /** `world` is one of `BIOME`. Call this once sound is unlocked. */
  setWorld(world: number): void {
    if (world === this.world) return;
    this.world = world;
    if (!this.channels.has(world)) this.channels.set(world, this.build(world));
    const now = this.mixer.context!.currentTime;
    for (const [id, channel] of this.channels) channel.gain.setTargetAtTime(id === world ? 1 : 0, now, FADE_SECONDS);
  }

  private build(world: number): GainNode {
    const { context, music, noise } = this.mixer;
    const activeContext = context!;
    const channel = new GainNode(activeContext, { gain: 0 });
    channel.connect(music);
    const notes = new GainNode(activeContext, { gain: NOTE_BOOST });
    notes.connect(channel);
    BACKGROUNDS[world]({
      context: activeContext,
      channel,
      noise,
      play: (frequency, options) => playTone(activeContext, notes, frequency, options),
      repeat: (waitMs, action) => this.repeat(world, waitMs, action),
    });
    return channel;
  }

  /** Runs `action` again and again while its world can be heard. `waitMs` gives each pause. */
  private repeat(world: number, waitMs: () => number, action: () => void): void {
    setTimeout(() => {
      if (world === this.world && this.mixer.isOn('music') && !document.hidden) action();
      this.repeat(world, waitMs, action);
    }, waitMs());
  }
}

const between = (low: number, high: number): number => low + Math.random() * (high - low);

/** Changes a volume or a pitch slowly up and down. */
function sway(context: AudioContext, target: AudioParam, frequency: number, depth: number): void {
  const oscillator = new OscillatorNode(context, { frequency });
  oscillator.connect(new GainNode(context, { gain: depth })).connect(target);
  oscillator.start();
}

interface WindOptions {
  type?: BiquadFilterType;
  frequency: number;
  focus: number;
  level: number;
}

/** Endless soft noise, like wind or water. Returns its volume and filter so they can sway. */
function addWind(
  { context, channel, noise }: Pick<WorldSound, 'context' | 'channel' | 'noise'>,
  { type = 'lowpass', frequency, focus, level }: WindOptions,
): { volume: GainNode; filter: BiquadFilterNode } {
  const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
  const filter = new BiquadFilterNode(context, { type, frequency, Q: focus });
  const volume = new GainNode(context, { gain: level });
  source.connect(filter).connect(volume).connect(channel);
  source.start(0, Math.random());
  return { volume, filter };
}

function playMarimba(play: WorldSound['play'], step: number, level: number): void {
  play(note(step), { level });
  play(note(step) * 3.93, { dur: 0.15, level: level * 0.3 });
}

function reef(sound: WorldSound): void {
  const water = addWind(sound, { frequency: 280, focus: 0.9, level: 0.85 });
  sway(sound.context, water.volume.gain, 0.09, 0.35);
  sound.repeat(() => between(2400, 4200), () => {
    sound.play(between(420, 620), { dur: 0.09, level: 0.022, attack: 0.005, slide: between(1.28, 1.46) });
  });
}

function city(sound: WorldSound): void {
  addWind(sound, { type: 'bandpass', frequency: 480, focus: 0.7, level: 0.32 });
  // A train far away: quick puffs that come closer and go.
  const { context, channel } = sound;
  const distance = new GainNode(context, { gain: 0.14 });
  distance.connect(channel);
  sway(context, distance.gain, 0.0625, 0.12);
  const train = addWind({ ...sound, channel: distance }, { type: 'bandpass', frequency: 650, focus: 1.2, level: 0.22 });
  sway(context, train.volume.gain, 2.2, 0.18);
}

function village(sound: WorldSound): void {
  const { context, channel } = sound;
  const breeze = addWind(sound, { frequency: 620, focus: 0.7, level: 0.28 });
  sway(context, breeze.volume.gain, 0.1, 0.08);
  const hum = new OscillatorNode(context, { frequency: 130.81 });
  hum.connect(new GainNode(context, { gain: 0.43 })).connect(channel);
  hum.start();
  sound.repeat(() => between(5000, 8000), () => {
    sound.play(1046.5, { dur: 0.11, level: 0.02, attack: 0.012 });
    sound.play(1318.51, { at: 0.14, dur: 0.14, level: 0.022, attack: 0.012 });
  });
}

function moon(sound: WorldSound): void {
  const { context, channel } = sound;
  const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 950, Q: 0.9 });
  filter.connect(new GainNode(context, { gain: 0.11 })).connect(channel);
  sway(context, filter.frequency, 0.08, 420);
  for (const [frequency, detune] of [[261.63, -4], [392, 3], [587.33, 6]] as const) {
    const oscillator = new OscillatorNode(context, { frequency, detune });
    oscillator.connect(filter);
    oscillator.start();
  }
  sound.repeat(() => between(3500, 6000), () => {
    sound.play(Math.random() < 0.5 ? 2093 : 1567.98, { dur: 0.55, level: 0.014, attack: 0.008 });
  });
}

function dinoValley(sound: WorldSound): void {
  const { context } = sound;
  const wind = addWind(sound, { frequency: 420, focus: 0.8, level: 0.32 });
  sway(context, wind.volume.gain, 0.09, 0.08);
  sway(context, wind.filter.frequency, 0.09, 140);
  const river = addWind(sound, { type: 'bandpass', frequency: 900, focus: 0.8, level: 0.24 });
  sway(context, river.volume.gain, 0.23, 0.09);
  const bass = [-5, -3, -1, 2];
  let beat = 0;
  sound.repeat(() => 2300, () => playMarimba(sound.play, bass[beat++ % bass.length], 0.02));
}

function sanctuary(sound: WorldSound): void {
  const waves = addWind(sound, { frequency: 520, focus: 0.7, level: 1 });
  sway(sound.context, waves.volume.gain, 0.11, 0.45);
  const lullaby = [0, 2, 4, 7, 5, 4, 2, 4, 0, 2, 5, 9, 7, 5, 4, 2];
  let beat = 0;
  sound.repeat(() => 1150, () => {
    const step = lullaby[beat % lullaby.length];
    playMarimba(sound.play, step, 0.032);
    if (beat % 4 === 0) sound.play(note(step - 5), { dur: 3.4, level: 0.028, type: 'triangle' });
    beat++;
  });
}

/** In the order of `BIOME`. */
const BACKGROUNDS: readonly ((sound: WorldSound) => void)[] = [reef, city, village, moon, dinoValley, sanctuary];
