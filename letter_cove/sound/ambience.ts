/** Ambient soundscape per world, with full oscillator and timer cleanup on switch or disposal. */
import { note, playTone, type Mixer, type ToneOptions } from "@aadhyaa/core";
import type { WorldId } from "../shared/worlds";

const FADE_SECONDS = 0.35;
const CLEANUP_DELAY_MS = Math.ceil(FADE_SECONDS * 4 * 1000);
// The music channel is quiet, so melodic notes are boosted before hitting it.
const NOTE_BOOST = 28;

interface WorldSound {
  context: AudioContext;
  channel: GainNode;
  noise: AudioBuffer;
  track: (source: AudioScheduledSourceNode) => void;
  play: (frequency: number, options?: ToneOptions) => void;
  repeat: (waitMs: () => number, action: () => void) => void;
}

interface ActiveWorld {
  world: WorldId;
  channel: GainNode;
  sources: AudioScheduledSourceNode[];
  timers: Set<ReturnType<typeof setTimeout>>;
  disposed: boolean;
}

export class Ambience {
  private readonly mixer: Mixer;
  private active: ActiveWorld | null = null;
  private readonly fading = new Set<{ handle: ActiveWorld; cleanupTimer: ReturnType<typeof setTimeout> }>();

  constructor(mixer: Mixer) {
    this.mixer = mixer;
  }

  /** Crossfades into `world` and stops/disconnects the previous world's loops and oscillators. */
  setWorld(world: WorldId): void {
    const { context, noise } = this.mixer;
    if (!context || !noise || this.active?.world === world) return;
    if (this.active) this.fadeOutAndStop(this.active);
    const next = this.build(world, context, noise);
    this.active = next;
    next.channel.gain.setValueAtTime(0, context.currentTime);
    next.channel.gain.setTargetAtTime(1, context.currentTime, FADE_SECONDS);
  }

  /** Stops active and fading ambient soundscapes while keeping the Ambience instance reusable. */
  stop(): void {
    if (this.active) {
      stopHandle(this.active);
      this.active = null;
    }
    for (const item of this.fading) {
      clearTimeout(item.cleanupTimer);
      stopHandle(item.handle);
    }
    this.fading.clear();
  }

  /** Immediately stops every active and fading world soundscape and cancels all timers. */
  dispose(): void {
    this.stop();
  }

  private fadeOutAndStop(handle: ActiveWorld): void {
    cancelTimers(handle);
    const context = this.mixer.context;
    if (!context) {
      stopHandle(handle);
      return;
    }
    handle.channel.gain.setTargetAtTime(0, context.currentTime, FADE_SECONDS);
    const entry = {
      handle,
      cleanupTimer: setTimeout(() => {
        this.fading.delete(entry);
        stopHandle(handle);
      }, CLEANUP_DELAY_MS),
    };
    this.fading.add(entry);
  }

  private build(world: WorldId, context: AudioContext, noise: AudioBuffer): ActiveWorld {
    const channel = context.createGain();
    channel.gain.value = 0;
    channel.connect(this.mixer.music);
    const notes = context.createGain();
    notes.gain.value = NOTE_BOOST;
    notes.connect(channel);
    const handle: ActiveWorld = {
      world,
      channel,
      sources: [],
      timers: new Set(),
      disposed: false,
    };
    BACKGROUNDS[world]({
      context,
      channel,
      noise,
      track: (source) => handle.sources.push(source),
      play: (frequency, options) => playTone(context, notes, frequency, options),
      repeat: (waitMs, action) => this.scheduleRepeat(handle, waitMs, action),
    });
    return handle;
  }

  private scheduleRepeat(handle: ActiveWorld, waitMs: () => number, action: () => void): void {
    if (handle.disposed) return;
    const timer = setTimeout(() => {
      handle.timers.delete(timer);
      if (handle.disposed) return;
      const isHidden = typeof document !== "undefined" && document.hidden;
      // Pause ambient chimes while the browser tab is backgrounded.
      if (this.active === handle && this.mixer.isOn("music") && !isHidden) action();
      this.scheduleRepeat(handle, waitMs, action);
    }, waitMs());
    handle.timers.add(timer);
  }
}

function cancelTimers(handle: ActiveWorld): void {
  handle.disposed = true;
  for (const timer of handle.timers) clearTimeout(timer);
  handle.timers.clear();
}

function stopHandle(handle: ActiveWorld): void {
  cancelTimers(handle);
  for (const source of handle.sources) {
    try {
      source.stop();
    } catch {
      // Source already stopped or context closed.
    }
    try {
      source.disconnect();
    } catch {
      // Already disconnected.
    }
  }
  handle.sources.length = 0;
  try {
    handle.channel.disconnect();
  } catch {
    // Already disconnected.
  }
}

const between = (low: number, high: number): number => low + Math.random() * (high - low);

function sway(sound: Pick<WorldSound, "context" | "track">, target: AudioParam, frequency: number, depth: number): void {
  const oscillator = sound.context.createOscillator();
  oscillator.frequency.value = frequency;
  const gain = sound.context.createGain();
  gain.gain.value = depth;
  oscillator.connect(gain).connect(target);
  oscillator.start();
  sound.track(oscillator);
}

interface WindOptions {
  type?: BiquadFilterType;
  frequency: number;
  focus: number;
  level: number;
}

function addWind(
  sound: Pick<WorldSound, "context" | "channel" | "noise" | "track">,
  { type = "lowpass", frequency, focus, level }: WindOptions,
): { volume: GainNode; filter: BiquadFilterNode } {
  const source = sound.context.createBufferSource();
  source.buffer = sound.noise;
  source.loop = true;
  const filter = sound.context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = focus;
  const volume = sound.context.createGain();
  volume.gain.value = level;
  source.connect(filter).connect(volume).connect(sound.channel);
  source.start(0, Math.random());
  sound.track(source);
  return { volume, filter };
}

function playMarimba(play: WorldSound["play"], step: number, level: number): void {
  play(note(step), { level });
  play(note(step) * 3.93, { dur: 0.15, level: level * 0.3 });
}

function reef(sound: WorldSound): void {
  const water = addWind(sound, { frequency: 280, focus: 0.9, level: 0.85 });
  sway(sound, water.volume.gain, 0.09, 0.35);
  sound.repeat(() => between(2400, 4200), () => {
    sound.play(between(420, 620), { dur: 0.09, level: 0.022, attack: 0.005, slide: between(1.28, 1.46) });
  });
}

function city(sound: WorldSound): void {
  addWind(sound, { type: "bandpass", frequency: 480, focus: 0.7, level: 0.32 });
  const distance = sound.context.createGain();
  distance.gain.value = 0.14;
  distance.connect(sound.channel);
  sway(sound, distance.gain, 0.0625, 0.12);
  const train = addWind({ ...sound, channel: distance }, { type: "bandpass", frequency: 650, focus: 1.2, level: 0.22 });
  sway(sound, train.volume.gain, 2.2, 0.18);
}

function village(sound: WorldSound): void {
  const breeze = addWind(sound, { frequency: 620, focus: 0.7, level: 0.28 });
  sway(sound, breeze.volume.gain, 0.1, 0.08);
  const hum = sound.context.createOscillator();
  hum.frequency.value = 130.81;
  const humGain = sound.context.createGain();
  humGain.gain.value = 0.43;
  hum.connect(humGain).connect(sound.channel);
  hum.start();
  sound.track(hum);
  sound.repeat(() => between(5000, 8000), () => {
    sound.play(1046.5, { dur: 0.11, level: 0.02, attack: 0.012 });
    sound.play(1318.51, { at: 0.14, dur: 0.14, level: 0.022, attack: 0.012 });
  });
}

function moon(sound: WorldSound): void {
  const filter = sound.context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 950;
  filter.Q.value = 0.9;
  const gain = sound.context.createGain();
  gain.gain.value = 0.11;
  filter.connect(gain).connect(sound.channel);
  sway(sound, filter.frequency, 0.08, 420);
  for (const [frequency, detune] of [[261.63, -4], [392, 3], [587.33, 6]] as const) {
    const oscillator = sound.context.createOscillator();
    oscillator.frequency.value = frequency;
    oscillator.detune.value = detune;
    oscillator.connect(filter);
    oscillator.start();
    sound.track(oscillator);
  }
  sound.repeat(() => between(3500, 6000), () => {
    sound.play(Math.random() < 0.5 ? 2093 : 1567.98, { dur: 0.55, level: 0.014, attack: 0.008 });
  });
}

function dinoValley(sound: WorldSound): void {
  const wind = addWind(sound, { frequency: 420, focus: 0.8, level: 0.32 });
  sway(sound, wind.volume.gain, 0.09, 0.08);
  sway(sound, wind.filter.frequency, 0.09, 140);
  const river = addWind(sound, { type: "bandpass", frequency: 900, focus: 0.8, level: 0.24 });
  sway(sound, river.volume.gain, 0.23, 0.09);
  const bass = [-5, -3, -1, 2];
  let beat = 0;
  sound.repeat(() => 2300, () => playMarimba(sound.play, bass[beat++ % bass.length], 0.02));
}

function sanctuary(sound: WorldSound): void {
  const waves = addWind(sound, { frequency: 520, focus: 0.7, level: 1 });
  sway(sound, waves.volume.gain, 0.11, 0.45);
  const lullaby = [0, 2, 4, 7, 5, 4, 2, 4, 0, 2, 5, 9, 7, 5, 4, 2];
  let beat = 0;
  sound.repeat(() => 1150, () => {
    const step = lullaby[beat % lullaby.length];
    playMarimba(sound.play, step, 0.032);
    if (beat % 4 === 0) sound.play(note(step - 5), { dur: 3.4, level: 0.028, type: "triangle" });
    beat++;
  });
}

const BACKGROUNDS: Record<WorldId, (sound: WorldSound) => void> = {
  reef,
  city,
  village,
  moon,
  dino: dinoValley,
  sanctuary,
};
