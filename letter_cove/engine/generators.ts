import { ANCHORS } from "../shared/words.ts";
import {
  activeReadingStage,
  effectiveDifficulty,
  lettersForStage,
} from "./curriculum.ts";
import type { ActivityId, GameRound, ProgressState, SafariRound } from "./types.ts";

export interface Rng {
  next(): number;
  int(maxExclusive: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
  seed(): number;
}

/** Deterministic 32-bit LCG RNG so activity sessions can replay identical round sequences from `seed`. */
export function createRng(initialSeed: number): Rng {
  let state = (initialSeed >>> 0) || 0x9e3779b9;
  const next = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  const int = (maxExclusive: number): number => Math.floor(next() * maxExclusive);
  const pick = <T>(items: readonly T[]): T => items[int(items.length)];
  const shuffle = <T>(items: readonly T[]): T[] => {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  return { next, int, pick, shuffle, seed: () => state };
}

/** Picks a random item while avoiding repeating the previous round's key when alternatives exist. */
function pickFresh<T>(items: readonly T[], lastKey: string, keyOf: (item: T) => string, rng: Rng): T {
  const fresh = items.filter((item) => keyOf(item) !== lastKey);
  return rng.pick(fresh.length > 0 ? fresh : items);
}

/** Deals a phoneme-matching round matched to the active reading stage. */
function makeSafariRound(progress: ProgressState, lastKey: string, rng: Rng): SafariRound {
  const pool = lettersForStage(activeReadingStage(progress));
  const targetLetter = pickFresh(pool, lastKey, (c) => c, rng);
  const choiceCount = effectiveDifficulty(progress) === 0 ? 3 : 4;
  const others = rng.shuffle(pool.filter((c) => c !== targetLetter)).slice(0, choiceCount - 1);
  return {
    kind: "safari",
    targetLetter,
    anchorWord: ANCHORS[targetLetter] ?? "apple",
    choices: rng.shuffle([targetLetter, ...others]),
    wrongPicked: [],
    solved: false,
  };
}

/** Computes a stable identifier so back-to-back rounds avoid repeating the same prompt target. */
export function roundKey(round: GameRound): string {
  switch (round.kind) {
    case "safari": return round.targetLetter;
  }
}

export function generateRound(activity: ActivityId, progress: ProgressState, lastKey: string, rng: Rng): GameRound {
  switch (activity) {
    case "safari": return makeSafariRound(progress, lastKey, rng);
  }
}
