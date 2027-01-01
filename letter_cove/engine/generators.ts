import { STORIES, STORY_PROBLEMS } from "../shared/stories.ts";
import { ANCHORS, HEART_WORDS, lettersOnly } from "../shared/words.ts";
import { activeTier } from "./adaptive.ts";
import {
  ALL_SOUNDS_FOR_DISTRACTORS,
  decodableWordsForStage,
  heartWordsForCount,
  lettersForStage,
  wordSounds,
} from "./curriculum.ts";
import type {
  ActivityId,
  CountingRound,
  DecodeRound,
  DinoRound,
  GameRound,
  HeartRound,
  MissingRound,
  PatternItem,
  PatternRound,
  ProgressState,
  RocketRound,
  SafariRound,
  SpellRound,
  SpellTile,
  StoryMathRound,
  StoryRound,
  SubtractionRound,
} from "./types.ts";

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

function pickFresh<T>(items: readonly T[], lastKey: string, keyOf: (item: T) => string, rng: Rng): T {
  const fresh = items.filter((item) => keyOf(item) !== lastKey);
  return rng.pick(fresh.length > 0 ? fresh : items);
}

function uniqueNumbers(target: number, min: number, max: number, count: number, rng: Rng): number[] {
  const chosen = new Set<number>([target]);
  if (min === 0 && target !== 0 && count > 2 && rng.next() < 0.35) chosen.add(0);
  const pool: number[] = [];
  for (let n = min; n <= max; n++) {
    if (!chosen.has(n)) pool.push(n);
  }
  for (const n of rng.shuffle(pool)) {
    if (chosen.size >= count) break;
    chosen.add(n);
  }
  return rng.shuffle([...chosen]);
}

function distractorSounds(exclude: Set<string>, preferVowel: boolean, count: number, rng: Rng): string[] {
  const vowels = ["a", "e", "i", "o", "u"];
  const pool = ALL_SOUNDS_FOR_DISTRACTORS.filter((sound) => {
    if (exclude.has(sound) || sound.length === 2) return false;
    return preferVowel ? vowels.includes(sound) : !vowels.includes(sound);
  });
  const fallback = ALL_SOUNDS_FOR_DISTRACTORS.filter((s) => !exclude.has(s) && s.length === 1);
  return rng.shuffle(pool.length >= count ? pool : fallback).slice(0, count);
}

function makeSafariRound(progress: ProgressState, lastKey: string, rng: Rng): SafariRound {
  const tier = activeTier(progress, "safari");
  const pool = lettersForStage(Math.min(4, tier));
  const targetLetter = pickFresh(pool, lastKey, (c) => c, rng);
  const choiceCount = tier <= 1 ? 2 : Math.min(6, tier + 1);
  const others = rng.shuffle(pool.filter((c) => c !== targetLetter)).slice(0, choiceCount - 1);
  return {
    kind: "safari",
    tier,
    targetLetter,
    targetChoice: targetLetter,
    anchorWord: ANCHORS[targetLetter] ?? "apple",
    anchorCued: tier <= 3,
    choices: rng.shuffle([targetLetter, ...others]),
    wrongPicked: [],
    solved: false,
  };
}

function makeSpellRound(progress: ProgressState, lastKey: string, rng: Rng): SpellRound {
  const tier = activeTier(progress, "spell");
  const words = decodableWordsForStage(tier + 1);
  const word = pickFresh(words, lastKey, (w) => w, rng);
  const sounds = wordSounds(word);
  const extraCount = tier <= 2 ? 1 : tier <= 4 ? 2 : 3;
  const extras = distractorSounds(new Set(sounds), false, extraCount, rng);
  const rawTiles: SpellTile[] = [...sounds, ...extras].map((sound, idx) => ({ id: `t-${idx}-${sound}`, sound }));
  return {
    kind: "spell",
    tier,
    word,
    sounds,
    cueFirstSound: tier <= 2,
    filledCount: 0,
    tiles: rng.shuffle(rawTiles),
    placedSlots: {},
    solved: false,
    hatchedNew: false,
  };
}

function makeMissingRound(progress: ProgressState, lastKey: string, rng: Rng): MissingRound {
  const tier = activeTier(progress, "missing");
  const words = decodableWordsForStage(tier + 1);
  const word = pickFresh(words, lastKey, (w) => w, rng);
  const sounds = wordSounds(word);
  const blankSlot = tier <= 1 ? 0 : rng.int(sounds.length);
  const targetSound = sounds[blankSlot];
  const choiceCount = tier <= 2 ? 3 : tier <= 4 ? 4 : 5;
  const isVowel = "aeiou".includes(targetSound);
  const extras =
    targetSound.length === 2
      ? rng.shuffle(["sh", "ch", "th", "ck", "ng"].filter((s) => s !== targetSound)).slice(0, choiceCount - 1)
      : distractorSounds(new Set([targetSound]), isVowel, choiceCount - 1, rng);
  return {
    kind: "missing",
    tier,
    word,
    sounds,
    blankSlot,
    targetSound,
    cueTargetSound: tier <= 2,
    choices: rng.shuffle([targetSound, ...extras]),
    wrongPicked: [],
    solved: false,
  };
}

function makeDecodeRound(progress: ProgressState, lastKey: string, rng: Rng): DecodeRound {
  const tier = activeTier(progress, "decode");
  const words = decodableWordsForStage(tier + 1);
  const word = pickFresh(words, lastKey, (w) => w, rng);
  const choiceCount = tier <= 1 ? 2 : tier <= 3 ? 3 : 4;
  const others = rng.shuffle(words.filter((w) => w !== word)).slice(0, choiceCount - 1);
  return {
    kind: "decode",
    tier,
    word,
    sounds: wordSounds(word),
    compactPrint: tier >= 5,
    choices: rng.shuffle([word, ...others]),
    wrongPicked: [],
    solved: false,
  };
}

function makeHeartRound(progress: ProgressState, lastKey: string, rng: Rng): HeartRound {
  const tier = activeTier(progress, "heart");
  const pool = heartWordsForCount(tier <= 1 ? 5 : tier === 2 ? 9 : tier === 3 ? 12 : HEART_WORDS.length);
  const target = pickFresh(pool, lastKey, (item) => item.word, rng);
  const choiceCount = tier <= 2 ? 3 : tier <= 4 ? 4 : 5;
  const others = rng
    .shuffle(HEART_WORDS.filter((item) => item.word !== target.word).map((item) => item.word))
    .slice(0, choiceCount - 1);
  return {
    kind: "heart",
    tier,
    word: target.word,
    sounds: wordSounds(target.word),
    heartMask: target.mask,
    sentence: target.sentence,
    bannerMode: tier <= 2 ? "show" : tier === 3 ? "peek" : "cloze",
    choices: rng.shuffle([target.word, ...others]),
    wrongPicked: [],
    solved: false,
  };
}

const SIGHT_CANDIDATES = new Set(HEART_WORDS.map((item) => item.word));

function makeStoryRound(progress: ProgressState, lastKey: string, rng: Rng): StoryRound {
  const tier = activeTier(progress, "story");
  const indices = STORIES.map((story, idx) => ({ story, idx }))
    .filter(({ story }) => story.stage <= Math.max(2, tier + 1))
    .map(({ idx }) => idx);
  const storyIndex = pickFresh(indices.length > 0 ? indices : [0, 1], lastKey, (idx) => String(idx), rng);
  const story = STORIES[storyIndex];
  const flatWords = story.lines.flat();
  const sightWordsInStory = [...new Set(flatWords.map(lettersOnly).filter((w) => SIGHT_CANDIDATES.has(w)))];
  const chosenKinds = rng.shuffle(sightWordsInStory).slice(0, tier <= 2 ? 1 : 2);
  const targetSet = new Set(chosenKinds);
  const targetPositions: number[] = [];
  flatWords.forEach((raw, idx) => {
    if (targetSet.has(lettersOnly(raw))) targetPositions.push(idx);
  });
  return {
    kind: "story",
    tier,
    storyIndex,
    title: story.title,
    lines: story.lines,
    targetWords: [...new Set(targetPositions.map((idx) => lettersOnly(flatWords[idx])))],
    targetPositions,
    spottedPositions: [],
    nonTargetTaps: 0,
    step: "spot",
    correctScene: story.correctScene,
    scenes: story.scenes,
    wrongScenes: [],
    solved: false,
  };
}

function makeCountingRound(progress: ProgressState, lastKey: string, rng: Rng): CountingRound {
  const tier = activeTier(progress, "counting");
  const frameSize: 5 | 10 | 20 = tier >= 4 ? 20 : tier >= 2 ? 10 : 5;
  const minVal = frameSize === 20 ? 11 : 1;
  const maxVal = frameSize === 20 ? 20 : frameSize;
  const range = Array.from({ length: maxVal - minVal + 1 }, (_, i) => minVal + i);
  const targetCount = pickFresh(range, lastKey, (n) => String(n), rng);
  const choiceCount = tier <= 2 ? 3 : tier <= 4 ? 4 : 5;
  return {
    kind: "counting",
    tier,
    targetCount,
    frameSize,
    starPositions: Array.from({ length: targetCount }, (_, i) => i),
    choices: uniqueNumbers(targetCount, minVal, maxVal, choiceCount, rng),
    wrongPicked: [],
    tappedStars: [],
    solved: false,
  };
}

function makeRocketRound(progress: ProgressState, lastKey: string, rng: Rng): RocketRound {
  const tier = activeTier(progress, "rocket");
  const whole = tier >= 3 ? 10 : 5;
  const parts = Array.from({ length: whole - 1 }, (_, i) => i + 1);
  const partA = pickFresh(parts, lastKey, (n) => `${whole}-${n}`, rng);
  const missingPart = whole - partA;
  const choiceCount = tier <= 2 ? 3 : tier <= 4 ? 4 : 5;
  return {
    kind: "rocket",
    tier,
    whole,
    partA,
    missingPart,
    fadeDots: tier >= 4,
    choices: uniqueNumbers(missingPart, 1, whole - 1, choiceCount, rng),
    wrongPicked: [],
    solved: false,
  };
}

function makeDinoRound(progress: ProgressState, lastKey: string, rng: Rng): DinoRound {
  const tier = activeTier(progress, "dino");
  const maxCount = tier <= 1 ? 5 : 8;
  const askMore = tier <= 1 ? true : rng.next() < 0.5;
  let leftCount = 1 + rng.int(maxCount);
  let rightCount = 1 + rng.int(maxCount);
  while (rightCount === leftCount || `${leftCount}-${rightCount}-${askMore}` === lastKey) {
    leftCount = 1 + rng.int(maxCount);
    rightCount = 1 + rng.int(maxCount);
  }
  return {
    kind: "dino",
    tier,
    askMore,
    leftCount,
    rightCount,
    levelStart: tier >= 3,
    itemTheme: rng.next() < 0.55 ? "dino" : "egg",
    wrongSide: null,
    solved: false,
  };
}

function makePatternRound(progress: ProgressState, lastKey: string, rng: Rng): PatternRound {
  const tier = activeTier(progress, "patterns");
  const theme = rng.int(5);
  const seq = tier <= 1 ? [0, 1, 0, 1, 0] : [0, 1, 2, 0, 1];
  const answerVal = tier <= 1 ? 1 : 2;
  const sequence: PatternItem[] = seq.map((value) => ({ kind: "valley", value, theme }));
  const answer: PatternItem = { kind: "valley", value: answerVal, theme };
  const choices: PatternItem[] = rng.shuffle([0, 1, 2]).map((value) => ({ kind: "valley", value, theme }));
  if (`${answer.kind}-${answer.value}-${theme}` === lastKey) {
    return { kind: "patterns", tier, sequence, answer, choices, wrongPicked: [], ruleLabel: "AB", solved: false };
  }
  return {
    kind: "patterns",
    tier,
    sequence,
    answer,
    choices,
    wrongPicked: [],
    ruleLabel: tier <= 1 ? "AB" : "ABC",
    solved: false,
  };
}

function makeSubtractionRound(progress: ProgressState, lastKey: string, rng: Rng): SubtractionRound {
  const tier = activeTier(progress, "subtraction");
  const maxStart = tier <= 1 ? 5 : 8;
  let startCount = 2 + rng.int(maxStart - 1);
  let takeAway = 1 + rng.int(tier <= 1 ? startCount - 1 : startCount);
  if (`${startCount}-${takeAway}` === lastKey) {
    startCount = Math.max(2, ((startCount + 1) % maxStart) + 1);
    takeAway = Math.min(tier <= 1 ? startCount - 1 : startCount, Math.max(1, takeAway));
  }
  const remaining = startCount - takeAway;
  const choiceCount = tier <= 2 ? 3 : tier <= 4 ? 4 : 5;
  return {
    kind: "subtraction",
    tier,
    startCount,
    takeAway,
    remaining,
    showEquation: tier >= 4,
    choices: uniqueNumbers(remaining, 0, Math.max(5, startCount), choiceCount, rng),
    wrongPicked: [],
    solved: false,
  };
}

function makeStoryMathRound(progress: ProgressState, lastKey: string, rng: Rng): StoryMathRound {
  const tier = activeTier(progress, "story_math");
  const indices = STORY_PROBLEMS.map((_, idx) => idx);
  const problemIndex = pickFresh(indices, lastKey, (idx) => String(idx), rng);
  const problem = STORY_PROBLEMS[problemIndex];
  const answer = problem.isSub ? problem.a - problem.b : problem.a + problem.b;
  const choiceCount = tier <= 2 ? 3 : tier <= 4 ? 4 : 5;
  return {
    kind: "story_math",
    tier,
    problemIndex,
    isSub: problem.isSub,
    missingAddend: false,
    showEquation: tier >= 4,
    a: problem.a,
    b: problem.b,
    answer,
    noun: problem.noun,
    nounPlural: problem.nounPlural,
    lines: problem.lines,
    spoken: problem.spoken,
    question: problem.question,
    choices: uniqueNumbers(answer, 0, Math.max(6, answer + 3), choiceCount, rng),
    wrongPicked: [],
    solved: false,
  };
}

/** Computes a stable identifier so back-to-back rounds and spaced repetition track item keys consistently. */
export function roundKey(round: GameRound): string {
  switch (round.kind) {
    case "safari": return round.targetLetter.toLowerCase();
    case "spell": return round.word;
    case "missing": return round.word;
    case "decode": return round.word;
    case "heart": return round.word;
    case "story": return String(round.storyIndex);
    case "counting": return String(round.targetCount);
    case "rocket": return `${round.whole}-${round.partA}`;
    case "dino": return `${round.leftCount}-${round.rightCount}-${round.askMore}`;
    case "patterns": return `${round.ruleLabel}-${round.answer.kind}-${round.answer.value}`;
    case "subtraction": return `${round.startCount}-${round.takeAway}`;
    case "story_math": return `${round.missingAddend ? "m" : round.isSub ? "s" : "a"}-${round.problemIndex}-${round.a}-${round.b}`;
  }
}

/** Generates one seeded round for `activity` while avoiding repeating `lastKey`. */
export function generateRound(activity: ActivityId, progress: ProgressState, lastKey: string, rng: Rng): GameRound {
  switch (activity) {
    case "safari": return makeSafariRound(progress, lastKey, rng);
    case "spell": return makeSpellRound(progress, lastKey, rng);
    case "missing": return makeMissingRound(progress, lastKey, rng);
    case "decode": return makeDecodeRound(progress, lastKey, rng);
    case "heart": return makeHeartRound(progress, lastKey, rng);
    case "story": return makeStoryRound(progress, lastKey, rng);
    case "counting": return makeCountingRound(progress, lastKey, rng);
    case "rocket": return makeRocketRound(progress, lastKey, rng);
    case "dino": return makeDinoRound(progress, lastKey, rng);
    case "patterns": return makePatternRound(progress, lastKey, rng);
    case "subtraction": return makeSubtractionRound(progress, lastKey, rng);
    case "story_math": return makeStoryMathRound(progress, lastKey, rng);
  }
}
