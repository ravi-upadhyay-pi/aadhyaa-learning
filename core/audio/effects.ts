/** Shared procedural sound effects and foley for Letter Cove and Storytime Theater. */
import { type NoiseOptions, type ToneOptions, note, playNoise, playTone } from "./instruments";
import type { Mixer } from "./mixer";

const HOVER_REST_MS = 60;
const SAME_TARGET_HOVER_REST_MS = 120;

export class Effects {
  private readonly mixer: Mixer;
  private lastHover = { at: -Infinity, target: "" };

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

  chimeWarm(): void {
    this.tone(523.25, { dur: 0.24, level: 0.11, attack: 0.015 });
    this.tone(659.25, { at: 0.1, dur: 0.28, level: 0.11, attack: 0.015 });
  }

  // ---- taps & feedback ------------------------------------------------------

  hoverTick(place: number, target: string): void {
    const now = performance.now();
    const rest = target === this.lastHover.target ? SAME_TARGET_HOVER_REST_MS : HOVER_REST_MS;
    if (now - this.lastHover.at < rest) return;
    this.lastHover = { at: now, target };
    const frequency = note(10 + (place % 5));
    this.tone(frequency, { dur: 0.045, level: 0.065, attack: 0.003, wet: 0.3 });
    this.tone(frequency * 2.76, { dur: 0.022, level: 0.018, attack: 0.002, type: "triangle", wet: 0.25 });
  }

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

  stamp(): void {
    this.tone(220, { dur: 0.05, level: 0.12, slide: 0.68, wet: 0.2 });
    this.marimba(4, 0, 0.18);
    this.marimba(7, 0.07, 0.2);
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

  /** Legacy alias kept until story JSONs drop `stickSlide` in favor of `cardboardFlip`. */
  stickSlide(): void {
    this.cardboardFlip();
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

  steamChug(): void {
    this.noise({ frequency: 850, focus: 1.1, level: 0.12, dur: 0.14, attack: 0.02 });
  }

  whistle(): void {
    for (const [at, dur] of [[0, 0.17], [0.22, 0.3]] as const) {
      this.tone(587.33, { at, dur, level: 0.14, type: "triangle" });
      this.tone(739.99, { at, dur, level: 0.11 });
      this.tone(880, { at, dur, level: 0.07 });
      this.noise({ frequency: 2200, focus: 1.8, level: 0.05, at, dur: dur * 0.75, attack: 0.012 });
    }
  }

  eggWobble(): void {
    for (const [at, frequency] of [[0, 290], [0.34, 305], [0.6, 325]] as const) {
      this.tone(frequency, { at, dur: 0.05, level: 0.14, attack: 0.003, type: "triangle", lowpass: 850, wet: 0.3 });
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

  seesawCreak(): void {
    this.tone(160, { dur: 0.22, level: 0.09, attack: 0.025, type: "sawtooth", slide: 1.2, lowpass: 500, wet: 0 });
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
