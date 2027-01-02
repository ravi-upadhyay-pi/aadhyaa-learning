/** Shared procedural sound effects and foley for Letter Cove and Storytime Theater. */
import { type NoiseOptions, type ToneOptions, note, playNoise, playTone } from "./instruments";
import type { Mixer } from "./mixer";

export class Effects {
  private readonly mixer: Mixer;

  constructor(mixer: Mixer) {
    this.mixer = mixer;
  }

  tone(frequency: number, options?: ToneOptions): void {
    const { context, sfx, room } = this.mixer;
    if (context && typeof context.createOscillator === "function" && this.mixer.isOn("sfx")) {
      playTone(context, sfx, frequency, { room, ...options });
    }
  }

  noise(options: NoiseOptions): void {
    const { context, noise, sfx } = this.mixer;
    if (context && noise && typeof context.createBufferSource === "function" && this.mixer.isOn("sfx")) {
      playNoise(context, noise, sfx, options);
    }
  }

  // ---- melodic instruments --------------------------------------------------

  marimba(step: number, at = 0, level = 0.22): void {
    const frequency = note(step);
    this.tone(frequency, { at, level });
    this.tone(frequency * 3.93, { at, dur: 0.15, level: level * 0.3 });
    this.tone(frequency * 9.2, { at, dur: 0.045, level: level * 0.1 });
  }

  /** Plays `count` harp notes ascending from pentatonic `from`. */
  harp(from: number, count: number, spacing = 0.055): void {
    for (let i = 0; i < count; i++) {
      this.tone(note(from + i), { at: i * spacing, dur: 1.3, level: 0.075, type: "triangle" });
    }
  }

  fanfare(): void {
    [0, 2, 4, 5, 7, 9].forEach((step, i) => this.marimba(step, i * 0.08));
    this.harp(5, 11, 0.05);
    for (const step of [5, 7, 9]) this.tone(note(step), { at: 0.5, dur: 1.8, level: 0.07, type: "triangle" });
  }

  /** Bright ascending chime celebrating an adaptive tier promotion. */
  levelUp(): void {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
      this.tone(freq, { at: i * 0.075, dur: 0.34, level: 0.13, attack: 0.008, type: "triangle", wet: 0.55 });
    });
    this.harp(7, 6, 0.045);
  }

  chimeWarm(): void {
    this.tone(523.25, { dur: 0.24, level: 0.11, attack: 0.015 });
    this.tone(659.25, { at: 0.1, dur: 0.28, level: 0.11, attack: 0.015 });
  }

  // ---- taps & feedback ------------------------------------------------------

  tapPop(): void {
    this.tone(340, { dur: 0.055, level: 0.14, attack: 0.003, slide: 1.53, wet: 0.25 });
    this.noise({ frequency: 1800, focus: 3, level: 0.08, dur: 0.018 });
  }

  bubblePop(step: number): void {
    const start = 360 + (step % 5) * 24;
    const end = 980 + (step % 5) * 40;
    this.tone(start, { dur: 0.065, level: 0.15, attack: 0.003, slide: end / start, wet: 0.6 });
  }

  /** Two soft wooden knocks for a gentle wrong-answer cue. */
  softBonk(): void {
    this.tone(260, { dur: 0.08, level: 0.16, attack: 0.004, type: "triangle", lowpass: 680, wet: 0.2 });
    this.tone(215, { at: 0.09, dur: 0.11, level: 0.14, attack: 0.004, type: "triangle", lowpass: 600, wet: 0.2 });
    this.tone(140, { dur: 0.04, level: 0.06, attack: 0.003, slide: 0.68, lowpass: 450, wet: 0 });
  }

  woodTap(): void {
    this.tone(240, { dur: 0.065, level: 0.11, type: "triangle" });
  }

  clack(): void {
    this.noise({ frequency: 1500, focus: 2.5, level: 0.34, dur: 0.038 });
    this.tone(330, { dur: 0.09, level: 0.24 });
    this.tone(742, { dur: 0.055, level: 0.11 });
  }

  // ---- world & theater foley ------------------------------------------------

  splash(power = 1): void {
    this.noise({ frequency: 1100, focus: 0.6, level: 0.16 * power, dur: 0.26, attack: 0.012 });
    this.noise({ frequency: 2900, focus: 0.5, level: 0.1 * power, at: 0.05, dur: 0.32, attack: 0.03 });
    this.tone(420, { dur: 0.15, level: 0.09 * power, slide: 2.1 });
  }

  splat(): void {
    this.noise({ frequency: 400, toFrequency: 1200, focus: 1.2, level: 0.18, dur: 0.16, attack: 0.018 });
    this.tone(180, { dur: 0.15, level: 0.12, type: "triangle", slide: 95 / 180, attack: 0.012 });
  }

  curtainSwoosh(): void {
    this.noise({ frequency: 480, toFrequency: 1400, focus: 1.2, level: 0.14, dur: 0.36, attack: 0.02 });
  }

  cardboardFlip(): void {
    this.noise({ frequency: 900, toFrequency: 2400, focus: 1.2, level: 0.12, dur: 0.08, attack: 0.015 });
    this.tone(320, { dur: 0.07, level: 0.08, type: "triangle", slide: 190 / 320, attack: 0.01 });
  }

  crankRewind(): void {
    for (let i = 0; i < 5; i++) {
      const from = 260 + i * 45;
      this.tone(from, { at: i * 0.09, dur: 0.055, level: 0.06, type: "square", slide: (320 + i * 50) / from, attack: 0.01 });
    }
  }

  puppetHop(): void {
    this.tone(340, { dur: 0.14, level: 0.12, slide: 580 / 340, attack: 0.015 });
  }

  applauseClap(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.tone(freq, { at: i * 0.09, dur: 0.34, level: 0.1, type: "triangle", attack: 0.015 });
    });
    for (let i = 0; i < 6; i++) {
      this.noise({ frequency: 1100, toFrequency: 2600, focus: 1.2, level: 0.07, dur: 0.05, at: 0.18 + i * 0.1, attack: 0.012 });
    }
  }

  whistle(): void {
    for (const [at, dur] of [[0, 0.17], [0.22, 0.3]] as const) {
      this.tone(587.33, { at, dur, level: 0.14, type: "triangle" });
      this.tone(739.99, { at, dur, level: 0.11 });
      this.tone(880, { at, dur, level: 0.07 });
      this.noise({ frequency: 2200, focus: 1.8, level: 0.05, at, dur: dur * 0.75, attack: 0.012 });
    }
  }

  eggCrack(): void {
    this.noise({ frequency: 3200, focus: 2.2, level: 0.18, dur: 0.03 });
    this.harp(4, 8, 0.035);
  }

  starCollect(): void {
    this.tone(1318.51, { dur: 0.28, level: 0.14, attack: 0.004, wet: 0.7 });
    this.tone(2637.02, { dur: 0.12, level: 0.03, attack: 0.003, wet: 0.5 });
    this.tone(1567.98, { at: 0.065, dur: 0.45, level: 0.16, attack: 0.004, wet: 0.85 });
    this.tone(3135.96, { at: 0.065, dur: 0.18, level: 0.035, attack: 0.003, wet: 0.6 });
  }

  pageTurn(): void {
    this.noise({ frequency: 1800, focus: 1.2, level: 0.1, dur: 0.18, attack: 0.012 });
    this.harp(5, 3, 0.04);
  }

  waterRipple(): void {
    this.tone(520, { dur: 0.14, level: 0.1, slide: 1.35, attack: 0.006, wet: 0.65 });
    this.tone(780, { at: 0.08, dur: 0.22, level: 0.075, slide: 1.18, attack: 0.01, wet: 0.8 });
    this.noise({ frequency: 1600, toFrequency: 900, focus: 1.6, level: 0.055, dur: 0.22, attack: 0.012 });
  }

  windWhoosh(step = 0): void {
    const scale = 2 ** ((step % 5) / 8);
    this.noise({ frequency: 340 * scale, toFrequency: 1250 * scale, focus: 1.1, level: 0.12, dur: 0.42, attack: 0.05 });
    this.noise({ frequency: 1100 * scale, toFrequency: 520 * scale, focus: 1.3, level: 0.07, dur: 0.36, at: 0.14, attack: 0.04 });
    this.tone(440 * scale, { at: 0.06, dur: 0.28, level: 0.045, type: "triangle", slide: 1.25, wet: 0.6 });
  }

  starBell(step = 0): void {
    const frequency = note(step + 5);
    this.tone(frequency, { dur: 0.68, level: 0.11, attack: 0.004, wet: 0.85 });
    this.tone(frequency * 2.0, { dur: 0.34, level: 0.045, attack: 0.003, wet: 0.7 });
    this.tone(frequency * 3.0, { dur: 0.18, level: 0.02, attack: 0.002, wet: 0.5 });
  }

  doughBoing(step = 0): void {
    const scale = 2 ** ((step % 5) / 6);
    this.tone(175 * scale, { dur: 0.26, level: 0.15, type: "triangle", slide: 1.55, attack: 0.01, lowpass: 720, wet: 0.35 });
    this.tone(255 * scale, { at: 0.1, dur: 0.22, level: 0.1, type: "sine", slide: 0.78, attack: 0.012, wet: 0.3 });
  }

  paperRustle(): void {
    this.noise({ frequency: 2100, toFrequency: 3100, focus: 1.4, level: 0.08, dur: 0.11, attack: 0.01 });
    this.noise({ frequency: 1500, toFrequency: 2600, focus: 1.6, level: 0.065, dur: 0.1, at: 0.08, attack: 0.01 });
  }

  kettleSteam(): void {
    this.noise({ frequency: 2800, toFrequency: 3600, focus: 0.9, level: 0.06, dur: 0.45, attack: 0.08 });
    this.tone(620, { at: 0.05, dur: 0.32, level: 0.03, type: "sine", slide: 1.08, wet: 0.5 });
  }

  frogRibbit(): void {
    this.tone(220, { dur: 0.09, level: 0.12, type: "triangle", slide: 1.45, attack: 0.008, lowpass: 900, wet: 0.3 });
    this.tone(260, { at: 0.11, dur: 0.12, level: 0.11, type: "triangle", slide: 1.32, attack: 0.008, lowpass: 950, wet: 0.35 });
  }

  owlHoot(): void {
    this.tone(392, { dur: 0.26, level: 0.095, type: "sine", slide: 1.04, attack: 0.035, wet: 0.75 });
    this.tone(349.23, { at: 0.28, dur: 0.42, level: 0.09, type: "sine", slide: 0.94, attack: 0.04, wet: 0.85 });
  }

  teacupClink(): void {
    this.tone(2093, { dur: 0.18, level: 0.065, attack: 0.002, wet: 0.7 });
    this.tone(2960, { at: 0.015, dur: 0.14, level: 0.045, attack: 0.002, wet: 0.65 });
  }

  /** A spring that wobbles as it settles. */
  boing(): void {
    const { context, sfx, room } = this.mixer;
    if (!context || typeof context.createOscillator !== "function" || !this.mixer.isOn("sfx")) return;
    const start = context.currentTime;
    const end = start + 0.44;
    const spring = context.createOscillator();
    spring.type = "triangle";
    spring.frequency.setValueAtTime(185, start);
    spring.frequency.exponentialRampToValueAtTime(340, start + 0.1);
    spring.frequency.exponentialRampToValueAtTime(245, end);
    const wobble = context.createOscillator();
    wobble.frequency.value = 18;
    const wobbleDepth = context.createGain();
    wobbleDepth.gain.setValueAtTime(58, start);
    wobbleDepth.gain.exponentialRampToValueAtTime(6, end);
    const volume = context.createGain();
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.22, start + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.0008, end);
    wobble.connect(wobbleDepth).connect(spring.frequency);
    spring.connect(volume).connect(sfx);
    if (room) volume.connect(room);
    for (const oscillator of [spring, wobble]) {
      oscillator.start(start);
      oscillator.stop(end);
    }
  }
}
