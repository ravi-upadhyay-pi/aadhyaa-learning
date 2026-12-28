/** Unified neural-WASM-then-Web-Speech fallback engine with cancel-settle and safety timeouts. */
import { mesmTts, type MesmTtsClient } from "./mesmTts";

export interface FallbackSpeechOptions {
  context?: AudioContext | null;
  output?: AudioNode | null;
  tts?: MesmTtsClient;
  lang?: string;
  speed?: number;
  rate?: number;
  pitch?: number;
  signal?: AbortSignal;
}

// Chrome and Safari can silently drop an utterance queued in the same tick right after cancel().
const CANCEL_SETTLE_MS = 45;
let lastCancelledAt = -Infinity;
let webSpeechWarmedUp = false;

/** Resolves after `ms`, or immediately when `signal` aborts. */
export function waitAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.resolve();
  return new Promise((done) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      done();
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      done();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** One-shot silent Web Speech utterance on first tap to unlock iOS Safari speech synthesis. */
export function warmupWebSpeech(): void {
  if (webSpeechWarmedUp) return;
  const synth = getSpeechSynthesis();
  const Utterance = getUtteranceCtor();
  if (!synth || !Utterance) return;
  webSpeechWarmedUp = true;
  try {
    const silent = new Utterance("");
    silent.volume = 0;
    synth.speak(silent);
  } catch {
    // Ignore if speech synthesis is unavailable.
  }
}

/** Cancels active or pending Web Speech utterances and records cancel time for settle guarding. */
export function cancelWebSpeech(): void {
  const synth = getSpeechSynthesis();
  if (!synth || (!synth.speaking && !synth.pending)) return;
  try {
    lastCancelledAt = performance.now();
    synth.cancel();
  } catch {
    // Ignore restricted browser speech errors.
  }
}

/** Speaks `text` via neural WASM TTS for English, falling back cleanly to Web Speech for other languages or older devices. */
export async function speakWithFallback(
  text: string,
  options: FallbackSpeechOptions = {},
): Promise<void> {
  const trimmed = text.trim();
  const { signal } = options;
  if (!trimmed || signal?.aborted) return;
  const lang = options.lang ?? "en-US";
  if (/^en\b/i.test(lang) && options.context) {
    const output = options.output ?? options.context.destination;
    const tts = options.tts ?? mesmTts;
    const spoke = await tts.speak(options.context, output, trimmed, {
      speed: options.speed ?? options.rate ?? 1,
      signal,
    });
    if (spoke || signal?.aborted) return;
  }
  await speakWebSpeech(trimmed, {
    lang,
    rate: options.rate ?? 1,
    pitch: options.pitch ?? 1,
    signal,
  });
}

async function speakWebSpeech(
  text: string,
  { lang, rate, pitch, signal }: { lang: string; rate: number; pitch: number; signal?: AbortSignal },
): Promise<void> {
  const synth = getSpeechSynthesis();
  const Utterance = getUtteranceCtor();
  if (!synth || !Utterance || signal?.aborted) return;
  const sinceCancel = performance.now() - lastCancelledAt;
  if (sinceCancel < CANCEL_SETTLE_MS) {
    await waitAbortable(CANCEL_SETTLE_MS - sinceCancel, signal);
    if (signal?.aborted) return;
  }
  const voice = findBestVoice(synth, lang);
  const utterance = new Utterance(text);
  utterance.lang = voice?.lang || lang;
  if (voice) utterance.voice = voice;
  utterance.rate = rate;
  utterance.pitch = pitch;
  const ended = new Promise<void>((done) => {
    utterance.onend = () => done();
    utterance.onerror = () => done();
  });
  const onAbort = (): void => cancelWebSpeech();
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    synth.speak(utterance);
    // Guard against browsers that occasionally drop `onend`.
    await Promise.race([ended, waitAbortable(1500 + text.length * 90, signal)]);
  } catch {
    // Ignore restricted browser speech errors.
  } finally {
    signal?.removeEventListener("abort", onAbort);
  }
}

/** Picks the highest-scoring browser voice matching `targetLang`, preferring natural/local English voices. */
function findBestVoice(synth: SpeechSynthesis, targetLang: string): SpeechSynthesisVoice | undefined {
  const prefix = targetLang.slice(0, 2).toLowerCase();
  const normalizedTarget = targetLang.replace("_", "-").toLowerCase();
  const score = ({ lang, name }: SpeechSynthesisVoice): number =>
    (lang.replace("_", "-").toLowerCase() === normalizedTarget ? 2 : 0) +
    (/google us english|samantha|jenny|aria|ava|natural|google/i.test(name) ? 3 : 0);
  return synth
    .getVoices()
    .filter(({ lang }) => lang.toLowerCase().startsWith(prefix))
    .sort((a, b) => score(b) - score(a))[0];
}

function getSpeechSynthesis(): SpeechSynthesis | undefined {
  if (typeof window !== "undefined" && "speechSynthesis" in window) return window.speechSynthesis;
  return typeof speechSynthesis !== "undefined" ? speechSynthesis : undefined;
}

function getUtteranceCtor(): typeof SpeechSynthesisUtterance | undefined {
  if (typeof window !== "undefined" && "SpeechSynthesisUtterance" in window) {
    return window.SpeechSynthesisUtterance;
  }
  return typeof SpeechSynthesisUtterance !== "undefined" ? SpeechSynthesisUtterance : undefined;
}
