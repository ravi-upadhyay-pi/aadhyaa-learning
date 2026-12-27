import assert from 'node:assert/strict';
import type { Mixer } from '../sound/mixer.ts';
import { Voice } from '../sound/voice.ts';
import { VoiceQueue, type VoiceKind } from '../sound/voice_queue.ts';

/** Says lines that last until `finish` is called, at a time set by `clock.now`. */
function startQueue() {
  const clock = { now: 1000 };
  const spoken: string[] = [];
  let finish!: () => void;
  const queue = new VoiceQueue<string>((parts, signal) => new Promise<void>((done) => {
    spoken.push(parts);
    finish = done;
    signal.addEventListener('abort', () => done());
  }), () => clock.now);
  const say = (kind: VoiceKind, parts: string, options?: { key?: string; lockMs?: number }) => queue.say({ kind, parts, ...options });
  const settle = () => new Promise<void>((done) => setTimeout(done));
  return { clock, spoken, queue, say, finish: () => { finish(); return settle(); } };
}

// A tap is answered at once, even in the middle of a question.
{
  const { spoken, say, queue, finish } = startQueue();
  say('prompt', 'spell cat');
  say('answer', 'c');
  say('answer', 'a');
  assert.deepEqual(spoken, ['spell cat', 'c', 'a']);
  await finish();
  assert.equal(queue.isBusy, false);
}

// The start of a correction cannot be tapped away.
{
  const { clock, spoken, say } = startQueue();
  say('correction', 'almost', { lockMs: 600 });
  clock.now += 599;
  say('answer', 'too soon');
  clock.now += 1;
  say('answer', 'later');
  assert.deepEqual(spoken, ['almost', 'later']);
}

// Celebrations follow each other, and a new question replaces all of them.
{
  const { spoken, say, finish } = startQueue();
  say('celebration', 'cat!');
  say('celebration', 'great job');
  assert.deepEqual(spoken, ['cat!']);
  await finish();
  assert.deepEqual(spoken, ['cat!', 'great job']);
  say('celebration', 'never said');
  say('prompt', 'spell hat');
  await finish();
  assert.deepEqual(spoken, ['cat!', 'great job', 'spell hat']);
}

// A repeated question does not start over.
{
  const { clock, spoken, say, finish } = startQueue();
  say('prompt', 'find a', { key: 'a' });
  clock.now += 5000;
  say('prompt', 'find a', { key: 'a' });
  assert.equal(spoken.length, 1);
  await finish();
  say('prompt', 'find a', { key: 'a' });
  assert.equal(spoken.length, 2);
}

// iOS 15 Safari speech fallback: empty getVoices() must still speak with lang = 'en-US',
// and recorded clips override speechSynthesis cleanly.
{
  const utterances: { text: string; lang: string; rate: number; pitch: number }[] = [];
  let clipStarted = 0;
  const g = globalThis as unknown as Record<string, unknown>;
  const prevSynth = g.speechSynthesis;
  const prevUtt = g.SpeechSynthesisUtterance;
  const prevGain = g.GainNode;
  const prevSource = g.AudioBufferSourceNode;

  class MockGain {
    gain = { setValueAtTime() {}, linearRampToValueAtTime() {} };
    connect() { return this; }
  }
  class MockSource {
    connect() { return new MockGain(); }
    start() { clipStarted++; }
    stop() {}
  }
  class MockUtterance {
    text: string;
    lang = '';
    rate = 1;
    pitch = 1;
    onend: (() => void) | null = null;
    constructor(text: string) { this.text = text; }
  }
  g.GainNode = MockGain;
  g.AudioBufferSourceNode = MockSource;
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
      context: { currentTime: 0 },
      voice: new MockGain(),
      isOn: () => true,
    } as unknown as Mixer;
    const voice = new Voice(fakeMixer);
    voice.unlock();
    const fakeClips = new Map<string, AudioBuffer | null>([
      ['great_job', { duration: 0.02 } as AudioBuffer],
    ]);
    (voice as unknown as { clips: { get: (n: string) => Promise<AudioBuffer | null> } }).clips = {
      get: async (n: string) => fakeClips.get(n) ?? null,
    };

    voice.say({ kind: 'prompt', parts: [{ say: 'Tap any picture!' }] });
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(utterances.length, 1);
    assert.equal(utterances[0].text, 'Tap any picture!');
    assert.equal(utterances[0].lang, 'en-US');

    voice.say({ kind: 'celebration', parts: [{ clip: 'great_job', say: 'Great job!' }] });
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(clipStarted, 1);
    assert.equal(utterances.length, 1);
  } finally {
    g.speechSynthesis = prevSynth;
    g.SpeechSynthesisUtterance = prevUtt;
    g.GainNode = prevGain;
    g.AudioBufferSourceNode = prevSource;
  }
}
