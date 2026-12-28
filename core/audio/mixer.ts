/** Shared Web Audio mixer routing voice, effects, and ambient channels through a soft compressor. */
import { readStorageBool, writeStorageBool } from "../storage";

export type SoundKind = "voice" | "sfx" | "music";
export type SwitchName = SoundKind | "muted";
export type SoundSwitches = Record<SwitchName, boolean>;

export interface MixerOptions {
  storageKeys?: Partial<Record<SwitchName, string>>;
  initialSwitches?: Partial<SoundSwitches>;
}

const MUSIC_VOLUME = 0.035;
const MUSIC_VOLUME_WHILE_TALKING = 0.009;
const ROOM_SECONDS = 1.6;

export class Mixer {
  context: AudioContext | null = null;
  isTalking = false;
  switches: SoundSwitches;
  voice!: GainNode;
  sfx!: GainNode;
  music!: GainNode;
  noise: AudioBuffer | null = null;
  room: GainNode | null = null;
  private readonly storageKeys: Partial<Record<SwitchName, string>>;

  constructor(options: MixerOptions = {}) {
    this.storageKeys = options.storageKeys ?? {};
    const defaults: SoundSwitches = {
      voice: options.initialSwitches?.voice ?? true,
      sfx: options.initialSwitches?.sfx ?? true,
      music: options.initialSwitches?.music ?? true,
      muted: options.initialSwitches?.muted ?? false,
    };
    this.switches = {
      voice: this.readInitialSwitch("voice", defaults.voice),
      sfx: this.readInitialSwitch("sfx", defaults.sfx),
      music: this.readInitialSwitch("music", defaults.music),
      muted: this.readInitialSwitch("muted", defaults.muted),
    };
  }

  /** Lazily builds and unlocks the Web Audio graph on first tap, or resumes a suspended context. */
  unlock(): AudioContext | null {
    if (this.context) {
      this.resume();
      return this.context;
    }
    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return null;
    const context = new AudioCtx();
    this.context = context;
    if (typeof context.createGain !== "function") {
      // Minimal stub contexts in unit tests bypass the Web Audio mixer graph.
      this.voice = context.destination as unknown as GainNode;
      this.sfx = context.destination as unknown as GainNode;
      this.music = context.destination as unknown as GainNode;
      this.resume();
      return context;
    }
    const output = context.createGain();
    output.gain.value = 0.85;
    if (typeof context.createDynamicsCompressor === "function") {
      // Soft compressor prevents clipping when overlapping effects and narration play together.
      const compressor = context.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.ratio.value = 4;
      output.connect(compressor).connect(context.destination);
    } else {
      output.connect(context.destination);
    }
    this.voice = context.createGain();
    this.sfx = context.createGain();
    this.music = context.createGain();
    this.voice.gain.value = 0;
    this.sfx.gain.value = 0;
    this.music.gain.value = 0;
    for (const channel of [this.voice, this.sfx, this.music]) channel.connect(output);
    this.noise = makeNoise(context, 1, 2, () => 1);
    if (typeof context.createConvolver === "function") {
      this.room = context.createGain();
      this.room.gain.value = 0.16;
      const convolver = context.createConvolver();
      convolver.buffer = makeNoise(context, 2, ROOM_SECONDS, (progress) => (1 - progress) ** 3.2);
      this.room.connect(convolver).connect(this.sfx);
    }
    this.applyVolumes(0.02);
    // Play a 1-sample silent buffer and resume immediately for iPadOS Safari unlock.
    try {
      const silent = context.createBufferSource();
      silent.buffer = context.createBuffer(1, 1, 22050);
      silent.connect(output);
      silent.start(0);
    } catch {
      // Headless or restricted contexts may skip dummy playback.
    }
    this.resume();
    return context;
  }

  resume(): void {
    if (this.context && this.context.state !== "running") {
      this.context.resume?.().catch(() => {});
    }
  }

  /** Returns true once audio is unlocked and both master mute and channel switch allow playback. */
  isOn(kind: SoundKind): boolean {
    return this.context !== null && !this.switches.muted && this.switches[kind];
  }

  /** Toggles `voice`, `sfx`, `music`, or `muted` and persists if a storage key was configured. */
  setSwitch(name: SwitchName, isOn: boolean): void {
    this.switches[name] = isOn;
    const key = this.storageKeys[name];
    if (key) writeStorageBool(key, isOn);
    if (this.context) this.applyVolumes(0.03);
  }

  /** Ducks ambient music while speech is active. */
  setTalking(isTalking: boolean): void {
    if (isTalking === this.isTalking) return;
    this.isTalking = isTalking;
    if (this.context) this.applyVolumes(isTalking ? 0.028 : 0.085);
  }

  /** Smoothly ramps channel gains over `seconds` to avoid audible clicks on toggle or ducking. */
  applyVolumes(seconds: number): void {
    if (!this.context || typeof this.voice?.gain?.setTargetAtTime !== "function") return;
    const now = this.context.currentTime;
    const music = this.isTalking ? MUSIC_VOLUME_WHILE_TALKING : MUSIC_VOLUME;
    this.voice.gain.setTargetAtTime(this.isOn("voice") ? 1 : 0, now, seconds);
    this.sfx.gain.setTargetAtTime(this.isOn("sfx") ? 1 : 0, now, seconds);
    this.music.gain.setTargetAtTime(this.isOn("music") ? music : 0, now, seconds);
  }

  private readInitialSwitch(name: SwitchName, fallback: boolean): boolean {
    const key = this.storageKeys[name];
    return key ? readStorageBool(key, fallback) : fallback;
  }
}

function getAudioContextCtor(): typeof AudioContext | undefined {
  const scope = (typeof window !== "undefined" ? window : globalThis) as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return scope.AudioContext ?? scope.webkitAudioContext;
}

/** Generates random noise shaped over its duration by `volumeAt`. */
function makeNoise(
  context: AudioContext,
  channels: number,
  seconds: number,
  volumeAt: (progress: number) => number,
): AudioBuffer {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(channels, length, context.sampleRate);
  for (let channel = 0; channel < channels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * volumeAt(i / length);
  }
  return buffer;
}
