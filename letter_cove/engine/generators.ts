import { STORIES, STORY_PROBLEMS } from "../shared/stories.ts";
import { ANCHORS, HEART_WORDS, lettersOnly } from "../shared/words.ts";
import {
  ALL_SOUNDS_FOR_DISTRACTORS,
  activeMathSkill,
  activeReadingStage,
  decodableWordsForStage,
  effectiveDifficulty,
  heartWordsForStage,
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

/** Picks a random item while avoiding repeating the previous round's key when alternatives exist. */
function pickFresh<T>(items: readonly T[], lastKey: string, keyOf: (item: T) => string, rng: Rng): T {
  const fresh = items.filter((item) => keyOf(item) !== lastKey);
  return rng.pick(fresh.length > 0 ? fresh : items);
}

/** Samples unique numeric choices around `target` within `[min, max]`, sometimes including `0`. */
function uniqueNumbers(target: number, min: number, max: number, count: number, rng: Rng): number[] {
  const chosen = new Set<number>([target]);
  if (min === 0 && target !== 0 && count > 2 && rng.next() < 0.35) chosen.add(0);
  const pool: number[] = [];
  for (let n = min; n <= max; n++) {
    if (!chosen.has(n)) pool.push(n);
  }
  const shuffled = rng.shuffle(pool);
  for (const n of shuffled) {
    if (chosen.size >= count) break;
    chosen.add(n);
  }
  return rng.shuffle([...chosen]);
}

/** Samples phoneme distractors matching consonant/vowel category so choices stay plausible. */
function distractorSounds(exclude: Set<string>, preferVowel: boolean, count: number, rng: Rng): string[] {
  const vowels = ["a", "e", "i", "o", "u"];
  const pool = ALL_SOUNDS_FOR_DISTRACTORS.filter((sound) => {
    if (exclude.has(sound)) return false;
    if (sound.length === 2) return false;
    return preferVowel ? vowels.includes(sound) : !vowels.includes(sound);
  });
  const fallback = ALL_SOUNDS_FOR_DISTRACTORS.filter((s) => !exclude.has(s) && s.length === 1);
  const picked = rng.shuffle(pool.length >= count ? pool : fallback).slice(0, count);
  return picked;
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

/** Builds a staged word-spelling round with scrambled sound tiles and consonant distractors. */
function makeSpellRound(progress: ProgressState, lastKey: string, rng: Rng): SpellRound {
  const words = decodableWordsForStage(activeReadingStage(progress));
  const word = pickFresh(words, lastKey, (w) => w, rng);
  const sounds = wordSounds(word);
  const extraCount = effectiveDifficulty(progress) === 0 ? 1 : 2;
  const extras = distractorSounds(new Set(sounds), false, extraCount, rng);
  const rawTiles: SpellTile[] = [...sounds, ...extras].map((sound, idx) => ({
    id: `t-${idx}-${sound}`,
    sound,
  }));
  return {
    kind: "spell",
    word,
    sounds,
    filledCount: 0,
    tiles: rng.shuffle(rawTiles),
    placedSlots: {},
    solved: false,
    hatchedNew: false,
  };
}

/** Deals a word round with one hidden phoneme slot (initial sound on Easy) and matched distractors. */
function makeMissingRound(progress: ProgressState, lastKey: string, rng: Rng): MissingRound {
  const words = decodableWordsForStage(activeReadingStage(progress));
  const word = pickFresh(words, lastKey, (w) => w, rng);
  const sounds = wordSounds(word);
  const diff = effectiveDifficulty(progress);
  const blankSlot = diff === 0 ? 0 : rng.int(sounds.length);
  const targetSound = sounds[blankSlot];
  const choiceCount = diff === 0 ? 3 : 4;
  const isVowel = "aeiou".includes(targetSound);
  const extras =
    targetSound.length === 2
      ? rng.shuffle(["sh", "ch", "th", "ck", "ng"].filter((s) => s !== targetSound)).slice(0, choiceCount - 1)
      : distractorSounds(new Set([targetSound]), isVowel, choiceCount - 1, rng);
  return {
    kind: "missing",
    word,
    sounds,
    blankSlot,
    targetSound,
    choices: rng.shuffle([targetSound, ...extras]),
    wrongPicked: [],
    solved: false,
  };
}

/** Deals a decoding round pairing segmented word sounds with three picture cards. */
function makeDecodeRound(progress: ProgressState, lastKey: string, rng: Rng): DecodeRound {
  const words = decodableWordsForStage(activeReadingStage(progress));
  const word = pickFresh(words, lastKey, (w) => w, rng);
  const others = rng.shuffle(words.filter((w) => w !== word)).slice(0, 2);
  return {
    kind: "decode",
    word,
    sounds: wordSounds(word),
    choices: rng.shuffle([word, ...others]),
    wrongPicked: [],
    solved: false,
  };
}

/** Deals a sight-word round carrying the bitmask of irregular "by-heart" sound segments. */
function makeHeartRound(progress: ProgressState, lastKey: string, rng: Rng): HeartRound {
  const pool = heartWordsForStage(activeReadingStage(progress));
  const target = pickFresh(pool, lastKey, (item) => item.word, rng);
  const choiceCount = effectiveDifficulty(progress) === 0 ? 3 : 4;
  const others = rng
    .shuffle(HEART_WORDS.filter((item) => item.word !== target.word).map((item) => item.word))
    .slice(0, choiceCount - 1);
  return {
    kind: "heart",
    word: target.word,
    sounds: wordSounds(target.word),
    heartMask: target.mask,
    sentence: target.sentence,
    choices: rng.shuffle([target.word, ...others]),
    wrongPicked: [],
    solved: false,
  };
}

const SIGHT_CANDIDATES = new Set(HEART_WORDS.map((item) => item.word));

/** Picks a staged story and indexes every occurrence of 1–2 sight words to spot before scene matching. */
function makeStoryRound(progress: ProgressState, lastKey: string, rng: Rng): StoryRound {
  const stage = activeReadingStage(progress);
  const indices = STORIES.map((story, idx) => ({ story, idx }))
    .filter(({ story }) => story.stage <= Math.max(2, stage))
    .map(({ idx }) => idx);
  const pool = indices.length > 0 ? indices : [0, 1];
  const storyIndex = pickFresh(pool, lastKey, (idx) => String(idx), rng);
  const story = STORIES[storyIndex];
  const flatWords = story.lines.flat();
  const sightWordsInStory = [...new Set(flatWords.map(lettersOnly).filter((w) => SIGHT_CANDIDATES.has(w)))];
  const maxTargetKinds = effectiveDifficulty(progress) === 0 ? 1 : 2;
  const chosenKinds = rng.shuffle(sightWordsInStory).slice(0, Math.max(1, maxTargetKinds));
  const targetSet = new Set(chosenKinds);
  const targetPositions: number[] = [];
  flatWords.forEach((raw, idx) => {
    if (targetSet.has(lettersOnly(raw))) targetPositions.push(idx);
  });
  const orderedKinds = [...new Set(targetPositions.map((idx) => lettersOnly(flatWords[idx])))];
  return {
    kind: "story",
    storyIndex,
    title: story.title,
    lines: story.lines,
    targetWords: orderedKinds,
    targetPositions,
    spottedPositions: [],
    step: "spot",
    correctScene: story.correctScene,
    scenes: story.scenes,
    wrongScenes: [],
    solved: false,
  };
}

/** Deals a 5-, 10-, or 20-frame star counting round scaled to the active math skill. */
function makeCountingRound(progress: ProgressState, lastKey: string, rng: Rng): CountingRound {
  const skill = activeMathSkill(progress);
  const frameSize: 5 | 10 | 20 = skill >= 8 ? 20 : skill >= 1 ? 10 : 5;
  const minVal = frameSize === 20 ? 11 : 1;
  const maxVal = frameSize === 20 ? 19 : frameSize;
  const range = Array.from({ length: maxVal - minVal + 1 }, (_, i) => minVal + i);
  const targetCount = pickFresh(range, lastKey, (n) => String(n), rng);
  const choiceCount = effectiveDifficulty(progress) === 0 ? 3 : 4;
  return {
    kind: "counting",
    targetCount,
    frameSize,
    choices: uniqueNumbers(targetCount, minVal, maxVal, choiceCount, rng),
    wrongPicked: [],
    tappedStars: [],
    solved: false,
  };
}

/** Generates a number-bond round totaling 5 or 10 based on the child's active math skill. */
function makeRocketRound(progress: ProgressState, lastKey: string, rng: Rng): RocketRound {
  const skill = activeMathSkill(progress);
  const whole = skill >= 4 ? 10 : 5;
  const parts = Array.from({ length: whole - 1 }, (_, i) => i + 1);
  const partA = pickFresh(parts, lastKey, (n) => `${whole}-${n}`, rng);
  const missingPart = whole - partA;
  const choiceCount = effectiveDifficulty(progress) === 0 ? 3 : 4;
  return {
    kind: "rocket",
    whole,
    partA,
    missingPart,
    choices: uniqueNumbers(missingPart, 1, whole - 1, choiceCount, rng),
    wrongPicked: [],
    solved: false,
  };
}

/** Generates unequal left/right dino or egg counts for MORE/FEWER comparison. */
function makeDinoRound(progress: ProgressState, lastKey: string, rng: Rng): DinoRound {
  const maxCount = effectiveDifficulty(progress) === 0 ? 5 : 8;
  const askMore = rng.next() < 0.65;
  let leftCount = 1 + rng.int(maxCount);
  let rightCount = 1 + rng.int(maxCount);
  while (rightCount === leftCount || `${leftCount}-${rightCount}-${askMore}` === lastKey) {
    leftCount = 1 + rng.int(maxCount);
    rightCount = 1 + rng.int(maxCount);
  }
  return {
    kind: "dino",
    askMore,
    leftCount,
    rightCount,
    itemTheme: rng.next() < 0.55 ? "dino" : "egg",
    wrongSide: null,
    solved: false,
  };
}

/** Deals a skip-counting sequence (2/5/10) or a valley-object repeating pattern round. */
function makePatternRound(progress: ProgressState, lastKey: string, rng: Rng): PatternRound {
  const skill = activeMathSkill(progress);
  if (skill === 7 || (effectiveDifficulty(progress) === 2 && rng.next() < 0.4)) {
    const step = pickFresh([2, 5, 10], lastKey, (s) => `skip-${s}`, rng);
    const start = step === 2 ? 2 * (1 + rng.int(3)) : step;
    const seq: PatternItem[] = [0, 1, 2, 3].map((i) => ({ kind: "number", value: start + i * step, theme: 0 }));
    const answerVal = start + 4 * step;
    const answer: PatternItem = { kind: "number", value: answerVal, theme: 0 };
    const choices = uniqueNumbers(answerVal, Math.max(1, answerVal - step * 2), answerVal + step * 2, 3, rng).map(
      (value): PatternItem => ({ kind: "number", value, theme: 0 }),
    );
    return { kind: "patterns", sequence: seq, answer, choices, wrongPicked: [], solved: false };
  }
  const theme = rng.int(5);
  const templates: readonly { seq: number[]; answer: number }[] =
    effectiveDifficulty(progress) === 0
      ? [
          { seq: [0, 1, 0, 1, 0], answer: 1 },
          { seq: [0, 1, 1, 0, 1], answer: 1 },
        ]
      : [
          { seq: [0, 1, 0, 1, 0], answer: 1 },
          { seq: [0, 0, 1, 0, 0], answer: 1 },
          { seq: [0, 1, 2, 0, 1], answer: 2 },
        ];
  const chosen = pickFresh(templates, lastKey, (tpl) => `${theme}-${tpl.seq.join("")}`, rng);
  const sequence: PatternItem[] = chosen.seq.map((value) => ({ kind: "valley", value, theme }));
  const answer: PatternItem = { kind: "valley", value: chosen.answer, theme };
  const choiceValues = rng.shuffle([0, 1, 2]);
  const choices: PatternItem[] = choiceValues.map((value) => ({ kind: "valley", value, theme }));
  return { kind: "patterns", sequence, answer, choices, wrongPicked: [], solved: false };
}

/** Deals a raft subtraction round including zero-remaining outcomes. */
function makeSubtractionRound(progress: ProgressState, lastKey: string, rng: Rng): SubtractionRound {
  const maxStart = effectiveDifficulty(progress) === 0 ? 5 : 8;
  let startCount = 2 + rng.int(maxStart - 1);
  let takeAway = 1 + rng.int(startCount);
  if (`${startCount}-${takeAway}` === lastKey) {
    startCount = Math.max(2, ((startCount + 1) % maxStart) + 1);
    takeAway = Math.min(startCount, Math.max(1, takeAway));
  }
  const remaining = startCount - takeAway;
  const choiceCount = effectiveDifficulty(progress) === 0 ? 3 : 4;
  return {
    kind: "subtraction",
    startCount,
    takeAway,
    remaining,
    choices: uniqueNumbers(remaining, 0, Math.max(5, startCount), choiceCount, rng),
    wrongPicked: [],
    solved: false,
  };
}

/** Deals an illustrated addition or subtraction story problem from `STORY_PROBLEMS`. */
function makeStoryMathRound(progress: ProgressState, lastKey: string, rng: Rng): StoryMathRound {
  const indices = STORY_PROBLEMS.map((_, idx) => idx);
  const problemIndex = pickFresh(indices, lastKey, (idx) => String(idx), rng);
  const problem = STORY_PROBLEMS[problemIndex];
  const answer = problem.isSub ? problem.a - problem.b : problem.a + problem.b;
  const choiceCount = effectiveDifficulty(progress) === 0 ? 3 : 4;
  return {
    kind: "story_math",
    problemIndex,
    isSub: problem.isSub,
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

/** Computes a stable identifier so back-to-back rounds avoid repeating the same prompt target. */
export function roundKey(round: GameRound): string {
  switch (round.kind) {
    case "safari": return round.targetLetter;
    case "spell": return round.word;
    case "missing": return round.word;
    case "decode": return round.word;
    case "heart": return round.word;
    case "story": return String(round.storyIndex);
    case "counting": return String(round.targetCount);
    case "rocket": return `${round.whole}-${round.partA}`;
    case "dino": return `${round.leftCount}-${round.rightCount}-${round.askMore}`;
    case "patterns": return `${round.answer.kind}-${round.answer.value}-${round.answer.theme}`;
    case "subtraction": return `${round.startCount}-${round.takeAway}`;
    case "story_math": return String(round.problemIndex);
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
