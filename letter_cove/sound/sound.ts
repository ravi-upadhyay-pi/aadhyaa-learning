/** Coordinates Letter Cove's mixer, procedural effects, world ambience, and voice queue. */
import { Effects, Mixer, type SoundSwitches, type SwitchName } from "@aadhyaa/core";
import type { WorldId } from "../shared/worlds";
import { Ambience } from "./ambience";
import { Voice } from "./voice";

export type { SoundSwitches, SwitchName };

export interface SoundOptions {
  mixer?: Mixer;
  effects?: Effects;
  assetBase?: string;
}

// Legacy standalone storage keys used when Sound manages its own Mixer outside the unified app.
const SWITCH_STORAGE_KEYS: Record<SwitchName, string> = {
  voice: "lc_voice",
  sfx: "lc_sfx",
  music: "lc_music",
  muted: "lc_mute",
};

export class Sound {
  readonly mixer: Mixer;
  readonly effects: Effects;
  readonly ambience: Ambience;
  readonly voice: Voice;

  constructor(options: SoundOptions = {}) {
    this.mixer = options.mixer ?? new Mixer({ storageKeys: SWITCH_STORAGE_KEYS });
    this.effects = options.effects ?? new Effects(this.mixer);
    this.ambience = new Ambience(this.mixer);
    this.voice = new Voice(this.mixer, { assetBase: options.assetBase });
  }

  get isUnlocked(): boolean {
    return this.mixer.context !== null;
  }

  /** Call from a user gesture to unlock Web Audio (or resume after sleep) and warm up speech. */
  unlock(): void {
    this.mixer.unlock();
    this.voice.warmup();
  }

  get switches(): SoundSwitches {
    return this.mixer.switches;
  }

  /** Toggles `voice`, `sfx`, `music`, or `muted` and stops active speech if voice turns off. */
  setSwitch(name: SwitchName, isOn: boolean): void {
    this.mixer.setSwitch(name, isOn);
    if (!this.mixer.isOn("voice")) this.voice.stop();
  }

  /** Switches background ambience to `world`. */
  update(world: WorldId): void {
    if (!this.isUnlocked) return;
    this.ambience.setWorld(world);
  }

  /** Stops active speech and disposes all ambient soundscape timers and nodes. */
  dispose(): void {
    this.voice.stop();
    this.ambience.dispose();
  }
}
