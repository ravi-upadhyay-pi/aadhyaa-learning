/**
 * Speaks lines made of parts. A part is one of:
 *
 * - `{ sound: 'sh', level }`, the sound a letter makes
 * - `{ blend: ['c', 'a', 't'], word }`, sounds run together, then the whole word if given
 * - `{ word }` or `{ number }`, from a recording if there is one
 * - `{ say }` or `{ clip, say }`, a recorded clip if present, otherwise the browser's voice
 * - `{ gap }`, a pause in milliseconds
 */
import { mesmTts, type MesmTtsClient } from '@aadhyaa/tts';
import { Clips } from './clips.ts';
import { playLetterSound } from './letter_sounds.ts';
import type { Mixer } from './mixer.ts';
import { type VoiceKind, VoiceQueue } from './voice_queue.ts';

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

const FADE_SECONDS = 0.035;
const BLEND_SECONDS = 1.1;

export class Voice {
  private mixer: Mixer;
  private tts: MesmTtsClient;
  private warmedUp = false;
  private clips: Clips | null = null;
  private queue: VoiceQueue<VoicePart[]>;

  constructor(mixer: Mixer, tts: MesmTtsClient = mesmTts) {
    this.mixer = mixer;
    this.tts = tts;
    this.queue = new VoiceQueue<VoicePart[]>((parts, signal) => this.speakLine(parts, signal));
  }

  unlock(): void {
    if (this.mixer.context) this.clips = new Clips(this.mixer.context);
  }

  warmup(): void {
    if (this.warmedUp || typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
    this.warmedUp = true;
    try {
      const silent = new SpeechSynthesisUtterance('');
      silent.volume = 0;
      speechSynthesis.speak(silent);
    } catch {
      // Ignore if speech synthesis is unavailable.
    }
  }

  get isBusy(): boolean {
    return this.queue.isBusy;
  }

  /** Says a line. `VoiceQueue` explains its `kind`. */
  say(line: VoiceLine): void {
    if (this.mixer.isOn('voice')) this.queue.say(line);
  }

  stop(): void {
    this.queue.stop();
  }

  private async speakLine(parts: VoicePart[], signal: AbortSignal): Promise<void> {
    const { context, voice } = this.mixer;
    if (!context) return;
    const output = new GainNode(context, { gain: 1 });
    output.connect(voice);
    signal.addEventListener('abort', () => {
      output.gain.setValueAtTime(1, context.currentTime);
      output.gain.linearRampToValueAtTime(0, context.currentTime + FADE_SECONDS);
    });
    for (const part of parts) {
      if (signal.aborted) return;
      await this.speakPart(part, output, signal);
    }
  }

  private async speakPart({ gap, say, clip, sound, level, blend, word, number }: VoicePart, output: AudioNode, signal: AbortSignal): Promise<void> {
    if (gap !== undefined) return wait(gap, signal);
    if (clip || say) {
      const clipName = clip ?? (say ? clipKeyFor(say) : '');
      if (clipName && this.clips) {
        const recorded = await this.clips.get(clipName);
        if (signal.aborted) return;
        if (recorded) {
          await wait(this.playClip(recorded, output) * 1000, signal);
          return;
        }
      }
      if (say) await this.speakFallback(say, { speed: 0.96, rate: 0.9, pitch: 1.1 }, output, signal);
      return;
    }
    if (sound) return this.speakSound(sound, { level }, output, signal);
    if (blend) return this.speakBlend(blend, word, output, signal);
    if (number !== undefined) return this.speakClip(`n_${number}`, String(number), output, signal);
    if (word !== undefined) return this.speakClip(word.toLowerCase().replace(/[^a-z-]/g, ''), word, output, signal);
  }

  private async speakClip(name: string, text: string, output: AudioNode, signal: AbortSignal): Promise<void> {
    const clip = this.clips ? await this.clips.get(name) : null;
    if (signal.aborted) return;
    if (clip) await wait(this.playClip(clip, output) * 1000, signal);
    else await this.speakFallback(text, { speed: 0.92, rate: 0.82, pitch: 1.16 }, output, signal);
  }

  private async speakFallback(
    text: string,
    { speed, rate, pitch }: { speed: number; rate: number; pitch: number },
    output: AudioNode,
    signal: AbortSignal,
  ): Promise<void> {
    const context = this.mixer.context;
    if (context) {
      const spoke = await this.tts.speak(context, output, text, { speed, signal });
      if (spoke || signal.aborted) return;
    }
    await speakText(text, { rate, pitch }, signal);
  }

  /** Plays a recording, or only its first `seconds`, and returns how long that takes. */
  private playClip(clip: AudioBuffer, output: AudioNode, { level = 1, seconds = clip.duration }: { level?: number; seconds?: number } = {}): number {
    const context = this.mixer.context!;
    const length = Math.min(seconds, clip.duration);
    const end = context.currentTime + length;
    const volume = new GainNode(context, { gain: level });
    if (length < clip.duration) {
      volume.gain.setValueAtTime(level, end - Math.min(0.05, length * 0.45));
      volume.gain.linearRampToValueAtTime(0, end);
    }
    const source = new AudioBufferSourceNode(context, { buffer: clip });
    source.connect(volume).connect(output);
    source.start();
    source.stop(end);
    return length;
  }

  private async speakSound(sound: string, { level }: { level?: number }, output: AudioNode, signal: AbortSignal): Promise<void> {
    const clip = await this.clipOf(sound);
    if (signal.aborted) return;
    const seconds = clip ? this.playClip(clip, output, { level }) : playLetterSound(this.mixer, output, sound, { level });
    await wait(seconds * 1000, signal);
  }

  /** `ck` sounds just like `k`. */
  private clipOf(sound: string): Promise<AudioBuffer | null> {
    return this.clips ? this.clips.get(sound === 'ck' ? 'k' : sound) : Promise.resolve(null);
  }

  /** Every blend takes the same time, however many sounds it has. */
  private async speakBlend(sounds: string[], word: string | undefined, output: AudioNode, signal: AbortSignal): Promise<void> {
    const clips = await Promise.all(sounds.map((sound) => this.clipOf(sound)));
    const step = BLEND_SECONDS / sounds.length;
    for (const [i, clip] of clips.entries()) {
      if (signal.aborted) return;
      if (clip) this.playClip(clip, output, { seconds: step + 0.06 });
      else playLetterSound(this.mixer, output, sounds[i], { stretch: 0.8 });
      await wait(step * 1000, signal);
    }
    if (!word) return;
    await wait(120, signal);
    if (!signal.aborted) await this.speakPart({ word }, output, signal);
  }
}

export function clipKeyFor(say: string): string {
  return say.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

/** Resolves after `ms`, or as soon as `signal` aborts. */
function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((done) => {
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      done();
    }, { once: true });
  });
}

/** The friendliest English voice the browser has. Browsers may find voices some time after loading. */
function findVoice(): SpeechSynthesisVoice | undefined {
  const score = ({ lang, name }: SpeechSynthesisVoice): number => (/^en[-_]US/i.test(lang) ? 2 : 0)
    + (/google us english|samantha|jenny|aria|ava|natural/i.test(name) ? 3 : 0);
  return speechSynthesis.getVoices()
    .filter(({ lang }) => /^en/i.test(lang))
    .sort((a, b) => score(b) - score(a))[0];
}

let lastCancelledAt = -Infinity;
const CANCEL_SETTLE_MS = 45;

/** Speaks via browser synthesis, keeping `en-US` even before iOS Safari populates `getVoices()`. */
async function speakText(text: string, { rate, pitch }: { rate: number; pitch: number }, signal: AbortSignal): Promise<void> {
  if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
  const sinceCancel = performance.now() - lastCancelledAt;
  if (sinceCancel < CANCEL_SETTLE_MS) {
    await wait(CANCEL_SETTLE_MS - sinceCancel, signal);
    if (signal.aborted) return;
  }
  const voice = findVoice();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voice?.lang || 'en-US';
  if (voice) utterance.voice = voice;
  utterance.rate = rate;
  utterance.pitch = pitch;
  const ended = new Promise<void>((done) => {
    utterance.onend = () => done();
    utterance.onerror = () => done();
  });
  signal.addEventListener('abort', () => {
    if (speechSynthesis.speaking || speechSynthesis.pending) {
      lastCancelledAt = performance.now();
      speechSynthesis.cancel();
    }
  }, { once: true });
  speechSynthesis.speak(utterance);
  // Some browsers never report the end.
  await Promise.race([ended, wait(1500 + text.length * 90, signal)]);
}
