import assert from "node:assert/strict";
import { test } from "node:test";
import type { Mixer } from "@aadhyaa/core";
import { Voice } from "../sound/voice.ts";

test("voice_speechAndClips_ducksMusicAndUsesEnUsFallback", async () => {
  // Arrange: install lightweight Web Speech & Web Audio mocks tracking talking transitions
  const utterances: { text: string; lang: string; rate: number; pitch: number }[] = [];
  const talkingTransitions: boolean[] = [];
  let clipStarted = 0;
  const g = globalThis as unknown as Record<string, unknown>;
  const prevSynth = g.speechSynthesis;
  const prevUtt = g.SpeechSynthesisUtterance;

  class MockGain {
    gain = { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} };
    connect() {
      return this;
    }
  }
  class MockSource {
    buffer: AudioBuffer | null = null;
    onended: (() => void) | null = null;
    connect() {
      return new MockGain();
    }
    start() {
      clipStarted++;
      const ms = Math.max(1, Math.round((this.buffer?.duration ?? 0.01) * 1000));
      setTimeout(() => this.onended?.(), ms);
    }
    stop() {
      this.onended?.();
    }
  }
  class MockUtterance {
    text: string;
    lang = "";
    rate = 1;
    pitch = 1;
    onend: (() => void) | null = null;
    constructor(text: string) {
      this.text = text;
    }
  }
  g.SpeechSynthesisUtterance = MockUtterance;
  g.speechSynthesis = {
    speaking: false,
    pending: false,
    getVoices: () => [],
    cancel() {},
    speak(u: MockUtterance) {
      utterances.push({ text: u.text, lang: u.lang, rate: u.rate, pitch: u.pitch });
      u.onend?.();
    },
  };

  try {
    const fakeMixer = {
      context: {
        currentTime: 0,
        createGain: () => new MockGain(),
        createBufferSource: () => new MockSource(),
      },
      voice: new MockGain(),
      isOn: () => true,
      setTalking: (talking: boolean) => talkingTransitions.push(talking),
    } as unknown as Mixer;
    const voice = new Voice(fakeMixer);
    const fakeClips = new Map<string, AudioBuffer | null>([
      ["great_job", { duration: 0.02 } as AudioBuffer],
    ]);
    (voice as unknown as { clips: { get: (_ctx: AudioContext, n: string) => Promise<AudioBuffer | null> } }).clips = {
      get: async (_ctx: AudioContext, n: string) => fakeClips.get(n) ?? null,
    };

    // Act: speak an unrecorded phrase (falls back to Web Speech en-US) and a recorded clip
    voice.say({ kind: "prompt", parts: [{ say: "Tap any picture!" }] });
    await new Promise((r) => setTimeout(r, 30));
    voice.say({ kind: "celebration", parts: [{ clip: "great_job", say: "Great job!" }] });
    await new Promise((r) => setTimeout(r, 40));

    // Assert: music ducking toggled on/off per utterance, en-US preserved, clip bypassed Web Speech
    assert.equal(utterances.length, 1);
    assert.equal(utterances[0].text, "Tap any picture!");
    assert.equal(utterances[0].lang, "en-US");
    assert.equal(clipStarted, 1);
    assert.deepEqual(talkingTransitions, [true, false, true, false]);
  } finally {
    g.speechSynthesis = prevSynth;
    g.SpeechSynthesisUtterance = prevUtt;
  }
});
