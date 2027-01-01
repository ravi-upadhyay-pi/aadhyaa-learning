import {
  ClipBank,
  Effects,
  Mixer,
  cancelWebSpeech,
  mesmTts,
  normalizeSpeechKey,
  speakWithFallback,
  warmupWebSpeech,
  type ClipManifest,
  type MesmTtsClient,
} from "@aadhyaa/core";
import { DEFAULT_STORY_ASSET_BASE, storyAsset } from "../model/engine";
import type { FoleyKind } from "../model/types";

export { normalizeSpeechKey };
export type AudioManifest = ClipManifest;

// Makeup gain scales normalized stereo MP3 loops against mixer.music (0.035 idle / 0.009 talking).
const MUSIC_MAKEUP_GAIN = 5.5;
const MUSIC_FADE_IN_SEC = 0.8;
const MUSIC_FADE_OUT_SEC = 0.5;
const CLIP_FADE_OUT_SEC = 0.025;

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

interface MusicPlayback {
  track: string;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** Multi-track Storytime audio engine with looping scores, pausable narration, drift-free clock, and parallel foley. */
export class TheaterAudio {
  readonly mixer: Mixer;
  private readonly effects: Effects;
  private readonly clips: ClipBank;
  private readonly tts: MesmTtsClient;
  private readonly baseUrl: string;
  private readonly musicCache = new Map<string, AudioBuffer>();
  private token = 0;
  private activeAbort: AbortController | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeClipGain: GainNode | null = null;
  private clipBuffer: AudioBuffer | null = null;
  private clipOffsetSec = 0;
  private clipStartedAtCtxTime = 0;
  private clipPaused = false;
  private clipOnDone: (() => void) | undefined;
  private fallbackStartMs = 0;
  private fallbackOffsetMs = 0;
  private fallbackActive = false;
  private safetyTimer: ReturnType<typeof setTimeout> | null = null;
  private musicToken = 0;
  private activeMusic: MusicPlayback | null = null;

  constructor(options: TheaterAudioOptions = {}) {
    this.mixer = options.mixer ?? new Mixer();
    this.effects = options.effects ?? new Effects(this.mixer);
    const base = (options.assetBase ?? DEFAULT_STORY_ASSET_BASE).replace(/\/+$/, "") || ".";
    this.baseUrl = `${base}/`;
    this.clips = new ClipBank({
      manifestUrl: storyAsset("audio/manifest.json", base),
      baseUrl: this.baseUrl,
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
    if (!enabled) {
      this.stopSpeech();
      this.stopMusic();
    }
  }

  setMusicEnabled(enabled: boolean): void {
    this.mixer.setSwitch("music", enabled);
    if (!enabled) this.stopMusic();
  }

  setManifest(data: AudioManifest): void {
    this.clips.setManifest(data);
  }

  loadManifest(): Promise<void> {
    return this.clips.loadManifest();
  }

  resolveClipPath(req: SpeechRequest): string | undefined {
    return this.clips.resolvePath(req);
  }

  /** Starts a looping stereo music score with smooth fade-in and mixer ducking. */
  async startMusic(trackRelPath: string): Promise<void> {
    if (!trackRelPath.trim() || this.activeMusic?.track === trackRelPath) return;
    if (this.mixer.switches.muted || !this.mixer.switches.music) return;
    const myToken = ++this.musicToken;
    this.fadeOutMusic(this.activeMusic);
    this.activeMusic = null;
    const ctx = this.unlock();
    if (!ctx || typeof ctx.decodeAudioData !== "function" || typeof ctx.createGain !== "function") return;
    const buffer = await this.loadMusicBuffer(ctx, trackRelPath);
    if (!buffer || this.musicToken !== myToken) return;
    if (this.mixer.switches.muted || !this.mixer.switches.music) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(MUSIC_MAKEUP_GAIN, now + MUSIC_FADE_IN_SEC);
    source.connect(gain).connect(this.mixer.music);
    source.start(now);
    this.activeMusic = { track: trackRelPath, source, gain };
  }

  /** Smoothly fades out and stops the active music bed. */
  stopMusic(): void {
    this.musicToken++;
    const current = this.activeMusic;
    this.activeMusic = null;
    this.fadeOutMusic(current);
  }

  /** Stops narration, clears paused buffer state, and releases music ducking. */
  stopSpeech(): void {
    this.token++;
    this.clearSafetyTimer();
    this.stopActiveSource();
    this.clipBuffer = null;
    this.clipOffsetSec = 0;
    this.clipPaused = false;
    this.clipOnDone = undefined;
    this.fallbackActive = false;
    this.fallbackOffsetMs = 0;
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = null;
    }
    this.mixer.setTalking(false);
    cancelWebSpeech();
  }

  /** Pauses active clip playback, preserving exact offset for seamless resume. */
  pauseSpeech(): boolean {
    if (this.clipBuffer && !this.clipPaused && this.mixer.context) {
      const elapsed = Math.max(0, this.mixer.context.currentTime - this.clipStartedAtCtxTime);
      this.clipOffsetSec = Math.min(this.clipBuffer.duration, this.clipOffsetSec + elapsed);
      this.clipPaused = true;
      this.clearSafetyTimer();
      this.stopActiveSource();
      this.mixer.setTalking(false);
      return true;
    }
    if (this.fallbackActive) {
      this.fallbackOffsetMs += Math.max(0, performance.now() - this.fallbackStartMs);
      this.fallbackActive = false;
      this.token++;
      if (this.activeAbort) {
        this.activeAbort.abort();
        this.activeAbort = null;
      }
      cancelWebSpeech();
      this.mixer.setTalking(false);
      return true;
    }
    return false;
  }

  /** Resumes clip playback from the exact paused offset. */
  resumeSpeech(): boolean {
    if (!this.clipBuffer || !this.clipPaused || !this.mixer.context) return false;
    if (this.mixer.switches.muted || !this.mixer.switches.voice) return false;
    this.clipPaused = false;
    this.startClipSource(this.mixer.context, this.clipBuffer, this.clipOffsetSec, this.token);
    return true;
  }

  /** Returns drift-free elapsed narration time in milliseconds for phrase highlighting. */
  getPlaybackTimeMs(): number {
    if (this.clipBuffer) {
      if (this.clipPaused || !this.mixer.context) return Math.round(this.clipOffsetSec * 1000);
      const elapsed = Math.max(0, this.mixer.context.currentTime - this.clipStartedAtCtxTime);
      return Math.round(Math.min(this.clipBuffer.duration, this.clipOffsetSec + elapsed) * 1000);
    }
    if (this.fallbackActive) return Math.round(this.fallbackOffsetMs + Math.max(0, performance.now() - this.fallbackStartMs));
    return Math.round(this.fallbackOffsetMs);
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

  /** Plays procedural foley on `mixer.sfx` in parallel without interrupting narration. */
  playFoley(kind: FoleyKind, pitchStep = 0): void {
    if (this.mixer.switches.muted || !this.mixer.switches.sfx) return;
    this.unlock();
    if (kind === "marimba") this.effects.marimba(pitchStep);
    else if (kind === "bubblePop") this.effects.bubblePop(pitchStep);
    else if (kind === "starBell") this.effects.starBell(pitchStep);
    else if (kind === "harp") this.effects.harp(pitchStep + 3, 4);
    else this.effects[kind]();
  }

  private async runSpeak(req: SpeechRequest, myToken: number, controller: AbortController): Promise<void> {
    const ctx = this.unlock();
    if (ctx && typeof ctx.decodeAudioData === "function" && typeof ctx.createGain === "function") {
      const buffer = await this.clips.get(ctx, req);
      if (this.token !== myToken || controller.signal.aborted) return;
      if (buffer) {
        this.activeAbort = null;
        this.clipBuffer = buffer;
        this.clipOffsetSec = 0;
        this.clipPaused = false;
        this.clipOnDone = req.onDone;
        this.startClipSource(ctx, buffer, 0, myToken);
        return;
      }
    }
    if (this.token !== myToken || controller.signal.aborted) return;
    this.fallbackOffsetMs = 0;
    this.fallbackStartMs = performance.now();
    this.fallbackActive = true;
    this.mixer.setTalking(true);
    try {
      await speakWithFallback(req.text, {
        context: ctx,
        output: this.mixer.voice,
        tts: this.tts,
        lang: req.lang ?? "en-US",
        rate: 0.96,
        pitch: 1.02,
        signal: controller.signal,
      });
    } finally {
      if (this.activeAbort === controller) this.activeAbort = null;
      if (this.token === myToken) {
        this.fallbackActive = false;
        this.mixer.setTalking(false);
        req.onDone?.();
      }
    }
  }

  private startClipSource(ctx: AudioContext, buffer: AudioBuffer, offsetSec: number, myToken: number): void {
    const remaining = Math.max(0, buffer.duration - offsetSec);
    if (remaining <= 0.01) {
      this.finishClip(myToken);
      return;
    }
    this.mixer.resume();
    this.mixer.setTalking(true);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(1, ctx.currentTime);
    source.connect(gain).connect(this.mixer.voice);
    this.activeSource = source;
    this.activeClipGain = gain;
    this.clipStartedAtCtxTime = ctx.currentTime;
    source.onended = () => {
      if (this.token === myToken && !this.clipPaused && this.activeSource === source) {
        this.finishClip(myToken);
      }
    };
    this.clearSafetyTimer();
    this.safetyTimer = setTimeout(() => {
      if (this.token === myToken && !this.clipPaused && this.activeSource === source) {
        this.finishClip(myToken);
      }
    }, Math.ceil(remaining * 1000) + 320);
    source.start(ctx.currentTime, offsetSec);
  }

  private finishClip(myToken: number): void {
    this.clearSafetyTimer();
    this.stopActiveSource();
    const done = this.clipOnDone;
    this.clipBuffer = null;
    this.clipOffsetSec = 0;
    this.clipPaused = false;
    this.clipOnDone = undefined;
    this.mixer.setTalking(false);
    if (this.token === myToken) done?.();
  }

  private stopActiveSource(): void {
    const source = this.activeSource;
    const gain = this.activeClipGain;
    this.activeSource = null;
    this.activeClipGain = null;
    if (!source) return;
    source.onended = null;
    try {
      const ctx = this.mixer.context;
      if (ctx && gain) {
        const now = ctx.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0, now + CLIP_FADE_OUT_SEC);
        source.stop(now + CLIP_FADE_OUT_SEC + 0.005);
      } else {
        source.stop();
      }
    } catch {
      // Source already stopped or context closed.
    }
  }

  private clearSafetyTimer(): void {
    if (this.safetyTimer !== null) {
      clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }
  }

  private async loadMusicBuffer(ctx: AudioContext, trackRelPath: string): Promise<AudioBuffer | null> {
    const cached = this.musicCache.get(trackRelPath);
    if (cached) return cached;
    try {
      const resp = await fetch(`${this.baseUrl}${trackRelPath.replace(/^\/+/, "")}`);
      if (!resp.ok) return null;
      const decoded = await ctx.decodeAudioData(await resp.arrayBuffer());
      this.musicCache.set(trackRelPath, decoded);
      return decoded;
    } catch {
      return null;
    }
  }

  private fadeOutMusic(playback: MusicPlayback | null): void {
    if (!playback) return;
    const ctx = this.mixer.context;
    try {
      if (ctx && typeof playback.gain.gain.linearRampToValueAtTime === "function") {
        const now = ctx.currentTime;
        playback.gain.gain.cancelScheduledValues(now);
        playback.gain.gain.setValueAtTime(playback.gain.gain.value, now);
        playback.gain.gain.linearRampToValueAtTime(0, now + MUSIC_FADE_OUT_SEC);
        playback.source.stop(now + MUSIC_FADE_OUT_SEC + 0.02);
      } else {
        playback.source.stop();
      }
    } catch {
      // Source already stopped or context closed.
    }
  }
}
