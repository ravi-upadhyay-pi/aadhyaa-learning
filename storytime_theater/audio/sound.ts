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

type NarrationState =
  | { kind: "idle"; lastOffsetMs: number }
  | { kind: "loading"; token: number; abort: AbortController }
  | {
      kind: "clip";
      token: number;
      buffer: AudioBuffer;
      offsetSec: number;
      startedAtCtxTime: number;
      paused: boolean;
      source: AudioBufferSourceNode | null;
      gain: GainNode | null;
      safetyTimer: ReturnType<typeof setTimeout> | null;
      onDone?: () => void;
    }
  | {
      kind: "fallback";
      token: number;
      abort: AbortController;
      offsetMs: number;
      startedAtMs: number;
    };

/** Multi-track Storytime audio engine with looping scores, pausable narration, drift-free clock, and parallel foley. */
export class TheaterAudio {
  readonly mixer: Mixer;
  private readonly effects: Effects;
  private readonly clips: ClipBank;
  private readonly tts: MesmTtsClient;
  private readonly baseUrl: string;
  private readonly musicCache = new Map<string, AudioBuffer>();
  private readonly musicInFlight = new Map<string, { abort: AbortController; job: Promise<AudioBuffer | null> }>();
  private token = 0;
  private narration: NarrationState = { kind: "idle", lastOffsetMs: 0 };
  private musicToken = 0;
  private musicAbort: AbortController | null = null;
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
    this.abortMusicLoad();
    fadeOutAndStop(this.mixer.context, this.activeMusic?.source ?? null, this.activeMusic?.gain ?? null, MUSIC_FADE_OUT_SEC);
    this.activeMusic = null;
    const ctx = this.unlock();
    if (!ctx || typeof ctx.decodeAudioData !== "function" || typeof ctx.createGain !== "function") return;
    const controller = new AbortController();
    this.musicAbort = controller;
    const buffer = await this.loadMusicBuffer(ctx, trackRelPath, controller);
    if (this.musicAbort === controller) this.musicAbort = null;
    if (!buffer || this.musicToken !== myToken || controller.signal.aborted) return;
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

  /** Smoothly fades out and stops the active music bed and aborts any pending music fetch. */
  stopMusic(): void {
    this.musicToken++;
    this.abortMusicLoad();
    const current = this.activeMusic;
    this.activeMusic = null;
    fadeOutAndStop(this.mixer.context, current?.source ?? null, current?.gain ?? null, MUSIC_FADE_OUT_SEC);
  }

  /** Stops narration, aborts any in-flight load, clears paused offset, and releases music ducking. */
  stopSpeech(): void {
    this.token++;
    const state = this.narration;
    this.narration = { kind: "idle", lastOffsetMs: 0 };
    if (state.kind === "loading" || state.kind === "fallback") {
      state.abort.abort();
    } else if (state.kind === "clip") {
      clearTimer(state.safetyTimer);
      fadeOutAndStop(this.mixer.context, state.source, state.gain, CLIP_FADE_OUT_SEC);
    }
    this.mixer.setTalking(false);
    cancelWebSpeech();
  }

  /** Pauses active clip, aborts pending clip loads, or snapshots fallback elapsed offset. */
  pauseSpeech(): boolean {
    const state = this.narration;
    if (state.kind === "loading") {
      this.token++;
      state.abort.abort();
      this.narration = { kind: "idle", lastOffsetMs: 0 };
      this.mixer.setTalking(false);
      return true;
    }
    if (state.kind === "clip" && !state.paused && this.mixer.context) {
      const elapsed = Math.max(0, this.mixer.context.currentTime - state.startedAtCtxTime);
      state.offsetSec = Math.min(state.buffer.duration, state.offsetSec + elapsed);
      state.paused = true;
      clearTimer(state.safetyTimer);
      state.safetyTimer = null;
      fadeOutAndStop(this.mixer.context, state.source, state.gain, CLIP_FADE_OUT_SEC);
      state.source = null;
      state.gain = null;
      this.mixer.setTalking(false);
      return true;
    }
    if (state.kind === "fallback") {
      const offsetMs = state.offsetMs + Math.max(0, performance.now() - state.startedAtMs);
      this.token++;
      state.abort.abort();
      this.narration = { kind: "idle", lastOffsetMs: offsetMs };
      cancelWebSpeech();
      this.mixer.setTalking(false);
      return true;
    }
    return false;
  }

  /** Resumes clip playback from the exact paused offset. */
  resumeSpeech(): boolean {
    const state = this.narration;
    if (state.kind !== "clip" || !state.paused || !this.mixer.context) return false;
    if (this.mixer.switches.muted || !this.mixer.switches.voice) return false;
    state.paused = false;
    this.startClipSource(this.mixer.context, state);
    return true;
  }

  /** Returns drift-free elapsed narration time in milliseconds for phrase highlighting. */
  getPlaybackTimeMs(): number {
    const state = this.narration;
    if (state.kind === "idle") return Math.round(state.lastOffsetMs);
    if (state.kind === "loading") return 0;
    if (state.kind === "fallback") {
      return Math.round(state.offsetMs + Math.max(0, performance.now() - state.startedAtMs));
    }
    if (state.paused || !this.mixer.context) return Math.round(state.offsetSec * 1000);
    const elapsed = Math.max(0, this.mixer.context.currentTime - state.startedAtCtxTime);
    return Math.round(Math.min(state.buffer.duration, state.offsetSec + elapsed) * 1000);
  }

  speak(req: SpeechRequest): void {
    this.stopSpeech();
    const myToken = this.token;
    if (this.mixer.switches.muted || !this.mixer.switches.voice || !req.text.trim()) {
      req.onDone?.();
      return;
    }
    const controller = new AbortController();
    this.narration = { kind: "loading", token: myToken, abort: controller };
    void this.runSpeak(req, myToken, controller);
  }

  /** Plays a short one-shot word clip or speech cue without disturbing paused narration state. */
  playOneShotClip(req: SpeechRequest): void {
    if (this.mixer.switches.muted || !this.mixer.switches.voice || !req.text.trim()) {
      req.onDone?.();
      return;
    }
    void this.runOneShot(req);
  }

  /** Plays procedural foley on `mixer.sfx` in parallel without interrupting narration. */
  playFoley(kind: FoleyKind, pitchStep = 0): void {
    if (this.mixer.switches.muted || !this.mixer.switches.sfx) return;
    this.unlock();
    if (kind === "marimba") this.effects.marimba(pitchStep);
    else if (kind === "bubblePop") this.effects.bubblePop(pitchStep);
    else if (kind === "starBell") this.effects.starBell(pitchStep);
    else if (kind === "harp") this.effects.harp(pitchStep + 3, 4);
    else if (kind === "windWhoosh") this.effects.windWhoosh(pitchStep);
    else if (kind === "doughBoing") this.effects.doughBoing(pitchStep);
    else this.effects[kind]();
  }

  private async runSpeak(req: SpeechRequest, myToken: number, controller: AbortController): Promise<void> {
    const ctx = this.unlock();
    if (ctx && typeof ctx.decodeAudioData === "function" && typeof ctx.createGain === "function") {
      const buffer = await this.clips.get(ctx, req);
      if (this.token !== myToken || controller.signal.aborted) return;
      if (buffer) {
        const clipState: Extract<NarrationState, { kind: "clip" }> = {
          kind: "clip",
          token: myToken,
          buffer,
          offsetSec: 0,
          startedAtCtxTime: 0,
          paused: false,
          source: null,
          gain: null,
          safetyTimer: null,
          onDone: req.onDone,
        };
        this.narration = clipState;
        this.startClipSource(ctx, clipState);
        return;
      }
    }
    if (this.token !== myToken || controller.signal.aborted) return;
    this.narration = { kind: "fallback", token: myToken, abort: controller, offsetMs: 0, startedAtMs: performance.now() };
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
      if (this.token === myToken) {
        this.narration = { kind: "idle", lastOffsetMs: 0 };
        this.mixer.setTalking(false);
        req.onDone?.();
      }
    }
  }

  private async runOneShot(req: SpeechRequest): Promise<void> {
    const ctx = this.unlock();
    if (ctx && typeof ctx.decodeAudioData === "function" && typeof ctx.createGain === "function") {
      const buffer = await this.clips.get(ctx, req);
      if (buffer) {
        if (this.mixer.switches.muted || !this.mixer.switches.voice) return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(1, ctx.currentTime);
        source.connect(gain).connect(this.mixer.voice);
        source.onended = () => req.onDone?.();
        source.start(ctx.currentTime);
        return;
      }
    }
    if (this.mixer.switches.muted || !this.mixer.switches.voice) return;
    await speakWithFallback(req.text, {
      context: ctx,
      output: this.mixer.voice,
      tts: this.tts,
      lang: req.lang ?? "en-US",
      rate: 0.96,
      pitch: 1.02,
    });
    req.onDone?.();
  }

  private startClipSource(ctx: AudioContext, state: Extract<NarrationState, { kind: "clip" }>): void {
    const remaining = Math.max(0, state.buffer.duration - state.offsetSec);
    if (remaining <= 0.01) {
      this.finishClip(state.token);
      return;
    }
    this.mixer.resume();
    this.mixer.setTalking(true);
    const source = ctx.createBufferSource();
    source.buffer = state.buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(1, ctx.currentTime);
    source.connect(gain).connect(this.mixer.voice);
    state.source = source;
    state.gain = gain;
    state.startedAtCtxTime = ctx.currentTime;
    const isActive = (): boolean =>
      this.token === state.token && this.narration === state && !state.paused && state.source === source;
    source.onended = () => {
      if (isActive()) this.finishClip(state.token);
    };
    clearTimer(state.safetyTimer);
    state.safetyTimer = setTimeout(() => {
      if (isActive()) this.finishClip(state.token);
    }, Math.ceil(remaining * 1000) + 320);
    source.start(ctx.currentTime, state.offsetSec);
  }

  private finishClip(myToken: number): void {
    const state = this.narration;
    if (state.kind !== "clip" || state.token !== myToken) return;
    clearTimer(state.safetyTimer);
    fadeOutAndStop(this.mixer.context, state.source, state.gain, CLIP_FADE_OUT_SEC);
    const done = state.onDone;
    this.narration = { kind: "idle", lastOffsetMs: 0 };
    this.mixer.setTalking(false);
    done?.();
  }

  private abortMusicLoad(): void {
    if (!this.musicAbort) return;
    this.musicAbort.abort();
    this.musicAbort = null;
  }

  private loadMusicBuffer(
    ctx: AudioContext,
    trackRelPath: string,
    abort: AbortController,
  ): Promise<AudioBuffer | null> {
    const cached = this.musicCache.get(trackRelPath);
    if (cached) return Promise.resolve(cached);
    const existing = this.musicInFlight.get(trackRelPath);
    if (existing && !existing.abort.signal.aborted) return existing.job;
    const job = fetch(`${this.baseUrl}${trackRelPath.replace(/^\/+/, "")}`, { signal: abort.signal })
      .then((resp) => (resp.ok ? resp.arrayBuffer() : null))
      .then((data) => (data ? ctx.decodeAudioData(data) : null))
      .then((decoded) => {
        if (decoded) this.musicCache.set(trackRelPath, decoded);
        return decoded;
      })
      .catch(() => null)
      .finally(() => {
        if (this.musicInFlight.get(trackRelPath)?.abort === abort) {
          this.musicInFlight.delete(trackRelPath);
        }
      });
    this.musicInFlight.set(trackRelPath, { abort, job });
    return job;
  }
}

function clearTimer(timer: ReturnType<typeof setTimeout> | null): void {
  if (timer !== null) clearTimeout(timer);
}

function fadeOutAndStop(
  ctx: AudioContext | null,
  source: AudioBufferSourceNode | null,
  gain: GainNode | null,
  seconds: number,
): void {
  if (!source) return;
  source.onended = null;
  try {
    if (ctx && gain && typeof gain.gain.linearRampToValueAtTime === "function") {
      const now = ctx.currentTime;
      // Read current gain before cancelling scheduled automation to avoid Safari 15.6 clicks.
      const current = gain.gain.value;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(current, now);
      gain.gain.linearRampToValueAtTime(0, now + seconds);
      source.stop(now + seconds + 0.005);
    } else {
      source.stop();
    }
  } catch {
    // Source already stopped or context closed.
  }
}
