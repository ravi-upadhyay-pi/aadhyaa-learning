/** Everything the game can be heard doing. */
import { Ambience } from './ambience.ts';
import { Effects } from './effects.ts';
import { Mixer, type SoundSwitches, type SwitchName } from './mixer.ts';
import { Voice } from './voice.ts';

export class Sound {
  mixer: Mixer;
  effects: Effects;
  ambience: Ambience;
  voice: Voice;

  constructor() {
    this.mixer = new Mixer();
    this.effects = new Effects(this.mixer);
    this.ambience = new Ambience(this.mixer);
    this.voice = new Voice(this.mixer);
  }

  get isUnlocked(): boolean {
    return this.mixer.context !== null;
  }

  /** Call this from a tap, because browsers do not allow sound before one (and suspend after sleep). */
  unlock(): void {
    if (!this.isUnlocked) {
      this.mixer.unlock();
      this.voice.unlock();
    } else {
      this.mixer.resume();
    }
    this.voice.warmup();
  }

  get switches(): SoundSwitches {
    return this.mixer.switches;
  }

  /** `name` is `voice`, `sfx`, `music`, or `muted`. */
  setSwitch(name: SwitchName, isOn: boolean): void {
    this.mixer.setSwitch(name, isOn);
    if (!this.mixer.isOn('voice')) this.voice.stop();
  }

  /** Follows the game: the background sound of its world, and quieter music while someone talks. */
  update(world: number): void {
    if (!this.isUnlocked) return;
    this.ambience.setWorld(world);
    this.mixer.setTalking(this.voice.isBusy);
  }
}
