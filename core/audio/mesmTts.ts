/**
 * Compact WebAssembly neural TTS client wrapping the vendored Apache-2.0
 * `mesmertech/mesm-tts` v3 (`paradee.mjs`) runtime.
 *
 * Safari 15.6 / iPadOS 15.8 safe: checks WASM SIMD128 support before touching
 * the network or instantiating WASM, and lazily loads `paradee.mjs` at runtime
 * so Rolldown never bundles the WASM runtime into app chunks.
 */

export const MESM_SAMPLE_RATE = 24000;

const DEFAULT_ENTRY_URLS = ["../tts/paradee.mjs", "./tts/paradee.mjs"] as const;
const DEFAULT_MAX_CACHE_ENTRIES = 64;
const FADE_OUT_SECONDS = 0.03;
const MIN_SPEED = 0.5;
const MAX_SPEED = 2.0;

// Minimal valid WebAssembly module exercising standardized SIMD128 (v128 + i8x16.popcnt).
const SIMD_TEST_WASM = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15,
  253, 98, 11,
]);

interface ParadeeInstance {
  readonly sampleRate: number;
  synth(text: string, options?: { speed?: number }): Promise<Float32Array>;
}

interface ParadeeModule {
  loadParadee(options?: { model?: string; warmup?: boolean }): Promise<ParadeeInstance>;
}

export interface MesmSynthOptions {
  speed?: number;
}

export interface MesmSpeakOptions {
  speed?: number;
  gain?: number;
  signal?: AbortSignal;
}

export interface MesmTtsClientOptions {
  entryUrls?: readonly string[];
  model?: string;
  maxCacheEntries?: number;
}

let cachedSimdSupport: boolean | null = null;

/** Returns true when the runtime supports standardized WebAssembly SIMD128. */
export function supportsWasmSimd(): boolean {
  if (cachedSimdSupport !== null) return cachedSimdSupport;
  if (typeof WebAssembly === "undefined" || typeof WebAssembly.validate !== "function") {
    cachedSimdSupport = false;
    return false;
  }
  try {
    cachedSimdSupport = WebAssembly.validate(SIMD_TEST_WASM);
  } catch {
    cachedSimdSupport = false;
  }
  return cachedSimdSupport;
}

/** Lazy singleton-friendly client for local 24 kHz neural speech synthesis via `mesm-tts` v3. */
export class MesmTtsClient {
  private readonly entryUrls: readonly string[];
  private readonly model: string;
  private readonly maxCacheEntries: number;
  private enginePromise: Promise<ParadeeInstance | null> | null = null;
  private readonly cache = new Map<string, Float32Array>();
  private readonly inFlight = new Map<string, Promise<Float32Array | null>>();
  private synthChain: Promise<void> = Promise.resolve();

  constructor(options: MesmTtsClientOptions = {}) {
    this.entryUrls = options.entryUrls ?? DEFAULT_ENTRY_URLS;
    this.model = options.model ?? "v3";
    this.maxCacheEntries = Math.max(1, options.maxCacheEntries ?? DEFAULT_MAX_CACHE_ENTRIES);
  }

  /** Synthesizes English text into 24 kHz mono PCM, or returns `null` when unavailable. */
  async synth(text: string, options: MesmSynthOptions = {}): Promise<Float32Array | null> {
    const trimmed = text.trim();
    if (!trimmed || !supportsWasmSimd()) return null;
    const speed = clampSpeed(options.speed);
    const key = `${speed.toFixed(2)}:${trimmed}`;
    const cached = this.cache.get(key);
    if (cached) {
      this.cache.delete(key);
      this.cache.set(key, cached);
      return cached;
    }
    const pending = this.inFlight.get(key);
    if (pending) return pending;
    const job = this.runSynth(trimmed, speed, key);
    this.inFlight.set(key, job);
    try {
      return await job;
    } finally {
      this.inFlight.delete(key);
    }
  }

  /**
   * Synthesizes and plays `text` through `output` on `ctx` with crisp abort fade-out.
   * Returns `true` when handled by neural WASM TTS, or `false` so callers fall back cleanly.
   */
  async speak(
    ctx: AudioContext,
    output: AudioNode,
    text: string,
    options: MesmSpeakOptions = {},
  ): Promise<boolean> {
    const { speed, gain = 1, signal } = options;
    if (signal?.aborted) return false;
    const pcm = await this.synth(text, { speed });
    if (!pcm || pcm.length === 0) return false;
    if (signal?.aborted) return true;
    try {
      if (ctx.state === "suspended") ctx.resume?.().catch(() => {});
      const buffer = ctx.createBuffer(1, pcm.length, MESM_SAMPLE_RATE);
      buffer.getChannelData(0).set(pcm);
      const gainNode = ctx.createGain();
      gainNode.gain.setValueAtTime(gain, ctx.currentTime);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(gainNode);
      gainNode.connect(output);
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
            const now = ctx.currentTime;
            gainNode.gain.cancelScheduledValues(now);
            gainNode.gain.setValueAtTime(gainNode.gain.value, now);
            gainNode.gain.linearRampToValueAtTime(0, now + FADE_OUT_SECONDS);
            source.stop(now + FADE_OUT_SECONDS + 0.005);
          } catch {
            // Source already stopped or context closed.
          }
          finish();
        };
        // Guard against suspended headless contexts where `onended` never fires.
        const safetyMs = Math.ceil((pcm.length / MESM_SAMPLE_RATE) * 1000) + 300;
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
        source.start(0);
      });
      return true;
    } catch {
      return false;
    }
  }

  /** Clears the cached PCM audio map. */
  clearCache(): void {
    this.cache.clear();
  }

  private async runSynth(text: string, speed: number, key: string): Promise<Float32Array | null> {
    const engine = await this.loadEngine();
    if (!engine) return null;
    let result: Float32Array | null = null;
    const task = this.synthChain.then(async () => {
      try {
        const pcm = await engine.synth(text, { speed });
        if (pcm && pcm.length > 0) result = pcm;
      } catch {
        result = null;
      }
    });
    this.synthChain = task.then(
      () => undefined,
      () => undefined,
    );
    await task;
    if (result) this.putCache(key, result);
    return result;
  }

  private putCache(key: string, pcm: Float32Array): void {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxCacheEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) this.cache.delete(oldestKey);
    }
    this.cache.set(key, pcm);
  }

  private loadEngine(): Promise<ParadeeInstance | null> {
    if (this.enginePromise) return this.enginePromise;
    const pending = this.tryLoadEngine().then((engine) => {
      if (!engine && supportsWasmSimd() && this.enginePromise === pending) {
        this.enginePromise = null;
      }
      return engine;
    });
    this.enginePromise = pending;
    return pending;
  }

  private async tryLoadEngine(): Promise<ParadeeInstance | null> {
    if (!supportsWasmSimd()) return null;
    for (const url of resolveCandidateUrls(this.entryUrls)) {
      try {
        const mod = await importParadee(url);
        if (typeof mod.loadParadee !== "function") continue;
        return await mod.loadParadee({ model: this.model, warmup: true });
      } catch {
        // Try next candidate path (e.g. `../tts/` on site vs `./tts/` in standalone dev/test).
      }
    }
    return null;
  }
}

/** Shared lazy neural TTS instance reused across Letter Cove and Storytime Theater. */
export const mesmTts = new MesmTtsClient();

function clampSpeed(speed: number | undefined): number {
  const value = speed ?? 1;
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX_SPEED, Math.max(MIN_SPEED, value));
}

function resolveCandidateUrls(entryUrls: readonly string[]): string[] {
  if (entryUrls.length === 0) return [];
  const hasHttpLocation =
    typeof location !== "undefined" &&
    typeof location.href === "string" &&
    (location.protocol === "http:" || location.protocol === "https:");
  const resolved: string[] = [];
  const seen = new Set<string>();
  for (const raw of entryUrls) {
    let href: string;
    if (/^https?:\/\//i.test(raw) || /^file:\/\//i.test(raw)) {
      href = raw;
    } else if (hasHttpLocation) {
      try {
        href = new URL(raw, location.href).href;
      } catch {
        continue;
      }
    } else {
      continue;
    }
    if (!seen.has(href)) {
      seen.add(href);
      resolved.push(href);
    }
  }
  return resolved;
}

async function importParadee(url: string): Promise<ParadeeModule> {
  // Dynamic string variable keeps Rolldown from bundling the runtime WASM loader.
  return (await import(/* @vite-ignore */ url)) as ParadeeModule;
}
