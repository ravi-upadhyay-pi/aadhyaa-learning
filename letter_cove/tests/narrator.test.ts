import assert from 'node:assert/strict';
import { Narrator, type NarratorEffects, type NarratorHud } from '../game/narrator.ts';
import { REQ } from '../shared/bridge.ts';
import { startRules } from './load_rules.ts';

// Plays every activity with good and bad answers, and checks everything the game says.
const noopProxy = <T extends object>(): T => new Proxy({}, { get: () => () => {} }) as T;
const spoken: { kind: string; parts: unknown[] }[] = [];
const cove = await startRules();
const narrator = new Narrator({
  cove,
  sound: {
    effects: noopProxy<NarratorEffects>(),
    voice: { stop() {}, say: (line) => spoken.push(line) },
  },
});
const captions: string[] = [];
narrator.hud = {
  board: noopProxy<NarratorHud['board']>(),
  story: noopProxy<NarratorHud['story']>(),
  wiggleCard() {},
  wiggleCrate() {},
  showNews() {},
  setCaption(caption: string) {
    assert.doesNotMatch(caption, /undefined|null|NaN|-\d/);
    captions.push(caption);
  },
};

const seenEvents = new Set<number>();
function step(code: number = REQ.none, arg = 0): void {
  const events = cove.step(1 / 30, code, arg);
  for (const [kind] of events) seenEvents.add(kind);
  narrator.tell(events);
}

const ANSWERS = [
  REQ.pickLetter, REQ.huntPick, REQ.cratePick, REQ.podCell, REQ.seesawPick, REQ.heartStamp,
  REQ.storyWord, REQ.storyScene, REQ.carClick, REQ.peekAgain, REQ.wavePlay, REQ.replay, REQ.helpTap,
];
const ACTIVITIES: readonly [number, number][] = [
  [REQ.safari, -1], [REQ.words, 0], [REQ.words, 32], [REQ.missing, 3], [REQ.hunt, 0], [REQ.decode, -1],
  [REQ.heart, 0], [REQ.heart, 3], [REQ.story, 0], [REQ.stargrid, 0], [REQ.stargrid, 1], [REQ.rocket, 0],
  [REQ.rocket, 1], [REQ.dino, 0], [REQ.dino, 1], [REQ.dino, 2], [REQ.dino, 3], [REQ.pattern, 0],
  [REQ.pattern, 4], [REQ.pattern, 5], [REQ.storyCove, 0], [REQ.home, 0],
];
for (const difficulty of [0, 1, 2]) {
  step(REQ.diff, difficulty);
  for (const [activity, question] of ACTIVITIES) {
    step(activity, question);
    for (let t = 0; t < 3; t++) step(REQ.helpTap, 0);
    step(REQ.helpTap, 1);
    for (let i = 0; i < 1200; i++) {
      if (i % 12 === 0) step(ANSWERS[(i / 12) % ANSWERS.length], Math.floor(i / 144) % 11);
      else step();
    }
  }
}

assert.ok(spoken.length > 500);
for (const { kind, parts } of spoken) {
  assert.ok(['answer', 'correction', 'celebration', 'prompt'].includes(kind), kind);
  for (const part of parts) {
    const text = JSON.stringify(part);
    assert.doesNotMatch(text, /undefined|null|NaN|-\d/, text);
    assert.notEqual(text, '{}');
  }
}
assert.ok(seenEvents.size > 35, `only ${seenEvents.size} kinds of events were tried`);

// Hard Listen & Spell hides the answer word from captions so it doesn't spoil the spelling.
captions.length = 0;
step(REQ.diff, 2);
step(REQ.words, 0);
step(REQ.helpTap, 0);
assert.ok(captions.length > 0 && !captions.some((text) => /\bcat\b/i.test(text)), `Hard caption leaked cat: ${captions}`);

// Story Spotter speaks every target heart word (e.g. both 'and' and 'is' in "Dog and Pig").
spoken.length = 0;
step(REQ.story, 1);
const storyPrompt = spoken.find(({ kind }) => kind === 'prompt');
assert.ok(storyPrompt, 'expected Story Spotter prompt');
const spokenWords = (storyPrompt.parts as { word?: string }[]).flatMap(({ word }) => (word ? [word] : []));
assert.deepEqual(spokenWords, ['and', 'is']);
