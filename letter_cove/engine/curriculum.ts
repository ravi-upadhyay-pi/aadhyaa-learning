import { DEFAULT_COVE_ASSET_BASE, coveAsset } from "../shared/assets.ts";
import { CRITTER_WORDS, HEART_WORDS, WORD_BANK, splitSounds } from "../shared/words.ts";
import type { ActivityMeta, AgePreset, Difficulty, ProgressState } from "./types.ts";

export const READING_STAGE_LABELS: readonly string[] = [
  "0 · Oral Lagoon",
  "1 · s a t p i n",
  "2 · m d g o c k",
  "3 · e u r h b f l",
  "4 · j v w x y z qu",
  "5 · Digraphs",
  "6 · Blends",
  "7 · Fluency",
];

export const MATH_SKILL_LABELS: readonly string[] = [
  "0 · Subitize 1-5",
  "1 · 10-Frames",
  "2 · Compare Qty",
  "3 · Bonds to 5",
  "4 · Bonds to 10",
  "5 · Subtract & 0",
  "6 · Patterns",
  "7 · Skip 2/5/10",
  "8 · Teens 11-20",
  "9 · Story Math",
];

export const ACTIVITIES: readonly ActivityMeta[] = [
  {
    id: "safari",
    title: "Sound Safari",
    category: "reading",
    world: "reef",
    accent: "#16a394",
    previewImage: "img/words/sun.webp",
    helpCharacter: "Barnaby in his submarine",
  },
  {
    id: "spell",
    title: "Spell the Word",
    category: "reading",
    world: "city",
    accent: "#e85d4a",
    previewImage: "img/words/cat.webp",
    helpCharacter: "Conductor Barnaby",
  },
  {
    id: "missing",
    title: "Missing Letter",
    category: "reading",
    world: "city",
    accent: "#f59e0b",
    previewImage: "img/words/hat.webp",
    helpCharacter: "Conductor Barnaby",
  },
  {
    id: "decode",
    title: "Read & Match",
    category: "reading",
    world: "city",
    accent: "#3b82f6",
    previewImage: "img/words/dog.webp",
    helpCharacter: "Conductor Barnaby",
  },
  {
    id: "heart",
    title: "Heart Words",
    category: "reading",
    world: "village",
    accent: "#ec4899",
    previewImage: "img/words/heart.webp",
    helpCharacter: "Storyteller Barnaby",
  },
  {
    id: "story",
    title: "Story Spotter",
    category: "reading",
    world: "village",
    accent: "#8b5cf6",
    previewImage: "img/scenes/cat_mat_meadow.webp",
    helpCharacter: "Storyteller Barnaby",
  },
  {
    id: "counting",
    title: "Star Counting",
    category: "math",
    world: "moon",
    accent: "#6366f1",
    previewImage: "img/words/star.webp",
    helpCharacter: "Astronaut Barnaby",
  },
  {
    id: "rocket",
    title: "Rocket Bonds",
    category: "math",
    world: "moon",
    accent: "#0ea5e9",
    previewImage: "img/words/rocket.webp",
    helpCharacter: "Astronaut Barnaby",
  },
  {
    id: "dino",
    title: "Dino Compare",
    category: "math",
    world: "dino",
    accent: "#22a06b",
    previewImage: "img/stage_dino/prop_baby_dino.webp",
    helpCharacter: "Explorer Barnaby",
  },
  {
    id: "patterns",
    title: "Pattern Train",
    category: "math",
    world: "dino",
    accent: "#d97706",
    previewImage: "img/stage_dino/prop_dino_wagon.webp",
    helpCharacter: "Explorer Barnaby",
  },
  {
    id: "subtraction",
    title: "Fish Splash",
    category: "math",
    world: "reef",
    accent: "#0891b2",
    previewImage: "img/stage_reef/prop_clownfish.webp",
    helpCharacter: "Barnaby in his submarine",
  },
  {
    id: "story_math",
    title: "Story Math",
    category: "math",
    world: "village",
    accent: "#10b981",
    previewImage: "img/words/frog.webp",
    helpCharacter: "Storyteller Barnaby",
  },
];

export const ACTIVITY_BY_ID: Record<string, ActivityMeta> = Object.fromEntries(
  ACTIVITIES.map((item) => [item.id, item]),
);

export function activityPreviewImage(meta: ActivityMeta, base = DEFAULT_COVE_ASSET_BASE): string {
  return coveAsset(meta.previewImage, base);
}

/** Synthetic-phonics letter teaching order (keeps confusable b/d and p/q separated). */
export const TEACH_ORDER: readonly string[] = [
  "s", "a", "t", "p", "i", "n",
  "m", "d", "g", "o", "c", "k",
  "e", "u", "r", "h", "b", "f", "l",
  "j", "v", "w", "z", "y", "x", "q",
];

const LETTER_STAGE_MAP: Record<string, number> = {
  s: 1, a: 1, t: 1, p: 1, i: 1, n: 1,
  m: 2, d: 2, g: 2, o: 2, c: 2, k: 2,
  e: 3, u: 3, r: 3, h: 3, b: 3, f: 3, l: 3,
  j: 4, v: 4, w: 4, x: 4, y: 4, z: 4, q: 4,
};

export const STAGE5_DIGRAPH_WORDS: readonly string[] = [
  "fish", "duck", "sock", "king", "ring", "ship", "chin", "moth",
];

export const STAGE6_BLEND_WORDS: readonly string[] = [
  "frog", "drum", "nest", "tent", "gift",
];

const EXTRA_CVC_WORDS: readonly string[] = ["sat", "sip", "mat", "man", "rat"];

export const DECODABLE_WORDS: readonly string[] = [
  ...WORD_BANK.slice(0, 24),
  ...EXTRA_CVC_WORDS,
  ...STAGE5_DIGRAPH_WORDS,
  ...STAGE6_BLEND_WORDS,
];

export const CRITTER_SET = new Set<string>(CRITTER_WORDS);

export function letterStage(letter: string): number {
  return LETTER_STAGE_MAP[letter] ?? 4;
}

export function wordStage(word: string): number {
  if (STAGE5_DIGRAPH_WORDS.includes(word)) return 5;
  if (STAGE6_BLEND_WORDS.includes(word)) return 6;
  let maxStage = 1;
  for (const ch of word) {
    maxStage = Math.max(maxStage, letterStage(ch));
  }
  return maxStage;
}

/** Maps each age preset (3-4 through 6-7) to its min/max automatic reading stage bounds. */
export function presetStageBounds(preset: AgePreset): [number, number] {
  if (preset === 0) return [0, 2];
  if (preset === 1) return [1, 4];
  if (preset === 2) return [3, 6];
  return [5, 7];
}

export function activeReadingStage(progress: ProgressState): number {
  if (progress.readingStageOverride !== null) return progress.readingStageOverride;
  const [lo, hi] = presetStageBounds(progress.agePreset);
  return Math.max(lo, Math.min(hi, progress.readingStage));
}

export function activeMathSkill(progress: ProgressState): number {
  return progress.mathSkillOverride !== null ? progress.mathSkillOverride : progress.mathSkill;
}

/** Softens difficulty by one step after two consecutive adaptive-scaffold triggers. */
export function effectiveDifficulty(progress: ProgressState): Difficulty {
  if (progress.scaffoldStreak >= 2 && progress.difficulty > 0) {
    return (progress.difficulty - 1) as Difficulty;
  }
  return progress.difficulty;
}

/** Returns cumulative synthetic-phonics letters unlocked up through `stage`. */
export function lettersForStage(stage: number): string[] {
  const maxStage = Math.max(1, Math.min(4, stage));
  return TEACH_ORDER.filter((letter) => letterStage(letter) <= maxStage);
}

export function decodableWordsForStage(stage: number): string[] {
  const cap = Math.max(2, Math.min(6, stage === 0 ? 2 : stage));
  const eligible = DECODABLE_WORDS.filter((word) => wordStage(word) <= cap);
  return eligible.length >= 4 ? eligible : DECODABLE_WORDS.slice(0, 12);
}

export function heartWordsForStage(stage: number): typeof HEART_WORDS {
  const count = Math.max(5, Math.min(HEART_WORDS.length, 4 + stage * 2));
  return HEART_WORDS.slice(0, count);
}

export function wordSounds(word: string): string[] {
  return splitSounds(word);
}

export const ALL_SOUNDS_FOR_DISTRACTORS: readonly string[] = [
  ...TEACH_ORDER,
  "sh", "ch", "th", "ck", "ng",
];
