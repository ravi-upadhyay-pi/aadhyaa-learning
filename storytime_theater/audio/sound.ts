import {
  ClipBank,
  Effects,
  Mixer,
  cancelWebSpeech,
  mesmTts,
  normalizeSpeechKey,
  playBuffer,
  speakWithFallback,
  warmupWebSpeech,
  type ClipManifest,
  type MesmTtsClient,
} from "@aadhyaa/core";
import { DEFAULT_STORY_ASSET_BASE, storyAsset } from "../model/engine";
import type { FoleyKind } from "../model/types";

export { normalizeSpeechKey };
export type AudioManifest = ClipManifest;

interface VoiceProfile {
  pitch: number;
  rate: number;
}

/** Per-character Web Speech pitch and rate presets used when falling back from baked clips. */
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

export interface SpeechRequest {
  text: string;
  speaker?: string;
  audioKey?: string;
  lang?: string;
  onDone?: () => void;
}

export interface TheaterAudioOptions {
  mixer?: Mixer;
  effects?: Effects;
  tts?: MesmTtsClient;
  assetBase?: string;
}

/** Storytime voice and foley engine preferring pre-baked character MP3s before neural/browser TTS. */
export class TheaterAudio {
  readonly mixer: Mixer;
  private readonly effects: Effects;
  private readonly clips: ClipBank;
  private readonly tts: MesmTtsClient;
  private activeAbort: AbortController | null = null;
  private token = 0;

  constructor(options: TheaterAudioOptions = {}) {
    this.mixer = options.mixer ?? new Mixer();
    this.effects = options.effects ?? new Effects(this.mixer);
    const base = (options.assetBase ?? DEFAULT_STORY_ASSET_BASE).replace(/\/+$/, "") || ".";
    this.clips = new ClipBank({
      manifestUrl: storyAsset("audio/manifest.json", base),
      baseUrl: `${base}/`,
    });
    this.tts = options.tts ?? mesmTts;
  }

  unlock(): AudioContext | null {
    const ctx = this.mixer.unlock();
    warmupWebSpeech();
    return ctx;
  }

  setEnabled(enabled: boolean): void {
    this.mixer.setSwitch("muted", !enabled);
    if (!enabled) this.stopSpeech();
  }

  setManifest(data: AudioManifest): void {
    this.clips.setManifest(data);
  }

  loadManifest(): Promise<void> {
    return this.clips.loadManifest();
  }

  /** Looks up a pre-baked clip by explicit `audioKey`, then by `speaker|text` / `speaker:text`. */
  resolveClipPath(req: SpeechRequest): string | undefined {
    return this.clips.resolvePath(req);
  }

  /** Aborts in-flight clip playback and Web Speech while invalidating pending callbacks via `token`. */
  stopSpeech(): void {
    this.token++;
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = null;
    }
    cancelWebSpeech();
  }

  speak(req: SpeechRequest): void {
    this.stopSpeech();
    const myToken = this.token;
    if (this.mixer.switches.muted || !this.mixer.switches.voice || !req.text.trim()) {
      req.onDone?.();
      return;
    }
    const controller = new AbortController();
    this.activeAbort = controller;
    void this.runSpeak(req, myToken, controller);
  }

  playFoley(kind: FoleyKind): void {
    if (this.mixer.switches.muted || !this.mixer.switches.sfx) return;
    this.unlock();
    this.effects[kind]();
  }

  private async runSpeak(req: SpeechRequest, myToken: number, controller: AbortController): Promise<void> {
    try {
      const ctx = this.unlock();
      // Skip MP3 decode when Web Audio is unavailable (e.g. headless DOM tests) and speak directly.
      if (ctx && typeof ctx.decodeAudioData === "function") {
        const buffer = await this.clips.get(ctx, req);
        if (this.token !== myToken || controller.signal.aborted) return;
        if (buffer) {
          await playBuffer(ctx, this.mixer.voice, buffer, { signal: controller.signal });
          return;
        }
      }
      if (this.token !== myToken || controller.signal.aborted) return;
      const profile = VOICE_PROFILES[req.speaker ?? "narrator"] ?? VOICE_PROFILES.narrator;
      await speakWithFallback(req.text, {
        context: ctx,
        output: this.mixer.voice,
        tts: this.tts,
        lang: req.lang ?? "en-US",
        speed: profile.rate,
        rate: profile.rate,
        pitch: profile.pitch,
        signal: controller.signal,
      });
    } finally {
      if (this.activeAbort === controller) this.activeAbort = null;
      if (this.token === myToken) req.onDone?.();
    }
  }
}
