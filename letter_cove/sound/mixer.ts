/** Connects every sound to the speakers, with a volume for each kind of sound. */
import { readSwitch, writeSwitch } from '../shared/storage.ts';

export type SoundKind = 'voice' | 'sfx' | 'music';
export type SwitchName = SoundKind | 'muted';
export type SoundSwitches = Record<SwitchName, boolean>;

const SWITCHES: Record<SwitchName, string> = {
  voice: 'lc_voice', sfx: 'lc_sfx', music: 'lc_music', muted: 'lc_mute',
};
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
  noise!: AudioBuffer;
  room!: GainNode;

  constructor() {
    this.switches = {
      voice: readSwitch(SWITCHES.voice, true),
      sfx: readSwitch(SWITCHES.sfx, true),
      music: readSwitch(SWITCHES.music, true),
      muted: readSwitch(SWITCHES.muted, false),
    };
  }

  /** Browsers only allow sound after a tap, so nothing is built before the first one. */
  unlock(): void {
    const context = new AudioContext();
    this.context = context;
    const output = new GainNode(context, { gain: 0.85 });
    output.connect(new DynamicsCompressorNode(context, { threshold: -16, ratio: 4 })).connect(context.destination);
    this.voice = new GainNode(context, { gain: 0 });
    this.sfx = new GainNode(context, { gain: 0 });
    this.music = new GainNode(context, { gain: 0 });
    for (const channel of [this.voice, this.sfx, this.music]) channel.connect(output);

    this.noise = makeNoise(context, 1, 2, () => 1);
    this.room = new GainNode(context, { gain: 0.16 });
    const echo = makeNoise(context, 2, ROOM_SECONDS, (progress) => (1 - progress) ** 3.2);
    this.room.connect(new ConvolverNode(context, { buffer: echo })).connect(this.sfx);
    this.applyVolumes(0.02);

    // Play a 1-sample silent buffer and resume immediately for iPadOS Safari unlock.
    try {
      const silent = new AudioBufferSourceNode(context, { buffer: context.createBuffer(1, 1, 22050) });
      silent.connect(output);
      silent.start(0);
    } catch {
      // Headless or restricted contexts may skip dummy playback.
    }
    this.resume();
  }

  resume(): void {
    if (this.context && this.context.state !== 'running') {
      this.context.resume?.().catch(() => {});
    }
  }

  isOn(kind: SoundKind): boolean {
    return this.context !== null && !this.switches.muted && this.switches[kind];
  }

  /** `name` is `voice`, `sfx`, `music`, or `muted`. */
  setSwitch(name: SwitchName, isOn: boolean): void {
    this.switches[name] = isOn;
    writeSwitch(SWITCHES[name], isOn);
    if (this.context) this.applyVolumes(0.03);
  }

  /** The music steps back while someone talks. */
  setTalking(isTalking: boolean): void {
    if (isTalking === this.isTalking) return;
    this.isTalking = isTalking;
    if (this.context) this.applyVolumes(isTalking ? 0.028 : 0.085);
  }

  applyVolumes(seconds: number): void {
    if (!this.context) return;
    const context = this.context;
    const music = this.isTalking ? MUSIC_VOLUME_WHILE_TALKING : MUSIC_VOLUME;
    const fade = (channel: GainNode, volume: number): void => {
      channel.gain.setTargetAtTime(volume, context.currentTime, seconds);
    };
    fade(this.voice, this.isOn('voice') ? 1 : 0);
    fade(this.sfx, this.isOn('sfx') ? 1 : 0);
    fade(this.music, this.isOn('music') ? music : 0);
  }
}

/** Random noise, made louder or softer over its length by `volumeAt`. */
function makeNoise(context: AudioContext, channels: number, seconds: number, volumeAt: (progress: number) => number): AudioBuffer {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(channels, length, context.sampleRate);
  for (let channel = 0; channel < channels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * volumeAt(i / length);
  }
  return buffer;
}
