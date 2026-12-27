import {
  ClipBank,
  Effects,
  Mixer,
  cancelWebSpeech,
  mesmTts,
  normalizeSpeechKey,
  playBuffer,
  speakWithFallback,
  type ClipManifest,
  type MesmTtsClient,
} from "@aadhyaa/core";
import type { FoleyKind } from "../model/types";

export { normalizeSpeechKey };
export type AudioManifest = ClipManifest;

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

export interface SpeechRequest {
  text: string;
  speaker?: string;
  audioKey?: string;
  lang?: string;
  onDone?: () => void;
}

export class TheaterAudio {
  private readonly mixer = new Mixer();
  private readonly effects = new Effects(this.mixer);
  private readonly clips = new ClipBank({ manifestUrl: "./audio/manifest.json", baseUrl: "./" });
  private readonly tts: MesmTtsClient;
  private activeAbort: AbortController | null = null;
  private token = 0;

  constructor(tts: MesmTtsClient = mesmTts) {
    this.tts = tts;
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
    if (this.mixer.switches.muted || !req.text.trim()) {
      req.onDone?.();
      return;
    }
    const controller = new AbortController();
    this.activeAbort = controller;
    void this.runSpeak(req, myToken, controller);
  }

  playFoley(kind: FoleyKind): void {
    if (this.mixer.switches.muted) return;
    this.mixer.unlock();
    switch (kind) {
      case "curtainSwoosh":
        this.effects.curtainSwoosh();
        return;
      case "stickSlide":
        this.effects.stickSlide();
        return;
      case "cardboardFlip":
        this.effects.cardboardFlip();
        return;
      case "crankRewind":
        this.effects.crankRewind();
        return;
      case "puppetHop":
        this.effects.puppetHop();
        return;
      case "softBonk":
        this.effects.softBonk();
        return;
      case "splash":
        this.effects.splash(1);
        return;
      case "splat":
        this.effects.splat();
        return;
      case "chimeWarm":
        this.effects.chimeWarm();
        return;
      case "starCollect":
        this.effects.starCollect();
        return;
      case "applauseClap":
        this.effects.applauseClap();
        return;
    }
  }

  private async runSpeak(req: SpeechRequest, myToken: number, controller: AbortController): Promise<void> {
    try {
      const ctx = this.mixer.unlock();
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
