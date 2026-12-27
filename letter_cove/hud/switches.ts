/** The switches for sounds and captions. They appear next to the game and in the settings. */
import { readSwitch, writeSwitch } from '../shared/storage.ts';
import { byId } from './page.ts';

export type SoundSwitchName = 'voice' | 'sfx' | 'music' | 'muted';
export type HudSwitchName = SoundSwitchName | 'captions';
export type HudSwitches = Record<HudSwitchName, boolean>;

const CAPTIONS_KEY = 'letter-cove-captions';

export class Switches {
  isOn: HudSwitches;
  private setSound: (name: SoundSwitchName, isOn: boolean) => void;

  /** `sounds` holds the sound switches, and `setSound(name, isOn)` changes one. */
  constructor(sounds: Record<SoundSwitchName, boolean>, setSound: (name: SoundSwitchName, isOn: boolean) => void) {
    this.isOn = { ...sounds, captions: readSwitch(CAPTIONS_KEY, false) };
    this.setSound = setSound;
    this.show();
  }

  toggle(name: HudSwitchName): void {
    this.isOn[name] = !this.isOn[name];
    if (name === 'captions') writeSwitch(CAPTIONS_KEY, this.isOn.captions);
    else this.setSound(name, this.isOn[name]);
    this.show();
  }

  private show(): void {
    for (const row of document.querySelectorAll<HTMLElement>('.audio-switch-row')) {
      const key = row.dataset.value as HudSwitchName | undefined;
      if (!key) continue;
      const isOn = this.isOn[key];
      row.setAttribute('aria-pressed', String(isOn));
      const pill = row.querySelector('.audio-switch-pill');
      if (pill) pill.textContent = isOn ? 'ON' : 'OFF';
    }
    byId('mute').setAttribute('aria-pressed', String(this.isOn.muted));
  }
}
