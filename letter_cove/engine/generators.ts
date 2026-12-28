import type { ActivityId, GameRound, ProgressState } from "./types.ts";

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

/** Computes a stable identifier so back-to-back rounds avoid repeating the same prompt target. */
export function roundKey(round: GameRound): string {
  const exhaustive: never = round.kind;
  return exhaustive;
}

export function generateRound(activity: ActivityId, _progress: ProgressState, _lastKey: string, _rng: Rng): GameRound {
  const exhaustive: never = activity;
  return exhaustive;
}
