/** Unified MP3 clip bank with single-flight manifest loading, bounded LRU cache, and Web Audio playback. */

export interface ClipManifest {
  clips?: Record<string, string>;
  textClips?: Record<string, string>;
}

export interface ClipLookup {
  audioKey?: string;
  speaker?: string;
  text?: string;
}

export interface ClipBankOptions {
  manifestUrl: string;
  baseUrl?: string;
  maxCacheEntries?: number;
  retryCooldownMs?: number;
  now?: () => number;
  transform?: (key: string, buffer: AudioBuffer, context: AudioContext) => AudioBuffer;
}

export interface StartBufferOptions {
  gain?: number;
  seconds?: number;
}

export interface PlayBufferOptions extends StartBufferOptions {
  signal?: AbortSignal;
  fadeOutSeconds?: number;
}

export interface StartedBuffer {
  source: AudioBufferSourceNode;
  gainNode: GainNode;
  duration: number;
}

const DEFAULT_MAX_CACHE_ENTRIES = 96;
const DEFAULT_FADE_OUT_SECONDS = 0.03;
const DEFAULT_RETRY_COOLDOWN_MS = 15_000;

/** Canonical `speaker|text` lookup key for manifest `textClips`. */
export function normalizeSpeechKey(speaker: string | undefined, text: string): string {
  const cleanSpeaker = (speaker ?? "narrator").trim().toLowerCase() || "narrator";
  const cleanText = text.trim().replace(/\s+/g, " ");
  return `${cleanSpeaker}|${cleanText}`;
}

/** Starts an `AudioBuffer` on `output`, optionally truncating with a soft fade-out. */
export function startBuffer(
  context: AudioContext,
  output: AudioNode,
  buffer: AudioBuffer,
  { gain = 1, seconds = buffer.duration }: StartBufferOptions = {},
): StartedBuffer {
  const duration = Math.min(seconds, buffer.duration);
  const end = context.currentTime + duration;
  const gainNode = context.createGain();
  gainNode.gain.setValueAtTime(gain, context.currentTime);
  if (duration < buffer.duration) {
    gainNode.gain.setValueAtTime(gain, end - Math.min(0.05, duration * 0.45));
    gainNode.gain.linearRampToValueAtTime(0, end);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(gainNode);
  gainNode.connect(output);
  source.start();
  if (duration < buffer.duration) source.stop(end);
  return { source, gainNode, duration };
}

/** Plays an `AudioBuffer` to completion with click-free abort fade-out and headless safety timer. */
export async function playBuffer(
  context: AudioContext,
  output: AudioNode,
  buffer: AudioBuffer,
  {
    gain = 1,
    seconds = buffer.duration,
    signal,
    fadeOutSeconds = DEFAULT_FADE_OUT_SECONDS,
  }: PlayBufferOptions = {},
): Promise<void> {
  if (signal?.aborted) return;
  if (context.state === "suspended") context.resume?.().catch(() => {});
  const { source, gainNode, duration } = startBuffer(context, output, buffer, { gain, seconds });
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      clearTimeout(safetyTimer);
      signal?.removeEventListener("abort", onAbort);
      source.onended = null;
      resolve();
    };
    const onAbort = (): void => {
      try {
        const now = context.currentTime;
        // Read current gain before cancelling scheduled automation to avoid Safari 15.6 clicks.
        const current = gainNode.gain.value;
        gainNode.gain.cancelScheduledValues(now);
        gainNode.gain.setValueAtTime(current, now);
        gainNode.gain.linearRampToValueAtTime(0, now + fadeOutSeconds);
        source.stop(now + fadeOutSeconds + 0.005);
      } catch {
        // Source already stopped or context closed.
      }
      finish();
    };
    // Safety timeout settles the promise if headless Chrome or Safari drops `onended`.
    const safetyMs = Math.ceil(duration * 1000) + 300;
    const safetyTimer = setTimeout(() => {
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
      finish();
    }, safetyMs);
    source.onended = finish;
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });
}

/** Lazy MP3 decoder backed by a single-flight manifest loader and bounded LRU buffer cache. */
export class ClipBank {
  private readonly manifestUrl: string;
  private readonly baseUrl: string;
  private readonly maxCacheEntries: number;
  private readonly retryCooldownMs: number;
  private readonly now: () => number;
  private readonly transform?: (key: string, buffer: AudioBuffer, context: AudioContext) => AudioBuffer;
  private clips: Record<string, string> = {};
  private textClips: Record<string, string> = {};
  private readonly normalizedTextClips = new Map<string, string>();
  private manifestLoaded = false;
  private manifestPromise: Promise<void> | null = null;
  private nextRetryAt = 0;
  private readonly cache = new Map<string, AudioBuffer>();
  private readonly inFlight = new Map<string, Promise<AudioBuffer | null>>();

  constructor(options: ClipBankOptions) {
    this.manifestUrl = options.manifestUrl;
    this.baseUrl = options.baseUrl ?? "./";
    this.maxCacheEntries = Math.max(1, options.maxCacheEntries ?? DEFAULT_MAX_CACHE_ENTRIES);
    this.retryCooldownMs = Math.max(0, options.retryCooldownMs ?? DEFAULT_RETRY_COOLDOWN_MS);
    this.now = options.now ?? (() => Date.now());
    this.transform = options.transform;
  }

  get cacheSize(): number {
    return this.cache.size;
  }

  /** Replaces the active manifest synchronously (useful for preloaded manifests or tests). */
  setManifest(data: ClipManifest): void {
    this.clips = data.clips ? { ...data.clips } : {};
    this.textClips = data.textClips ? { ...data.textClips } : {};
    this.normalizedTextClips.clear();
    // Pre-index lowercased keys so manifest lookups survive minor punctuation/case differences.
    for (const [rawKey, clipPath] of Object.entries(this.textClips)) {
      const sepIndex = rawKey.includes("|") ? rawKey.indexOf("|") : rawKey.indexOf(":");
      if (sepIndex <= 0) continue;
      const spk = rawKey.slice(0, sepIndex).trim().toLowerCase() || "narrator";
      const txt = rawKey.slice(sepIndex + 1).trim().replace(/\s+/g, " ").toLowerCase();
      if (txt) this.normalizedTextClips.set(`${spk}|${txt}`, clipPath);
    }
    this.manifestLoaded = true;
    this.manifestPromise = null;
    this.nextRetryAt = 0;
  }

  /** Loads `manifestUrl` once with single-flight deduplication and retry cooldown after failure. */
  loadManifest(): Promise<void> {
    if (this.manifestLoaded) return Promise.resolve();
    if (this.manifestPromise) return this.manifestPromise;
    if (this.now() < this.nextRetryAt) return Promise.resolve();
    this.manifestPromise = this.fetchManifest().finally(() => {
      this.manifestPromise = null;
    });
    return this.manifestPromise;
  }

  private async fetchManifest(): Promise<void> {
    try {
      const resp = await fetch(this.manifestUrl);
      if (this.manifestLoaded) return;
      if (!resp.ok) {
        this.nextRetryAt = this.now() + this.retryCooldownMs;
        return;
      }
      this.setManifest((await resp.json()) as ClipManifest);
    } catch {
      if (!this.manifestLoaded) this.nextRetryAt = this.now() + this.retryCooldownMs;
    }
  }

  /** Looks up a clip path by string key, explicit `audioKey`, or `speaker|text` / `speaker:text`. */
  resolvePath(lookup: string | ClipLookup): string | undefined {
    if (typeof lookup === "string") return this.clips[lookup];
    if (lookup.audioKey && this.clips[lookup.audioKey]) return this.clips[lookup.audioKey];
    const cleanText = (lookup.text ?? "").trim().replace(/\s+/g, " ");
    if (!cleanText) return undefined;
    const speaker = (lookup.speaker ?? "narrator").trim().toLowerCase() || "narrator";
    return (
      this.textClips[`${speaker}|${cleanText}`] ??
      this.textClips[`${speaker}:${cleanText}`] ??
      this.normalizedTextClips.get(`${speaker}|${cleanText.toLowerCase()}`)
    );
  }

  /** Resolves, fetches, decodes, and LRU-caches the matching clip, or returns `null`. */
  async get(context: AudioContext, lookup: string | ClipLookup): Promise<AudioBuffer | null> {
    await this.loadManifest();
    const clipPath = this.resolvePath(lookup);
    if (!clipPath) return null;
    const transformKey = typeof lookup === "string" ? lookup : (lookup.audioKey ?? clipPath);
    const cacheKey = this.transform ? `${transformKey}\0${clipPath}` : clipPath;
    const cached = this.cache.get(cacheKey);
    if (cached) {
      this.cache.delete(cacheKey);
      this.cache.set(cacheKey, cached);
      return cached;
    }
    const existing = this.inFlight.get(cacheKey);
    if (existing) return existing;
    const job = this.fetchAndDecode(context, clipPath, transformKey, cacheKey);
    this.inFlight.set(cacheKey, job);
    try {
      return await job;
    } finally {
      this.inFlight.delete(cacheKey);
    }
  }

  /** Evicts all decoded audio buffers from the in-memory LRU cache. */
  clearCache(): void {
    this.cache.clear();
  }

  private async fetchAndDecode(
    context: AudioContext,
    clipPath: string,
    transformKey: string,
    cacheKey: string,
  ): Promise<AudioBuffer | null> {
    try {
      const response = await fetch(`${this.baseUrl}${clipPath}`);
      if (!response.ok) return null;
      const decoded = await context.decodeAudioData(await response.arrayBuffer());
      const buffer = this.transform ? this.transform(transformKey, decoded, context) : decoded;
      this.putCache(cacheKey, buffer);
      return buffer;
    } catch {
      return null;
    }
  }

  private putCache(key: string, buffer: AudioBuffer): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxCacheEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) this.cache.delete(oldestKey);
    }
    this.cache.set(key, buffer);
  }
}
