import { MESM_SAMPLE_RATE, MesmTtsClient, supportsWasmSimd } from "@aadhyaa/tts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function computeRms(samples: Float32Array): number {
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    sumSq += sample * sample;
  }
  return Math.sqrt(sumSq / samples.length);
}

const errors: string[] = [];
addEventListener("error", (event) => errors.push(String(event.error ?? event.message)));
addEventListener("unhandledrejection", (event) => errors.push(String(event.reason)));

// 1. Headless Chrome supports WASM SIMD128.
assert(supportsWasmSimd() === true, "expected supportsWasmSimd() to be true in Chrome");

// 2. Real pdn.wasm + v3.pdn synthesis returns non-silent 24 kHz PCM.
const client = new MesmTtsClient();
const t0 = performance.now();
const pcm = await client.synth("Hello Aadhyaa!", { speed: 0.96 });
const firstMs = performance.now() - t0;

assert(pcm instanceof Float32Array, "expected Float32Array from MesmTtsClient.synth");
assert(pcm.length > 8000, `expected > 8000 PCM samples, got ${pcm.length}`);
const rms = computeRms(pcm);
assert(rms > 0.005, `expected audible non-zero RMS amplitude, got ${rms}`);

// 3. Repeated synthesis hits bounded LRU cache immediately.
const tCache0 = performance.now();
const cached = await client.synth("Hello Aadhyaa!", { speed: 0.96 });
const cacheMs = performance.now() - tCache0;
assert(cached === pcm, "expected identical cached Float32Array on repeat synth");
assert(cacheMs < 5, `expected cache hit in <5ms, took ${cacheMs.toFixed(2)}ms`);

// 4. AudioContext playback and AbortSignal cancellation complete cleanly.
const ctx = new AudioContext();
const abortController = new AbortController();
setTimeout(() => abortController.abort(), 30);
const spokeAborted = await client.speak(ctx, ctx.destination, "Hello Aadhyaa!", {
  speed: 0.96,
  gain: 0.8,
  signal: abortController.signal,
});
assert(spokeAborted === true, "expected speak() to return true when handled by mesm-tts");

const spokeShort = await client.speak(ctx, ctx.destination, "Hi!", { speed: 1.2 });
assert(spokeShort === true, "expected short speak() to succeed via mesm-tts");

// 5. Missing/disabled runtime degrades cleanly without throwing.
const unavailable = new MesmTtsClient({ entryUrls: [] });
assert((await unavailable.synth("Hello")) === null, "expected null when no entryUrls configured");
assert(
  (await unavailable.speak(ctx, ctx.destination, "Hello")) === false,
  "expected false when no entryUrls configured",
);

// Keep sample rate constant verified against expected 24 kHz output.
assert(MESM_SAMPLE_RATE === 24000, `expected 24000 Hz sample rate, got ${MESM_SAMPLE_RATE}`);
await ctx.close();

if (errors.length > 0) {
  throw new Error(`unexpected browser errors:\n${errors.join("\n")}`);
}

console.log(
  `[mesm-tts chrome test] first=${firstMs.toFixed(1)}ms cache=${cacheMs.toFixed(2)}ms samples=${pcm.length} rms=${rms.toFixed(4)}`,
);
