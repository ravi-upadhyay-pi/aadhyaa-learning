import { Mixer, assert, runTest as runCoreTest } from "@aadhyaa/core";
import { TheaterAudio } from "../audio/sound";

interface CallLog {
  events: string[];
  startedOffsets: Array<{ when: number; offset: number; loop: boolean }>;
  stoppedDurations: number[];
  abortedUrls: string[];
}

class StubGainParam {
  value = 1;
  private readonly log: CallLog;
  private readonly label: string;

  constructor(log: CallLog, label: string, initial = 1) {
    this.log = log;
    this.label = label;
    this.value = initial;
  }

  setValueAtTime(next: number): void {
    this.log.events.push(`${this.label}:set:${next}`);
    this.value = next;
  }

  cancelScheduledValues(): void {
    this.log.events.push(`${this.label}:cancel`);
    // Simulate Safari 15.6 snapping gain back to 0 when automation is cancelled.
    this.value = 0;
  }

  linearRampToValueAtTime(next: number): void {
    this.log.events.push(`${this.label}:ramp:${next}`);
    this.value = next;
  }

  exponentialRampToValueAtTime(next: number): void {
    this.value = next;
  }

  setTargetAtTime(next: number): void {
    this.value = next;
  }
}

class StubGainNode {
  readonly gain: StubGainParam;

  constructor(log: CallLog, label: string, initial = 1) {
    this.gain = new StubGainParam(log, label, initial);
  }

  connect<T>(dest: T): T {
    return dest;
  }
}

class StubBufferSource {
  buffer: AudioBuffer | null = null;
  loop = false;
  onended: (() => void) | null = null;
  private readonly log: CallLog;

  constructor(log: CallLog) {
    this.log = log;
  }

  connect<T>(dest: T): T {
    return dest;
  }

  start(when = 0, offset = 0): void {
    this.log.startedOffsets.push({ when, offset, loop: this.loop });
  }

  stop(): void {
    this.log.stoppedDurations.push(this.buffer?.duration ?? 0);
  }
}

class StubOscillator {
  type: OscillatorType = "sine";
  frequency = new StubGainParam({ events: [], startedOffsets: [], stoppedDurations: [], abortedUrls: [] }, "freq", 440);

  connect<T>(dest: T): T {
    return dest;
  }

  start(): void {}
  stop(): void {}
}

class StubBiquadFilter {
  type: BiquadFilterType = "lowpass";
  frequency = new StubGainParam({ events: [], startedOffsets: [], stoppedDurations: [], abortedUrls: [] }, "flt", 1000);
  Q = new StubGainParam({ events: [], startedOffsets: [], stoppedDurations: [], abortedUrls: [] }, "q", 1);

  connect<T>(dest: T): T {
    return dest;
  }
}

class StubAudioContext {
  currentTime = 0;
  sampleRate = 22050;
  state: AudioContextState = "running";
  destination = {};
  readonly log: CallLog;
  private gainSeq = 0;

  constructor(log: CallLog) {
    this.log = log;
  }

  createGain(): GainNode {
    const label = `g${this.gainSeq++}`;
    return new StubGainNode(this.log, label, 0.75) as unknown as GainNode;
  }

  createBufferSource(): AudioBufferSourceNode {
    return new StubBufferSource(this.log) as unknown as AudioBufferSourceNode;
  }

  createOscillator(): OscillatorNode {
    return new StubOscillator() as unknown as OscillatorNode;
  }

  createBiquadFilter(): BiquadFilterNode {
    return new StubBiquadFilter() as unknown as BiquadFilterNode;
  }

  createBuffer(_channels: number, length: number): AudioBuffer {
    return { duration: length / this.sampleRate, getChannelData: () => new Float32Array(length) } as unknown as AudioBuffer;
  }

  decodeAudioData(): Promise<AudioBuffer> {
    return Promise.resolve({ duration: 10 } as unknown as AudioBuffer);
  }

  resume(): Promise<void> {
    return Promise.resolve();
  }
}

function makeLog(): CallLog {
  return { events: [], startedOffsets: [], stoppedDurations: [], abortedUrls: [] };
}

const origAudioContext = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
const origFetch = globalThis.fetch;
let activeCtx: StubAudioContext | null = null;

function installStubAudio(log: CallLog): () => void {
  activeCtx = new StubAudioContext(log);
  (globalThis as { AudioContext?: unknown }).AudioContext = function StubCtor() {
    return activeCtx;
  };
  return () => {
    activeCtx = null;
    (globalThis as { AudioContext?: typeof AudioContext }).AudioContext = origAudioContext;
    globalThis.fetch = origFetch;
  };
}

function makeDeferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (err: unknown) => void;
} {
  let resolve!: (value: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function flushAsync(): Promise<void> {
  for (let i = 0; i < 16; i++) await Promise.resolve();
}

const runTest = (name: string, body: () => void | Promise<void>): Promise<void> =>
  runCoreTest(name, body, () => {
    activeCtx = null;
    (globalThis as { AudioContext?: typeof AudioContext }).AudioContext = origAudioContext;
    globalThis.fetch = origFetch;
  });

await runTest("startMusic_whenStoppedMidLoad_abortsFetchWithoutStartingPlayback", async () => {
  // Arrange: install stub AudioContext and deferred music fetch
  const log = makeLog();
  installStubAudio(log);
  const deferred = makeDeferred<Response>();
  globalThis.fetch = (input, init) => {
    init?.signal?.addEventListener("abort", () => {
      log.abortedUrls.push(String(input));
      deferred.reject(new DOMException("aborted", "AbortError"));
    });
    return deferred.promise;
  };
  const audio = new TheaterAudio({ assetBase: "." });

  // Act: start loading music then immediately stop before fetch resolves
  const task = audio.startMusic("audio/music/tara_monsoon.mp3");
  audio.stopMusic();
  await task;

  // Assert: fetch aborted and zero looping music sources started (ignore silent unlock sample)
  assert(log.abortedUrls.some((url) => url.includes("tara_monsoon.mp3")), "expected music fetch aborted");
  assert(log.startedOffsets.filter((entry) => entry.loop).length === 0, "expected no music source started after abort");
});

await runTest("stopMusic_duringActivePlayback_readsCurrentGainBeforeCancel", async () => {
  // Arrange: start looping music track that resolves immediately
  const log = makeLog();
  installStubAudio(log);
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }) as Response;
  const audio = new TheaterAudio({ assetBase: "." });
  await audio.startMusic("audio/music/tara_monsoon.mp3");
  log.events.length = 0;

  // Act: stop active music bed
  audio.stopMusic();

  // Assert: setValueAtTime received pre-cancel gain (5.5), not Safari's post-cancel 0
  const cancelIdx = log.events.findIndex((entry) => entry.endsWith(":cancel"));
  const setEvent = log.events[cancelIdx + 1] ?? "";
  assert(cancelIdx >= 0, "expected cancelScheduledValues call");
  assert(setEvent.endsWith(":set:5.5"), `expected pre-cancel gain 5.5, got ${setEvent}`);
});

await runTest("pauseSpeech_whileClipLoading_abortsDecodeAndNeverStartsAudio", async () => {
  // Arrange: configure deferred clip fetch for narration
  const log = makeLog();
  installStubAudio(log);
  const deferred = makeDeferred<Response>();
  globalThis.fetch = () => deferred.promise;
  const audio = new TheaterAudio({ assetBase: "." });
  audio.setManifest({ clips: { "story/s1": "audio/scenes/s1.mp3" } });

  // Act: start speaking, pause during load, then resolve clip fetch
  audio.speak({ text: "Hello", audioKey: "story/s1" });
  const paused = audio.pauseSpeech();
  deferred.resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) } as Response);
  await flushAsync();

  // Assert: pause returned true and narration source never started (ignore 1-sample unlock buffer)
  assert(paused, "expected pauseSpeech to return true while loading");
  assert(
    log.startedOffsets.filter((entry) => !entry.loop && entry.when === 0 && entry.offset === 0).length <= 1,
    "expected no narration source started while paused",
  );
  // Confirm zero sources started after the silent unlock buffer.
  assert(audio.getPlaybackTimeMs() === 0, "expected narration playback time still 0");
});

await runTest("pauseAndResumeSpeech_midClip_preservesPlaybackOffset", async () => {
  // Arrange: start a 10-second narration clip
  const log = makeLog();
  installStubAudio(log);
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }) as Response;
  const audio = new TheaterAudio({ assetBase: "." });
  audio.setManifest({ clips: { "story/s1": "audio/scenes/s1.mp3" } });
  audio.speak({ text: "Hello world", audioKey: "story/s1" });
  await flushAsync();

  // Act: advance context clock to 3.5s, pause, advance to 6s, then resume
  activeCtx!.currentTime = 3.5;
  const paused = audio.pauseSpeech();
  activeCtx!.currentTime = 6;
  const elapsedWhilePaused = audio.getPlaybackTimeMs();
  const resumed = audio.resumeSpeech();

  // Assert: offset held at 3500ms while paused and resumed at 3.5s
  assert(paused && resumed, "expected pause and resume to succeed");
  assert(elapsedWhilePaused === 3500, `expected 3500ms offset, got ${elapsedWhilePaused}`);
  const lastStart = log.startedOffsets[log.startedOffsets.length - 1];
  assert(Math.abs(lastStart.offset - 3.5) < 0.01, `expected resume offset 3.5s, got ${lastStart.offset}`);
  audio.stopSpeech();
});

await runTest("playOneShotClip_whileNarrationPaused_preservesPausedNarrationOffset", async () => {
  // Arrange: start and pause a narration clip at 2.25s
  const log = makeLog();
  installStubAudio(log);
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }) as Response;
  const audio = new TheaterAudio({ assetBase: "." });
  audio.setManifest({
    clips: {
      "story/s1": "audio/scenes/s1.mp3",
      "word/boat_en": "audio/extras/word_boat_en.mp3",
    },
  });
  audio.speak({ text: "Plink", audioKey: "story/s1" });
  await flushAsync();
  activeCtx!.currentTime = 2.25;
  audio.pauseSpeech();

  // Act: trigger one-shot word sparkle clip and resume narration
  audio.playOneShotClip({ text: "Boat", audioKey: "word/boat_en" });
  await flushAsync();
  const offsetAfterOneShot = audio.getPlaybackTimeMs();
  const resumed = audio.resumeSpeech();

  // Assert: one-shot played without clearing paused offset or breaking resume
  assert(offsetAfterOneShot === 2250, `expected paused offset 2250ms, got ${offsetAfterOneShot}`);
  assert(resumed, "expected narration resume to succeed after one-shot");
  audio.stopSpeech();
});

await runTest("playFoley_withPitchStepWhileSpeaking_preservesNarrationState", async () => {
  // Arrange: start narration clip on a shared Mixer
  const log = makeLog();
  installStubAudio(log);
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }) as Response;
  const mixer = new Mixer();
  const audio = new TheaterAudio({ mixer, assetBase: "." });
  audio.setManifest({ clips: { "story/s1": "audio/scenes/s1.mp3" } });
  audio.speak({ text: "Sailing", audioKey: "story/s1" });
  await flushAsync();
  activeCtx!.currentTime = 1.5;

  // Act: fire pitched windWhoosh and doughBoing foley while narrating
  audio.playFoley("windWhoosh", 2);
  audio.playFoley("doughBoing", 1);

  // Assert: narration clock kept running and the 10s narration source was never stopped
  assert(!log.stoppedDurations.includes(10), "foley must never stop narration");
  assert(audio.getPlaybackTimeMs() === 1500, "expected narration playback time untouched");
  audio.stopSpeech();
});
