import assert from 'node:assert/strict';
import { forgetProgress, restoreProgress, saveProgress } from '../game/save.ts';
import { type Cove, REQ, WORLD, readState } from '../shared/bridge.ts';
import { startRules } from './load_rules.ts';

const saved = new Map<string, string>();
globalThis.localStorage = {
  get length() { return saved.size; },
  clear: () => saved.clear(),
  key: (i: number) => Array.from(saved.keys())[i] ?? null,
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => { saved.set(key, value); },
  removeItem: (key: string) => { saved.delete(key); },
};

const progressOf = (cove: Cove) => {
  const { frame: _frame, cursor: _cursor, ...rest } = readState(cove);
  return rest;
};

// Everything a child has earned comes back, including selected difficulty.
const played = await startRules();
played.step(1 / 60, REQ.preset, 2);
played.step(1 / 60, REQ.diff, 2);
played.step(1 / 60, REQ.restore, 0b101 | (9 << 18));
played.U[WORLD.unlockedPages] = 6;
played.U[WORLD.heartUnlockedMask] = 5;
played.U.set([1, 2, 3], WORLD.mathMastery);
played.U.set([4, 5], WORLD.stageAudio);
saveProgress(played);

const reopened = await startRules();
restoreProgress(reopened);
const [before, after] = [progressOf(played), progressOf(reopened)];
for (const name of [
  'unlocked', 'hatched', 'unlockedPages', 'heartUnlockedMask', 'mathMastery',
  'stageAudio', 'stage', 'agePreset', 'diff', 'effDiff',
] as const) {
  assert.deepEqual(after[name], before[name], name);
}
assert.equal(after.hatched, 2);
assert.equal(after.diff, 2);
assert.equal(after.effDiff, 2);

// The first version of the game saved less.
forgetProgress();
assert.equal(saved.size, 0);
saved.set('letter-cove-v1', JSON.stringify({ hatched: 1, cursor: 3 }));
const upgraded = await startRules();
restoreProgress(upgraded);
assert.equal(upgraded.U[WORLD.hatched], 1);
assert.equal(upgraded.U[WORLD.cursor], 3);

// A damaged save starts a new game instead of stopping the page.
saved.set('letter-cove-v2', '{"hatched": 1');
const fresh = await startRules();
restoreProgress(fresh);
assert.equal(fresh.U[WORLD.hatched], 0);
