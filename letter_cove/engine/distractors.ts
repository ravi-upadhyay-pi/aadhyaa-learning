import { splitSounds } from "../shared/words.ts";
import type { Tier } from "./adaptive.ts";

export interface DistractorRng {
  shuffle<T>(items: readonly T[]): T[];
}

const CONFUSABLE_PAIRS: readonly [string, string][] = [
  ["b", "d"],
  ["p", "q"],
  ["m", "n"],
  ["u", "n"],
  ["i", "l"],
  ["f", "t"],
  ["c", "o"],
  ["v", "w"],
  ["e", "i"],
  ["a", "e"],
  ["o", "u"],
  ["f", "v"],
  ["s", "z"],
  ["p", "b"],
  ["t", "d"],
  ["k", "g"],
  ["ch", "sh"],
  ["th", "f"],
];

const NUMBER_REVERSALS: Record<number, readonly number[]> = {
  6: [9],
  9: [6],
  12: [20, 21],
  20: [12],
  21: [12],
  13: [3],
  3: [13],
};

/** Symmetric lookup table of visually mirrored and phonetically confusable graphemes. */
export const CONFUSABLE_LETTERS: Record<string, readonly string[]> = buildConfusableMap(CONFUSABLE_PAIRS);

/** Selects `count` letter/grapheme distractors scaled to `tier` confusability. */
export function selectLetterDistractors(
  target: string,
  pool: readonly string[],
  count: number,
  tier: Tier,
  rng: DistractorRng,
): string[] {
  const targetKey = target.toLowerCase();
  const confusables = new Set(CONFUSABLE_LETTERS[targetKey] ?? []);
  const others = [...new Set(pool)].filter((item) => item !== target && item.toLowerCase() !== targetKey);
  if (count <= 0 || others.length === 0) return [];
  if (tier <= 2) {
    const distant = others.filter((item) => !confusables.has(item.toLowerCase()));
    return takeWithFallback(distant, others, count, rng);
  }
  if (tier === 3) return rng.shuffle(others).slice(0, count);
  const near = rng.shuffle(others.filter((item) => confusables.has(item.toLowerCase())));
  const targetNearCount = Math.min(tier === 4 ? 1 : 2, count, near.length);
  const chosen = near.slice(0, targetNearCount);
  const chosenSet = new Set(chosen);
  const rest = rng.shuffle(others.filter((item) => !chosenSet.has(item)));
  return [...chosen, ...rest.slice(0, count - chosen.length)];
}

/** Selects `count` unique number choices around `target` within `[min, max]` scaled by `tier`. */
export function selectNumberChoices(
  target: number,
  min: number,
  max: number,
  count: number,
  tier: Tier,
  rng: DistractorRng,
): number[] {
  const chosen = new Set<number>([target]);
  const others: number[] = [];
  for (let n = min; n <= max; n++) {
    if (n !== target) others.push(n);
  }
  const desiredExtras = Math.max(0, Math.min(count - 1, others.length));
  if (tier <= 2) {
    const spaced = others.filter((n) => Math.abs(n - target) >= 2);
    addFromList(chosen, rng.shuffle(spaced), desiredExtras);
    addFromList(chosen, rng.shuffle(others), desiredExtras);
  } else if (tier === 3) {
    const close = others.filter((n) => Math.abs(n - target) <= 2);
    addFromList(chosen, rng.shuffle(close), Math.min(1, desiredExtras));
    addFromList(chosen, rng.shuffle(others), desiredExtras);
  } else {
    const reversals = (NUMBER_REVERSALS[target] ?? []).filter((n) => n >= min && n <= max && n !== target);
    const tight = others.filter((n) => Math.abs(n - target) <= 2);
    const byDistance = [...others].sort((a, b) => Math.abs(a - target) - Math.abs(b - target));
    addFromList(chosen, rng.shuffle(reversals), Math.min(1, desiredExtras));
    addFromList(chosen, rng.shuffle(tight), desiredExtras);
    addFromList(chosen, byDistance, desiredExtras);
  }
  return rng.shuffle([...chosen]);
}

/** Selects `count` word distractors ranging from distant (T1–T2) to minimal pairs (T4–T5). */
export function selectWordDistractors(
  target: string,
  pool: readonly string[],
  count: number,
  tier: Tier,
  rng: DistractorRng,
): string[] {
  const others = [...new Set(pool)].filter((word) => word !== target);
  if (count <= 0 || others.length === 0) return [];
  const targetSounds = splitSounds(target);
  const scored = others.map((word) => ({ word, score: wordSimilarity(targetSounds, splitSounds(word)) }));
  if (tier <= 2) {
    const distant = scored.filter((item) => item.score === 0).map((item) => item.word);
    const sorted = rng.shuffle(scored).sort((a, b) => a.score - b.score).map((item) => item.word);
    return takeWithFallback(distant, sorted, count, rng, false);
  }
  if (tier === 3) {
    const near = rng.shuffle(scored.filter((item) => item.score >= 1).map((item) => item.word));
    const distant = rng.shuffle(scored.filter((item) => item.score === 0).map((item) => item.word));
    const picked = near.slice(0, Math.min(1, count));
    const pickedSet = new Set(picked);
    const rest = rng.shuffle([...distant, ...near].filter((word) => !pickedSet.has(word)));
    return [...picked, ...rest.slice(0, count - picked.length)];
  }
  const bySimilarity = rng.shuffle(scored).sort((a, b) => b.score - a.score).map((item) => item.word);
  return bySimilarity.slice(0, count);
}

function buildConfusableMap(pairs: readonly [string, string][]): Record<string, readonly string[]> {
  const map: Record<string, Set<string>> = {};
  for (const [left, right] of pairs) {
    (map[left] ??= new Set<string>()).add(right);
    (map[right] ??= new Set<string>()).add(left);
  }
  const frozen: Record<string, readonly string[]> = {};
  for (const [key, values] of Object.entries(map)) frozen[key] = [...values];
  return frozen;
}

function takeWithFallback(
  preferred: readonly string[],
  fallback: readonly string[],
  count: number,
  rng: DistractorRng,
  shuffleFallback = true,
): string[] {
  const chosen = rng.shuffle(preferred).slice(0, count);
  if (chosen.length >= count) return chosen;
  const seen = new Set(chosen);
  for (const item of shuffleFallback ? rng.shuffle(fallback) : fallback) {
    if (chosen.length >= count) break;
    if (seen.has(item)) continue;
    chosen.push(item);
    seen.add(item);
  }
  return chosen;
}

function addFromList(chosen: Set<number>, candidates: readonly number[], desiredExtras: number): void {
  for (const value of candidates) {
    if (chosen.size - 1 >= desiredExtras) return;
    chosen.add(value);
  }
}

function wordSimilarity(a: readonly string[], b: readonly string[]): number {
  let score = 0;
  if (a.length === b.length) {
    let diffs = 0;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) diffs++;
    }
    if (diffs === 1) score += 3;
  }
  if (a.length > 0 && b.length > 0 && a[0] === b[0]) score += 2;
  if (a.length >= 2 && b.length >= 2 && a.slice(-2).join("") === b.slice(-2).join("")) score += 2;
  if (a.length > 0 && b.length > 0 && a[a.length - 1] === b[b.length - 1]) score += 1;
  const vowelA = a.find((sound) => "aeiou".includes(sound));
  const vowelB = b.find((sound) => "aeiou".includes(sound));
  if (vowelA && vowelA === vowelB) score += 1;
  return score;
}
