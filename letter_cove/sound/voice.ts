/**
 * Speaks Letter Cove lines made of phonics, blends, words, numbers, and clips,
 * driving ambient music ducking via the shared `VoiceQueue` busy callback.
 */
import {
  ClipBank,
  VoiceQueue,
  mesmTts,
  playBuffer,
  speakWithFallback,
  waitAbortable,
  warmupWebSpeech,
  type MesmTtsClient,
  type Mixer,
  type VoiceKind,
} from "@aadhyaa/core";
import { DEFAULT_COVE_ASSET_BASE, coveAsset } from "../shared/assets";
import { playLetterSound } from "./letter_sounds";

export interface VoicePart {
  gap?: number;
  say?: string;
  clip?: string;
  sound?: string;
  level?: number;
  blend?: string[];
  word?: string;
  number?: number;
}

export interface VoiceLine {
  kind: VoiceKind;
  parts: VoicePart[];
  key?: string;
  lockMs?: number;
}

export interface VoiceOptions {
  tts?: MesmTtsClient;
  assetBase?: string;
}

const FADE_SECONDS = 0.035;
const FADE_DISCONNECT_MS = Math.ceil(FADE_SECONDS * 1000) + 10;
const BLEND_SECONDS = 1.1;
// Stop consonants must be trimmed short so "b" does not ring into "buh".
const SHORT_SOUNDS = new Set(["b", "c", "d", "g", "j", "k", "p", "q", "t"]);
const SHORT_SECONDS = 0.14;

export class Voice {
  private readonly mixer: Mixer;
  private readonly tts: MesmTtsClient;
  private clips: Pick<ClipBank, "get">;
  private readonly queue: VoiceQueue<VoicePart[]>;

  constructor(mixer: Mixer, options: VoiceOptions = {}) {
    this.mixer = mixer;
    this.tts = options.tts ?? mesmTts;
    const base = options.assetBase ?? DEFAULT_COVE_ASSET_BASE;
    this.clips = new ClipBank({
      manifestUrl: coveAsset("audio/phonemes.json", base),
      baseUrl: `${coveAsset("audio", base)}/`,
      transform: shortenStopSound,
    });
    this.queue = new VoiceQueue<VoicePart[]>((parts, signal) => this.speakLine(parts, signal), {
      onBusyChange: (busy) => this.mixer.setTalking(busy),
    });
  }

  warmup(): void {
    warmupWebSpeech();
  }

  get isBusy(): boolean {
    return this.queue.isBusy;
  }

  /** Resolves once the currently spoken and queued lines finish or stop. */
  whenIdle(): Promise<void> {
    return this.queue.whenIdle();
  }

  /** Queues a line according to `VoiceQueue` priority rules. */
  say(line: VoiceLine): void {
    if (this.mixer.isOn("voice")) this.queue.say(line);
  }

  stop(): void {
    this.queue.stop();
  }

  private async speakLine(parts: VoicePart[], signal: AbortSignal): Promise<void> {
    const { context, voice } = this.mixer;
    if (!context || signal.aborted) return;
    const output = context.createGain();
    output.gain.value = 1;
    output.connect(voice);
    const onAbort = (): void => {
      output.gain.setValueAtTime(1, context.currentTime);
      output.gain.linearRampToValueAtTime(0, context.currentTime + FADE_SECONDS);
    };
    signal.addEventListener("abort", onAbort, { once: true });
    try {
      for (const part of parts) {
        if (signal.aborted) return;
        await this.speakPart(part, output, signal);
      }
    } finally {
      signal.removeEventListener("abort", onAbort);
      // Wait past the abort ramp before disconnecting so fade-out finishes without a click.
      if (signal.aborted) setTimeout(() => output.disconnect(), FADE_DISCONNECT_MS);
      else output.disconnect();
    }
  }

  private async speakPart(
    { gap, say, clip, sound, level, blend, word, number }: VoicePart,
    output: AudioNode,
    signal: AbortSignal,
  ): Promise<void> {
    if (gap !== undefined) return waitAbortable(gap, signal);
    if (clip || say) {
      const clipName = clip ?? (say ? clipKeyFor(say) : "");
      const recorded = clipName ? await this.getClip(clipName) : null;
      if (signal.aborted) return;
      if (recorded) {
        await playBuffer(this.mixer.context!, output, recorded, { signal });
        return;
      }
      if (say) await this.speakFallback(say, { speed: 0.96, rate: 0.9, pitch: 1.1 }, output, signal);
      return;
    }
    if (sound) return this.speakSound(sound, { level }, output, signal);
    if (blend) return this.speakBlend(blend, word, output, signal);
    if (number !== undefined) return this.speakClip(`n_${number}`, String(number), output, signal);
    if (word !== undefined) return this.speakClip(word.toLowerCase().replace(/[^a-z-]/g, ""), word, output, signal);
  }

  private async speakClip(name: string, text: string, output: AudioNode, signal: AbortSignal): Promise<void> {
    const clip = await this.getClip(name);
    if (signal.aborted) return;
    if (clip) await playBuffer(this.mixer.context!, output, clip, { signal });
    else await this.speakFallback(text, { speed: 0.92, rate: 0.82, pitch: 1.16 }, output, signal);
  }

  private speakFallback(
    text: string,
    { speed, rate, pitch }: { speed: number; rate: number; pitch: number },
    output: AudioNode,
    signal: AbortSignal,
  ): Promise<void> {
    return speakWithFallback(text, {
      context: this.mixer.context,
      output,
      tts: this.tts,
      speed,
      rate,
      pitch,
      signal,
    });
  }

  private async speakSound(
    sound: string,
    { level }: { level?: number },
    output: AudioNode,
    signal: AbortSignal,
  ): Promise<void> {
    const clip = await this.clipOf(sound);
    if (signal.aborted) return;
    if (clip) {
      await playBuffer(this.mixer.context!, output, clip, { gain: level, signal });
      return;
    }
    const seconds = playLetterSound(this.mixer, output, sound, { level });
    await waitAbortable(seconds * 1000, signal);
  }

  /** `ck` sounds just like `k`. */
  private clipOf(sound: string): Promise<AudioBuffer | null> {
    return this.getClip(sound === "ck" ? "k" : sound);
  }

  private getClip(name: string): Promise<AudioBuffer | null> {
    const context = this.mixer.context;
    return context ? this.clips.get(context, name) : Promise.resolve(null);
  }

  /** Every blend takes the same total time, regardless of sound count. */
  private async speakBlend(
    sounds: string[],
    word: string | undefined,
    output: AudioNode,
    signal: AbortSignal,
  ): Promise<void> {
    const clips = await Promise.all(sounds.map((sound) => this.clipOf(sound)));
    const step = BLEND_SECONDS / sounds.length;
    for (const [i, clip] of clips.entries()) {
      if (signal.aborted) return;
      if (clip) void playBuffer(this.mixer.context!, output, clip, { seconds: step + 0.06, signal });
      else playLetterSound(this.mixer, output, sounds[i], { stretch: 0.8 });
      await waitAbortable(step * 1000, signal);
    }
    if (!word) return;
    await waitAbortable(120, signal);
    if (!signal.aborted) await this.speakPart({ word }, output, signal);
  }
}

/** Normalizes spoken prompts into `phonemes.json` manifest clip keys. */
export function clipKeyFor(say: string): string {
  return say.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/** Trims stop-consonant recordings to a crisp burst with short fade edges to avoid trailing vowel hum. */
function shortenStopSound(name: string, recording: AudioBuffer, context: AudioContext): AudioBuffer {
  if (!SHORT_SOUNDS.has(name)) return recording;
  const { sampleRate, numberOfChannels } = recording;
  const firstLoud = recording.getChannelData(0).findIndex((sample) => Math.abs(sample) > 0.015);
  const start = Math.max(0, firstLoud - Math.floor(sampleRate * 0.004));
  const length = Math.min(Math.floor(sampleRate * SHORT_SECONDS), recording.length - start);
  const fadeIn = Math.floor(sampleRate * 0.004);
  const fadeOut = Math.floor(sampleRate * 0.022);
  const short = context.createBuffer(numberOfChannels, length, sampleRate);
  for (let channel = 0; channel < numberOfChannels; channel++) {
    const samples = short.getChannelData(channel);
    samples.set(recording.getChannelData(channel).subarray(start, start + length));
    for (let i = 0; i < length; i++) {
      samples[i] *= Math.min(1, i / fadeIn, (length - 1 - i) / fadeOut);
    }
  }
  return short;
}
