import { mesmTts, type MesmTtsClient } from "@aadhyaa/tts";
import type { FoleyKind } from "../model/types";

interface VoiceProfile {
  pitch: number;
  rate: number;
}

const VOICE_PROFILES: Record<string, VoiceProfile> = {
  narrator: { pitch: 1.04, rate: 0.92 },
  barnaby: { pitch: 1.08, rate: 0.94 },
  milo: { pitch: 1.24, rate: 1.0 },
  kiki: { pitch: 1.18, rate: 0.96 },
  piku: { pitch: 1.26, rate: 0.98 },
  mama_ellie: { pitch: 0.92, rate: 0.88 },
  toto: { pitch: 1.32, rate: 1.02 },
  babu: { pitch: 0.86, rate: 0.9 },
  nani: { pitch: 0.96, rate: 0.88 },
  stripes: { pitch: 0.9, rate: 1.04 },
  rocco: { pitch: 1.14, rate: 1.02 },
  zuzu: { pitch: 1.18, rate: 1.05 },
};

export interface AudioManifest {
  clips?: Record<string, string>;
  textClips?: Record<string, string>;
}

export interface SpeechRequest {
  text: string;
  speaker?: string;
  audioKey?: string;
  lang?: string;
  onDone?: () => void;
}

/** Canonical `speaker|text` lookup key for `manifest.json` `textClips`. */
export function normalizeSpeechKey(speaker: string | undefined, text: string): string {
  const cleanSpeaker = (speaker ?? "narrator").trim().toLowerCase() || "narrator";
  const cleanText = text.trim().replace(/\s+/g, " ");
  return `${cleanSpeaker}|${cleanText}`;
}

export class TheaterAudio {
  private ctx: AudioContext | null = null;
  private clips: Record<string, string> = {};
  private textClips: Record<string, string> = {};
  private normalizedTextClips = new Map<string, string>();
  private enabled = true;
  private activeAudio: HTMLAudioElement | null = null;
  private activeAbort: AbortController | null = null;
  private token = 0;
  private readonly tts: MesmTtsClient;

  constructor(tts: MesmTtsClient = mesmTts) {
    this.tts = tts;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.stopSpeech();
  }

  setManifest(data: AudioManifest): void {
    this.clips = data.clips ? { ...data.clips } : {};
    this.textClips = data.textClips ? { ...data.textClips } : {};
    this.normalizedTextClips.clear();
    for (const [rawKey, clipPath] of Object.entries(this.textClips)) {
      const sepIndex = rawKey.includes("|") ? rawKey.indexOf("|") : rawKey.indexOf(":");
      if (sepIndex <= 0) continue;
      const spk = rawKey.slice(0, sepIndex).trim().toLowerCase() || "narrator";
      const txt = rawKey.slice(sepIndex + 1).trim().replace(/\s+/g, " ").toLowerCase();
      if (txt) this.normalizedTextClips.set(`${spk}|${txt}`, clipPath);
    }
  }

  async loadManifest(): Promise<void> {
    try {
      const resp = await fetch("./audio/manifest.json");
      if (!resp.ok) return;
      const data = (await resp.json()) as AudioManifest;
      this.setManifest(data);
    } catch {
      // Optional manifest; neural WASM TTS and Web Speech fallbacks stay ready.
    }
  }

  /** Looks up a pre-baked clip by explicit `audioKey`, then by `speaker|text` / `speaker:text`. */
  resolveClipPath(req: SpeechRequest): string | undefined {
    if (req.audioKey && this.clips[req.audioKey]) {
      return this.clips[req.audioKey];
    }
    const speaker = (req.speaker ?? "narrator").trim().toLowerCase() || "narrator";
    const cleanText = req.text.trim().replace(/\s+/g, " ");
    if (!cleanText) return undefined;
    return (
      this.textClips[`${speaker}|${cleanText}`] ??
      this.textClips[`${speaker}:${cleanText}`] ??
      this.normalizedTextClips.get(`${speaker}|${cleanText.toLowerCase()}`)
    );
  }

  stopSpeech(): void {
    this.token++;
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = null;
    }
    if (this.activeAudio) {
      this.activeAudio.pause();
      this.activeAudio.currentTime = 0;
      this.activeAudio = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore restricted browser speech errors.
      }
    }
  }

  speak(req: SpeechRequest): void {
    this.stopSpeech();
    const myToken = this.token;
    if (!this.enabled || !req.text.trim()) {
      req.onDone?.();
      return;
    }
    const clipPath = this.resolveClipPath(req);
    if (clipPath && typeof Audio !== "undefined") {
      const audio = new Audio(`./${clipPath}`);
      this.activeAudio = audio;
      const finish = (): void => {
        if (this.token !== myToken) return;
        this.activeAudio = null;
        req.onDone?.();
      };
      audio.onended = finish;
      audio.onerror = () => {
        if (this.token !== myToken) return;
        this.activeAudio = null;
        void this.speakFallback(req, myToken);
      };
      audio.play().catch(() => {
        if (this.token !== myToken) return;
        this.activeAudio = null;
        void this.speakFallback(req, myToken);
      });
      return;
    }
    void this.speakFallback(req, myToken);
  }

  private async speakFallback(req: SpeechRequest, myToken: number): Promise<void> {
    const lang = req.lang ?? "en-US";
    const isEnglish = /^en\b/i.test(lang);
    if (isEnglish) {
      const ctx = this.ensureContext();
      if (ctx) {
        const profile = VOICE_PROFILES[req.speaker ?? "narrator"] ?? VOICE_PROFILES.narrator;
        const controller = new AbortController();
        this.activeAbort = controller;
        const spoke = await this.tts.speak(ctx, ctx.destination, req.text, {
          speed: profile.rate,
          signal: controller.signal,
        });
        if (this.activeAbort === controller) this.activeAbort = null;
        if (this.token !== myToken) return;
        if (spoke) {
          req.onDone?.();
          return;
        }
      }
    }
    if (this.token !== myToken) return;
    this.speakWebSpeech(req, myToken);
  }

  private speakWebSpeech(req: SpeechRequest, myToken: number): void {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      req.onDone?.();
      return;
    }
    try {
      const utter = new SpeechSynthesisUtterance(req.text);
      const profile = VOICE_PROFILES[req.speaker ?? "narrator"] ?? VOICE_PROFILES.narrator;
      utter.pitch = profile.pitch;
      utter.rate = profile.rate;
      utter.lang = req.lang ?? "en-US";
      const voices = window.speechSynthesis.getVoices();
      const targetPrefix = (req.lang ?? "en").slice(0, 2).toLowerCase();
      const preferred =
        voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix) && /samantha|google|aria|natural/i.test(v.name)) ??
        voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
      if (preferred) utter.voice = preferred;
      utter.onend = () => {
        if (this.token === myToken) req.onDone?.();
      };
      utter.onerror = () => {
        if (this.token === myToken) req.onDone?.();
      };
      window.speechSynthesis.speak(utter);
    } catch {
      if (this.token === myToken) req.onDone?.();
    }
  }

  playFoley(kind: FoleyKind): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    switch (kind) {
      case "curtainSwoosh":
        this.noiseBurst(ctx, now, 0.36, 480, 1400, 0.14);
        break;
      case "stickSlide":
        this.tone(ctx, now, 220, 340, 0.11, "triangle", 0.09);
        break;
      case "cardboardFlip":
        this.noiseBurst(ctx, now, 0.08, 900, 2400, 0.12);
        this.tone(ctx, now, 320, 190, 0.07, "triangle", 0.08);
        break;
      case "crankRewind":
        for (let i = 0; i < 5; i++) {
          this.tone(ctx, now + i * 0.09, 260 + i * 45, 320 + i * 50, 0.055, "square", 0.06);
        }
        break;
      case "puppetHop":
        this.tone(ctx, now, 340, 580, 0.14, "sine", 0.12);
        break;
      case "softBonk":
        this.tone(ctx, now, 240, 130, 0.18, "sine", 0.14);
        break;
      case "splash":
        this.noiseBurst(ctx, now, 0.28, 700, 2800, 0.16);
        this.tone(ctx, now, 420, 210, 0.18, "sine", 0.09);
        break;
      case "splat":
        this.noiseBurst(ctx, now, 0.16, 400, 1200, 0.18);
        this.tone(ctx, now, 180, 95, 0.15, "triangle", 0.12);
        break;
      case "chimeWarm":
        this.tone(ctx, now, 523.25, 523.25, 0.24, "sine", 0.11);
        this.tone(ctx, now + 0.1, 659.25, 659.25, 0.28, "sine", 0.11);
        break;
      case "starCollect":
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          this.tone(ctx, now + i * 0.075, freq, freq, 0.22, "sine", 0.1);
        });
        break;
      case "applauseClap":
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          this.tone(ctx, now + i * 0.09, freq, freq, 0.34, "triangle", 0.1);
        });
        for (let i = 0; i < 6; i++) {
          this.noiseBurst(ctx, now + 0.18 + i * 0.1, 0.05, 1100, 2600, 0.07);
        }
        break;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    ctx: AudioContext,
    start: number,
    fromHz: number,
    toHz: number,
    dur: number,
    type: OscillatorType,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, start);
    if (fromHz !== toHz) osc.frequency.exponentialRampToValueAtTime(toHz, start + dur);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private noiseBurst(
    ctx: AudioContext,
    start: number,
    dur: number,
    lowHz: number,
    highHz: number,
    volume: number,
  ): void {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(lowHz, start);
    filter.frequency.exponentialRampToValueAtTime(highHz, start + dur);
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(start);
    src.stop(start + dur + 0.02);
  }
}
