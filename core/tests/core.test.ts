import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import {
  ClipBank,
  MesmTtsClient,
  VoiceQueue,
  normalizeSpeechKey,
  readStorageBool,
  readStorageJson,
  removeStorage,
  writeStorageBool,
  writeStorageJson,
  type VoiceKind,
} from "@aadhyaa/core";

function startQueue() {
  const clock = { now: 1000 };
  const spoken: string[] = [];
  const busyChanges: boolean[] = [];
  let finish!: () => void;
  const queue = new VoiceQueue<string>(
    (parts, signal) =>
      new Promise<void>((done) => {
        spoken.push(parts);
        finish = done;
        signal.addEventListener("abort", () => done());
      }),
    { now: () => clock.now, onBusyChange: (busy) => busyChanges.push(busy) },
  );
  const say = (kind: VoiceKind, parts: string, options?: { key?: string; lockMs?: number }) =>
    queue.say({ kind, parts, ...options });
  const settle = () => new Promise<void>((done) => setTimeout(done));
  return {
    clock,
    spoken,
    busyChanges,
    queue,
    say,
    finish: () => {
      finish();
      return settle();
    },
  };
}

test("voiceQueue_interruptAndChain_emitsOnBusyChangeOnlyOnIdleTransitions", async () => {
  // Arrange: start queue tracking busy transitions
  const { spoken, busyChanges, queue, say, finish } = startQueue();

  // Act: interrupt prompt with answer, then chain two celebrations until idle
  say("prompt", "spell cat");
  say("answer", "c");
  assert.equal(queue.isBusy, true);
  assert.deepEqual(busyChanges, [true]);
  await finish();
  assert.equal(queue.isBusy, false);
  assert.deepEqual(busyChanges, [true, false]);

  say("celebration", "cat!");
  say("celebration", "great job");
  await finish();
  assert.equal(queue.isBusy, true);
  await finish();

  // Assert: no false-positive idle flicker during interruptions or chained celebrations
  assert.deepEqual(spoken, ["spell cat", "c", "cat!", "great job"]);
  assert.equal(queue.isBusy, false);
  assert.deepEqual(busyChanges, [true, false, true, false]);
});

test("voiceQueue_correctionLockAndRepeatGuard_behavesAsDesigned", async () => {
  // Arrange
  const { clock, spoken, say, finish } = startQueue();

  // Act: answers blocked during correction lock, allowed after
  say("correction", "almost", { lockMs: 600 });
  clock.now += 599;
  say("answer", "too soon");
  clock.now += 1;
  say("answer", "later");
  await finish();
  say("prompt", "find a", { key: "a" });
  clock.now += 5000;
  say("prompt", "find a", { key: "a" });

  // Assert
  assert.deepEqual(spoken, ["almost", "later", "find a"]);
});

test("clipBank_concurrentColdStartGets_issueSingleManifestFetchAndRespectLruCap", async () => {
  // Arrange: mock fetch counting manifest and clip requests
  const prevFetch = globalThis.fetch;
  let manifestFetches = 0;
  const clipFetches: string[] = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.endsWith("phonemes.json")) {
      manifestFetches++;
      await new Promise((r) => setTimeout(r, 15));
      return {
        ok: true,
        json: async () => ({ clips: { a: "a.mp3", b: "b.mp3", c: "c.mp3" } }),
      } as Response;
    }
    clipFetches.push(url);
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) } as Response;
  }) as typeof fetch;
  const fakeContext = {
    decodeAudioData: async () => ({ duration: 0.25 }) as AudioBuffer,
  } as unknown as AudioContext;

  try {
    // Act: issue 3 concurrent gets on cold bank with maxCacheEntries=2
    const bank = new ClipBank({
      manifestUrl: "./audio/phonemes.json",
      baseUrl: "./audio/",
      maxCacheEntries: 2,
    });
    const [bufA, bufB] = await Promise.all([bank.get(fakeContext, "a"), bank.get(fakeContext, "b")]);
    // Touch 'a' so 'b' becomes least-recently-used before inserting 'c'
    const bufAAgain = await bank.get(fakeContext, "a");
    const bufC = await bank.get(fakeContext, "c");

    // Assert: single manifest fetch, cache hit on 'a', LRU cap enforced at 2
    assert.equal(manifestFetches, 1);
    assert.ok(bufA && bufB && bufC);
    assert.equal(bufAAgain, bufA);
    assert.equal(bank.cacheSize, 2);
    assert.deepEqual(clipFetches, ["./audio/a.mp3", "./audio/b.mp3", "./audio/c.mp3"]);
    // Requesting evicted 'b' refetches it
    await bank.get(fakeContext, "b");
    assert.equal(clipFetches.length, 4);
  } finally {
    globalThis.fetch = prevFetch;
  }
});

test("clipBank_resolvePath_supportsAudioKeyPipeColonAndNormalizedText", () => {
  // Arrange
  const bank = new ClipBank({ manifestUrl: "./audio/manifest.json" });
  bank.setManifest({
    clips: { "words/word_tiger_en": "audio/words/word_tiger_en.mp3" },
    textClips: {
      "milo|Hello friends!": "audio/lines/milo_hello.mp3",
      "kiki:Watch out!": "audio/lines/kiki_watch.mp3",
    },
  });

  // Act & Assert
  assert.equal(normalizeSpeechKey(" MILO ", "  Hello   friends! "), "milo|Hello friends!");
  assert.equal(
    bank.resolvePath({ text: "Tiger!", audioKey: "words/word_tiger_en" }),
    "audio/words/word_tiger_en.mp3",
  );
  assert.equal(bank.resolvePath({ speaker: "milo", text: "Hello friends!" }), "audio/lines/milo_hello.mp3");
  assert.equal(bank.resolvePath({ speaker: "kiki", text: "Watch out!" }), "audio/lines/kiki_watch.mp3");
  assert.equal(
    bank.resolvePath({ speaker: "MILO", text: "  hello   friends! " }),
    "audio/lines/milo_hello.mp3",
  );
  assert.equal(bank.resolvePath({ speaker: "barnaby", text: "Unrecorded" }), undefined);
});

test("clipBank_manifestFailure_respectsRetryCooldownBeforeRefetching", async () => {
  // Arrange: mock fetch that fails first then succeeds once cooldown elapses
  const prevFetch = globalThis.fetch;
  let nowMs = 1000;
  let manifestFetches = 0;
  globalThis.fetch = (async () => {
    manifestFetches++;
    if (manifestFetches === 1) return { ok: false } as Response;
    return { ok: true, json: async () => ({ clips: { a: "a.mp3" } }) } as Response;
  }) as typeof fetch;

  try {
    // Act: fail once, re-request during cooldown, then re-request after cooldown
    const bank = new ClipBank({
      manifestUrl: "./audio/manifest.json",
      retryCooldownMs: 5000,
      now: () => nowMs,
    });
    await bank.loadManifest();
    nowMs += 4999;
    await bank.loadManifest();
    assert.equal(manifestFetches, 1, "expected cooldown to suppress immediate retry storm");
    nowMs += 1;
    await bank.loadManifest();

    // Assert: recovered after cooldown elapsed
    assert.equal(manifestFetches, 2);
    assert.equal(bank.resolvePath("a"), "a.mp3");
  } finally {
    globalThis.fetch = prevFetch;
  }
});

test("mesmTtsClient_transientImportFailure_respectsCooldownAndRecovers", async () => {
  // Arrange: point MesmTtsClient at a file URL that does not exist yet with controllable clock
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "mesm-retry-"));
  const modulePath = path.join(tempDir, "fake-paradee.mjs");
  let nowMs = 1000;
  const client = new MesmTtsClient({
    entryUrls: [pathToFileURL(modulePath).href],
    retryCooldownMs: 5000,
    now: () => nowMs,
  });

  try {
    // Act: first synth fails, module appears during cooldown, then synth retries after cooldown
    assert.equal(await client.synth("Hello"), null);
    fs.writeFileSync(
      modulePath,
      `export async function loadParadee() {
  return {
    sampleRate: 24000,
    async synth() { return new Float32Array([0.1, -0.1, 0.2]); },
  };
}\n`,
    );
    nowMs += 4999;
    assert.equal(await client.synth("Hello"), null, "expected cooldown to skip immediate retry");
    nowMs += 1;
    const recovered = await client.synth("Hello");

    // Assert: client recovered once retry cooldown elapsed
    assert.ok(recovered instanceof Float32Array);
    assert.equal(recovered.length, 3);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("storage_jsonAndBoolHelpers_roundTripAndHandleInvalidJson", () => {
  // Arrange: install in-memory localStorage stub
  const store = new Map<string, string>();
  const g = globalThis as unknown as Record<string, unknown>;
  const prevStorage = g.localStorage;
  g.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };

  try {
    // Act & Assert
    assert.equal(readStorageBool("flag", true), true);
    writeStorageBool("flag", false);
    assert.equal(readStorageBool("flag", true), false);

    writeStorageJson("prefs", { sound: true, count: 3 });
    assert.deepEqual(readStorageJson("prefs", { sound: false, count: 0 }), { sound: true, count: 3 });

    store.set("broken", "{not-json");
    assert.deepEqual(readStorageJson("broken", { fallback: 1 }), { fallback: 1 });
    assert.equal(readStorageJson("broken"), null);

    removeStorage("prefs");
    assert.equal(readStorageJson("prefs"), null);
  } finally {
    g.localStorage = prevStorage;
  }
});
