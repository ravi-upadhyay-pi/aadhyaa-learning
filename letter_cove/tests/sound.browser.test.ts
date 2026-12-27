import { LETTERS, TWO_LETTER_SOUNDS } from "../shared/tiles.ts";
import type { WorldId } from "../shared/worlds.ts";
import { Sound } from "../sound/sound.ts";
import type { VoicePart } from "../sound/voice.ts";

const WORLDS: readonly WorldId[] = ["reef", "city", "village", "moon", "dino", "sanctuary"];

const failures: string[] = [];
addEventListener("unhandledrejection", (event) => failures.push(String(event.reason)));

const sound = new Sound();
sound.unlock();

// Unlock on subsequent taps resumes a suspended AudioContext (e.g. after iPad sleep).
let resumed = false;
const fakeSuspended = {
  state: "suspended",
  resume: () => {
    resumed = true;
    return Promise.resolve();
  },
};
const realContext = sound.mixer.context;
sound.mixer.context = fakeSuspended as unknown as AudioContext;
sound.unlock();
sound.mixer.context = realContext;
if (!resumed) failures.push("unlock() did not resume a suspended AudioContext");

for (const world of WORLDS) sound.update(world);

const { effects } = sound;
effects.harp(3, 6);
effects.marimba(4);
effects.hoverTick(0, "a tile");
effects.bubblePop(2);
effects.splash(0.7);
for (const name of [
  "applauseClap",
  "boing",
  "cardboardFlip",
  "chimeWarm",
  "clack",
  "crankRewind",
  "curtainSwoosh",
  "eggCrack",
  "eggWobble",
  "fanfare",
  "pageTurn",
  "puppetHop",
  "seesawCreak",
  "softBonk",
  "splat",
  "stamp",
  "starCollect",
  "steamChug",
  "stickSlide",
  "tapPop",
  "whistle",
  "woodTap",
] as const) {
  effects[name]();
}

const finished = async (): Promise<void> => {
  while (sound.voice.isBusy) await new Promise((done) => setTimeout(done, 20));
};

// Every letter sound can be heard, from a recording or synthesized, and drives real music ducking.
const play = (part: VoicePart): void => sound.voice.say({ kind: "answer", parts: [part] });
for (const letterSound of [...LETTERS, ...TWO_LETTER_SOUNDS, "qu"]) {
  const start = performance.now();
  play({ sound: letterSound });
  if (!sound.mixer.isTalking) failures.push(`mixer.isTalking did not activate for ${letterSound}`);
  await finished();
  if (sound.mixer.isTalking) failures.push(`mixer.isTalking stayed true after ${letterSound}`);
  if (performance.now() - start < 80) failures.push(`${letterSound} is silent`);
}
sound.voice.say({
  kind: "prompt",
  parts: [{ gap: 10 }, { say: "Spell the word!" }, { word: "cat" }, { number: 3 }, { blend: ["f", "i", "sh"], word: "fish" }],
});
await finished();

// Turning the voice off stops the line and restores ambient ducking state.
play({ word: "umbrella" });
sound.setSwitch("voice", false);
if (sound.voice.isBusy) failures.push("the voice keeps talking after it is turned off");
if (sound.mixer.isTalking) failures.push("mixer.isTalking stayed true after stopping voice");
sound.setSwitch("voice", true);

sound.dispose();

if (failures.length > 0) throw new Error(failures.join("\n"));
