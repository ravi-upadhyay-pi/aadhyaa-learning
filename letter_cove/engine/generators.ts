import {
  PARAMETRIC_STORY_ANIMALS,
  STORIES,
  STORY_PROBLEMS,
  buildParametricStoryProblem,
} from "../shared/stories.ts";
import { ANCHORS, HEART_WORDS, lettersOnly } from "../shared/words.ts";
import { activeTier, selectAdaptiveItem, type Tier } from "./adaptive.ts";
import {
  ALL_SOUNDS_FOR_DISTRACTORS,
  DECODABLE_WORDS,
  DIGRAPH_SOUNDS,
  STAGE5_DIGRAPH_WORDS,
  STAGE6_BLEND_WORDS,
  decodableWordsForStage,
  heartWordsForCount,
  lettersForStage,
  wordSounds,
  wordStage,
} from "./curriculum.ts";
import { selectLetterDistractors, selectNumberChoices, selectWordDistractors } from "./distractors.ts";
import type {
  ActivityId,
  ActivityMastery,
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

const SIGHT_CANDIDATES = new Set(HEART_WORDS.map((item) => item.word));
const DECODABLE_SET = new Set(DECODABLE_WORDS);
const ALL_LETTERS_26 = lettersForStage(4);
const SAFARI_T5_POOL: readonly string[] = [...ALL_LETTERS_26, ...DIGRAPH_SOUNDS];

function makeSafariRound(progress: ProgressState, lastKey: string, rng: Rng): SafariRound {
  const tier = activeTier(progress, "safari");
  const mastery = masteryWithLast(progress.activities.safari, lastKey);
  const pool =
    tier === 1
      ? lettersForStage(1)
      : tier === 2
        ? lettersForStage(2)
        : tier === 3
          ? lettersForStage(3)
          : tier === 4
            ? ALL_LETTERS_26
            : SAFARI_T5_POOL;
  const targetLetter = selectAdaptiveItem(pool, (letter) => letter, mastery, rng);
  const choiceCount = tier === 1 ? 2 : tier === 2 ? 3 : tier === 3 ? 4 : tier === 4 ? 5 : 6;
  const others = selectLetterDistractors(targetLetter, pool, choiceCount - 1, tier, rng);
  const upperChance = tier <= 2 ? 0 : tier === 3 ? 0.4 : 0.5;
  const formatCase = (glyph: string): string =>
    glyph.length === 1 && upperChance > 0 && rng.next() < upperChance ? glyph.toUpperCase() : glyph;
  const targetChoice = formatCase(targetLetter);
  const choices = rng.shuffle([targetChoice, ...others.map(formatCase)]);
  return {
    kind: "safari",
    tier,
    targetLetter,
    targetChoice,
    anchorWord: ANCHORS[targetLetter] ?? (targetLetter === "qu" ? "queen" : targetLetter === "sh" ? "ship" : targetLetter === "ch" ? "chin" : targetLetter === "th" ? "moth" : "ring"),
    anchorCued: tier <= 3,
    choices,
    wrongPicked: [],
    solved: false,
  };
}

function makeSpellRound(progress: ProgressState, lastKey: string, rng: Rng): SpellRound {
  const tier = activeTier(progress, "spell");
  const mastery = masteryWithLast(progress.activities.spell, lastKey);
  const words = decodableWordsForStage(tier === 1 ? 2 : tier === 2 ? 3 : tier === 3 ? 4 : tier === 4 ? 5 : 6);
  const word = selectAdaptiveItem(words, (item) => item, mastery, rng);
  const sounds = wordSounds(word);
  const extraCount = tier <= 2 ? 1 : tier <= 4 ? 2 : 3;
  const distractorPool = ALL_SOUNDS_FOR_DISTRACTORS.filter(
    (sound) => !sounds.includes(sound) && (tier >= 4 || sound.length === 1),
  );
  const extras = selectLetterDistractors(sounds[0], distractorPool, extraCount, tier, rng);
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
  const mastery = masteryWithLast(progress.activities.missing, lastKey);
  const words =
    tier === 1
      ? decodableWordsForStage(2)
      : tier === 2
        ? decodableWordsForStage(3)
        : tier === 3
          ? decodableWordsForStage(4)
          : tier === 4
            ? decodableWordsForStage(5)
            : [...STAGE5_DIGRAPH_WORDS, ...STAGE6_BLEND_WORDS];
  const word = selectAdaptiveItem(words, (item) => item, mastery, rng);
  const sounds = wordSounds(word);
  const blankSlot = pickMissingSlot(sounds, tier, rng);
  const targetSound = sounds[blankSlot];
  const choiceCount = tier <= 2 ? 3 : tier <= 4 ? 4 : 5;
  const isVowel = "aeiou".includes(targetSound);
  const soundPool =
    targetSound.length === 2
      ? ["sh", "ch", "th", "ck", "ng", "qu"]
      : ALL_SOUNDS_FOR_DISTRACTORS.filter(
          (sound) => sound.length === 1 && (isVowel ? "aeiou".includes(sound) : !"aeiou".includes(sound)),
        );
  const fallbackPool = ALL_SOUNDS_FOR_DISTRACTORS.filter((sound) => sound.length === targetSound.length || sound.length === 1);
  const extras = selectLetterDistractors(
    targetSound,
    soundPool.length >= choiceCount ? soundPool : fallbackPool,
    choiceCount - 1,
    tier,
    rng,
  );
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
  const mastery = masteryWithLast(progress.activities.decode, lastKey);
  const allWords = decodableWordsForStage(tier === 1 ? 2 : tier === 2 ? 3 : tier === 3 ? 4 : tier === 4 ? 5 : 6);
  const targetPool = tier === 5 ? [...STAGE5_DIGRAPH_WORDS, ...STAGE6_BLEND_WORDS, ...allWords.filter((w) => wordStage(w) === 4)] : allWords;
  const word = selectAdaptiveItem(targetPool, (item) => item, mastery, rng);
  const choiceCount = tier === 1 ? 2 : tier <= 3 ? 3 : 4;
  const others = selectWordDistractors(word, allWords, choiceCount - 1, tier, rng);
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
  const mastery = masteryWithLast(progress.activities.heart, lastKey);
  const poolCount = tier === 1 ? 5 : tier === 2 ? 9 : tier === 3 ? 12 : HEART_WORDS.length;
  const pool = heartWordsForCount(poolCount);
  const target = selectAdaptiveItem(pool, (item) => item.word, mastery, rng);
  const choiceCount = tier <= 2 ? 3 : tier <= 4 ? 4 : 5;
  const allHeartWords = HEART_WORDS.map((item) => item.word);
  const others = selectWordDistractors(target.word, allHeartWords, choiceCount - 1, tier, rng);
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

function makeStoryRound(progress: ProgressState, lastKey: string, rng: Rng): StoryRound {
  const tier = activeTier(progress, "story");
  const mastery = masteryWithLast(progress.activities.story, lastKey);
  const [minIdx, maxIdx] =
    tier === 1 ? [0, 1] : tier === 2 ? [0, 3] : tier === 3 ? [1, 5] : tier === 4 ? [3, 7] : [4, 7];
  const indices = Array.from({ length: maxIdx - minIdx + 1 }, (_, i) => minIdx + i);
  const storyIndex = selectAdaptiveItem(indices, (idx) => String(idx), mastery, rng);
  const story = STORIES[storyIndex];
  const flatWords = story.lines.flat();
  const sightWords = [...new Set(flatWords.map(lettersOnly).filter((word) => SIGHT_CANDIDATES.has(word)))];
  const decodableInStory = [
    ...new Set(flatWords.map(lettersOnly).filter((word) => !SIGHT_CANDIDATES.has(word) && DECODABLE_SET.has(word))),
  ];
  const chosenKinds = pickStoryTargets(sightWords, decodableInStory, tier, rng);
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
  const mastery = masteryWithLast(progress.activities.counting, lastKey);
  const frameSize: 5 | 10 | 20 = tier === 1 ? 5 : tier <= 3 ? 10 : 20;
  const minVal = frameSize === 20 ? 11 : tier === 2 ? 4 : 1;
  const maxVal = frameSize;
  const range =
    tier === 3
      ? rng.next() < 0.7
        ? [6, 7, 8, 9, 10]
        : [1, 2, 3, 4, 5]
      : rangeNumbers(minVal, maxVal);
  const targetCount = selectAdaptiveItem(range, (n) => String(n), mastery, rng);
  const choiceCount = tier <= 2 ? 3 : tier <= 4 ? 4 : 5;
  const starPositions =
    tier === 5 && targetCount > 10 && targetCount < 20
      ? [...rangeNumbers(0, 9), ...pickNonContiguousSecondFrame(targetCount - 10, rng)]
      : rangeNumbers(0, targetCount - 1);
  return {
    kind: "counting",
    tier,
    targetCount,
    frameSize,
    starPositions,
    choices: selectNumberChoices(targetCount, frameSize === 20 ? 10 : 1, maxVal, choiceCount, tier, rng),
    wrongPicked: [],
    tappedStars: [],
    solved: false,
  };
}

function makeRocketRound(progress: ProgressState, lastKey: string, rng: Rng): RocketRound {
  const tier = activeTier(progress, "rocket");
  const mastery = masteryWithLast(progress.activities.rocket, lastKey);
  const wholes = tier === 1 ? [5] : tier === 2 ? [6, 7, 8] : tier === 3 ? [10] : tier === 4 ? [7, 8, 9, 10] : [12, 15, 20];
  const pairs: { whole: number; partA: number; missingPart: number }[] = [];
  for (const whole of wholes) {
    const maxMissing = tier === 5 ? 10 : whole - 1;
    for (let missingPart = 1; missingPart <= maxMissing; missingPart++) {
      pairs.push({ whole, partA: whole - missingPart, missingPart });
    }
  }
  const chosen = selectAdaptiveItem(pairs, (item) => `${item.whole}-${item.partA}`, mastery, rng);
  const choiceCount = tier <= 2 ? 3 : tier <= 4 ? 4 : 5;
  const maxChoice = tier === 5 ? 10 : chosen.whole - 1;
  return {
    kind: "rocket",
    tier,
    whole: chosen.whole,
    partA: chosen.partA,
    missingPart: chosen.missingPart,
    fadeDots: tier >= 4,
    choices: selectNumberChoices(chosen.missingPart, 1, maxChoice, choiceCount, tier, rng),
    wrongPicked: [],
    solved: false,
  };
}

function makeDinoRound(progress: ProgressState, lastKey: string, rng: Rng): DinoRound {
  const tier = activeTier(progress, "dino");
  const mastery = masteryWithLast(progress.activities.dino, lastKey);
  const [minCount, maxCount, minGap, maxGap] =
    tier === 1
      ? [1, 5, 2, 4]
      : tier === 2
        ? [1, 6, 2, 5]
        : tier === 3
          ? [2, 8, 1, 2]
          : tier === 4
            ? [4, 10, 1, 2]
            : [6, 12, 1, 1];
  const pairs: { leftCount: number; rightCount: number; askMore: boolean }[] = [];
  for (let leftCount = minCount; leftCount <= maxCount; leftCount++) {
    for (let rightCount = minCount; rightCount <= maxCount; rightCount++) {
      const gap = Math.abs(leftCount - rightCount);
      if (gap < minGap || gap > maxGap) continue;
      pairs.push({ leftCount, rightCount, askMore: true });
      if (tier >= 2) pairs.push({ leftCount, rightCount, askMore: false });
    }
  }
  const chosen = selectAdaptiveItem(pairs, (p) => `${p.leftCount}-${p.rightCount}-${p.askMore}`, mastery, rng);
  return {
    kind: "dino",
    tier,
    askMore: chosen.askMore,
    leftCount: chosen.leftCount,
    rightCount: chosen.rightCount,
    levelStart: tier >= 3,
    itemTheme: rng.next() < 0.55 ? "dino" : "egg",
    wrongSide: null,
    solved: false,
  };
}

interface ValleyTemplate {
  ruleLabel: string;
  seq: readonly number[];
  answer: number;
}

const VALLEY_T1: readonly ValleyTemplate[] = [{ ruleLabel: "AB", seq: [0, 1, 0, 1, 0], answer: 1 }];
const VALLEY_T2: readonly ValleyTemplate[] = [
  { ruleLabel: "AB", seq: [0, 1, 0, 1, 0], answer: 1 },
  { ruleLabel: "AAB", seq: [0, 0, 1, 0, 0], answer: 1 },
  { ruleLabel: "ABB", seq: [0, 1, 1, 0, 1], answer: 1 },
];
const VALLEY_T3: readonly ValleyTemplate[] = [
  { ruleLabel: "ABC", seq: [0, 1, 2, 0, 1], answer: 2 },
  { ruleLabel: "AABB", seq: [0, 0, 1, 1, 0], answer: 0 },
];
const VALLEY_T4: readonly ValleyTemplate[] = [
  { ruleLabel: "ABCD", seq: [0, 1, 2, 3, 0], answer: 1 },
  { ruleLabel: "ABAC", seq: [0, 1, 0, 2, 0], answer: 1 },
];

function makePatternRound(progress: ProgressState, lastKey: string, rng: Rng): PatternRound {
  const tier = activeTier(progress, "patterns");
  const mastery = masteryWithLast(progress.activities.patterns, lastKey);
  if (tier === 5) return makeNumberPatternRound(tier, mastery, rng, ["-1", "-2", "+3", "offset+2", "+5", "+10"], 5);
  if (tier === 4 && rng.next() < 0.6) return makeNumberPatternRound(tier, mastery, rng, ["+2", "+5", "+10"], 4);
  if (tier === 3 && rng.next() < 0.45) return makeNumberPatternRound(tier, mastery, rng, ["+1"], 4);
  const templates = tier === 1 ? VALLEY_T1 : tier === 2 ? VALLEY_T2 : tier === 3 ? VALLEY_T3 : VALLEY_T4;
  const chosen = selectAdaptiveItem(templates, (tpl) => `${tpl.ruleLabel}-valley-${tpl.answer}`, mastery, rng);
  const theme = rng.int(5);
  const choiceCount = tier <= 2 ? 3 : 4;
  const baseValues = new Set<number>([...chosen.seq, chosen.answer]);
  for (let val = 0; baseValues.size < choiceCount; val++) baseValues.add(val);
  const choices: PatternItem[] = rng
    .shuffle([...baseValues].slice(0, choiceCount))
    .map((value) => ({ kind: "valley", value, theme }));
  return {
    kind: "patterns",
    tier,
    sequence: chosen.seq.map((value) => ({ kind: "valley", value, theme })),
    answer: { kind: "valley", value: chosen.answer, theme },
    choices,
    wrongPicked: [],
    ruleLabel: chosen.ruleLabel,
    solved: false,
  };
}

function makeNumberPatternRound(
  tier: Tier,
  mastery: ActivityMastery,
  rng: Rng,
  rules: readonly string[],
  choiceCount: number,
): PatternRound {
  const ruleLabel = selectAdaptiveItem(rules, (rule) => `${rule}-number`, mastery, rng);
  const { start, step } = numberPatternSpec(ruleLabel, rng);
  const sequence: PatternItem[] = [0, 1, 2, 3].map((idx) => ({
    kind: "number",
    value: start + idx * step,
    theme: 0,
  }));
  const answerVal = start + 4 * step;
  const span = Math.max(4, Math.abs(step) * 2);
  const minVal = Math.max(0, answerVal - span);
  const maxVal = answerVal + span;
  const choices: PatternItem[] = selectNumberChoices(answerVal, minVal, maxVal, choiceCount, tier, rng).map(
    (value) => ({ kind: "number", value, theme: 0 }),
  );
  return {
    kind: "patterns",
    tier,
    sequence,
    answer: { kind: "number", value: answerVal, theme: 0 },
    choices,
    wrongPicked: [],
    ruleLabel,
    solved: false,
  };
}

function makeSubtractionRound(progress: ProgressState, lastKey: string, rng: Rng): SubtractionRound {
  const tier = activeTier(progress, "subtraction");
  const mastery = masteryWithLast(progress.activities.subtraction, lastKey);
  const [minStart, maxStart, minTake, allowZero] =
    tier === 1
      ? [2, 5, 1, false]
      : tier === 2
        ? [2, 6, 1, true]
        : tier === 3
          ? [5, 10, 1, true]
          : tier === 4
            ? [6, 10, 1, true]
            : [10, 15, 2, true];
  const pairs: { startCount: number; takeAway: number }[] = [];
  for (let startCount = minStart; startCount <= maxStart; startCount++) {
    const maxTake = tier === 5 ? Math.min(7, startCount) : allowZero ? startCount : startCount - 1;
    for (let takeAway = minTake; takeAway <= maxTake; takeAway++) pairs.push({ startCount, takeAway });
  }
  const chosen = selectAdaptiveItem(pairs, (p) => `${p.startCount}-${p.takeAway}`, mastery, rng);
  const remaining = chosen.startCount - chosen.takeAway;
  const choiceCount = tier <= 2 ? 3 : tier <= 4 ? 4 : 5;
  return {
    kind: "subtraction",
    tier,
    startCount: chosen.startCount,
    takeAway: chosen.takeAway,
    remaining,
    showEquation: tier >= 4,
    choices: selectNumberChoices(remaining, 0, Math.max(5, chosen.startCount), choiceCount, tier, rng),
    wrongPicked: [],
    solved: false,
  };
}

function makeStoryMathRound(progress: ProgressState, lastKey: string, rng: Rng): StoryMathRound {
  const tier = activeTier(progress, "story_math");
  const mastery = masteryWithLast(progress.activities.story_math, lastKey);
  const choiceCount = tier <= 2 ? 3 : tier <= 4 ? 4 : 5;
  if (tier <= 2) {
    const candidates = STORY_PROBLEMS.map((problem, index) => ({ problem, index })).filter(({ problem }) =>
      tier === 1 ? !problem.isSub && problem.a + problem.b <= 5 : true,
    );
    const chosen = selectAdaptiveItem(candidates, ({ problem, index }) => `${problem.isSub ? "s" : "a"}-${index}-${problem.a}-${problem.b}`, mastery, rng);
    const { problem, index } = chosen;
    const answer = problem.isSub ? problem.a - problem.b : problem.a + problem.b;
    return {
      kind: "story_math",
      tier,
      problemIndex: index,
      isSub: problem.isSub,
      missingAddend: false,
      showEquation: false,
      a: problem.a,
      b: problem.b,
      answer,
      noun: problem.noun,
      nounPlural: problem.nounPlural,
      lines: problem.lines,
      spoken: problem.spoken,
      question: problem.question,
      choices: selectNumberChoices(answer, 0, Math.max(6, answer + 3), choiceCount, tier, rng),
      wrongPicked: [],
      solved: false,
    };
  }
  const missingAddend = tier === 5 && rng.next() < 0.45;
  const isSub = !missingAddend && rng.next() < 0.45;
  const maxSum = tier === 3 ? 10 : tier === 4 ? 12 : 18;
  const animalIdx = rng.int(PARAMETRIC_STORY_ANIMALS.length);
  const animal = PARAMETRIC_STORY_ANIMALS[animalIdx];
  const { a, b } = pickStoryOperands(maxSum, isSub, missingAddend, rng);
  const problem = buildParametricStoryProblem({ animal, isSub, missingAddend, a, b });
  return {
    kind: "story_math",
    tier,
    problemIndex: 100 + animalIdx,
    isSub: problem.isSub,
    missingAddend,
    showEquation: tier >= 4,
    a: problem.a,
    b: problem.b,
    answer: problem.answer,
    noun: problem.noun,
    nounPlural: problem.nounPlural,
    lines: problem.lines,
    spoken: problem.spoken,
    question: problem.question,
    choices: selectNumberChoices(problem.answer, 0, Math.max(10, problem.answer + 4), choiceCount, tier, rng),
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

/** Generates one seeded round for `activity` while honoring adaptive mastery and anti-repeat. */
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

function masteryWithLast(mastery: ActivityMastery, lastKey: string): ActivityMastery {
  if (!lastKey || mastery.recentKeys[mastery.recentKeys.length - 1] === lastKey) return mastery;
  return { ...mastery, recentKeys: [...mastery.recentKeys, lastKey].slice(-4) };
}

function rangeNumbers(min: number, max: number): number[] {
  return Array.from({ length: Math.max(0, max - min + 1) }, (_, idx) => min + idx);
}

function pickMissingSlot(sounds: readonly string[], tier: Tier, rng: Rng): number {
  if (tier === 1) return 0;
  if (tier === 2) return rng.next() < 0.5 ? 0 : sounds.length - 1;
  if (tier === 3) return rng.next() < 0.65 && sounds.length >= 3 ? 1 : sounds.length - 1;
  const digraphIdx = sounds.findIndex((sound) => sound.length === 2);
  if (digraphIdx >= 0 && rng.next() < 0.65) return digraphIdx;
  return rng.int(sounds.length);
}

function pickStoryTargets(
  sightWords: readonly string[],
  decodableWords: readonly string[],
  tier: Tier,
  rng: Rng,
): string[] {
  if (tier <= 2) return rng.shuffle(sightWords).slice(0, 1);
  if (tier <= 4) return rng.shuffle(sightWords).slice(0, Math.min(2, sightWords.length));
  const pickedSight = rng.shuffle(sightWords).slice(0, Math.min(2, sightWords.length));
  const pickedDecodable = rng.shuffle(decodableWords).slice(0, pickedSight.length >= 2 ? 1 : 2);
  return [...pickedSight, ...pickedDecodable];
}

function pickNonContiguousSecondFrame(extraCount: number, rng: Rng): number[] {
  const slots = rangeNumbers(10, 19);
  for (let attempt = 0; attempt < 12; attempt++) {
    const picked = rng.shuffle(slots).slice(0, extraCount).sort((a, b) => a - b);
    const isContiguous = picked.every((value, idx) => value === 10 + idx);
    if (!isContiguous || extraCount >= 10) return picked;
  }
  return slots.filter((value) => value !== 10).slice(0, extraCount);
}

function numberPatternSpec(ruleLabel: string, rng: Rng): { start: number; step: number } {
  if (ruleLabel === "+1") return { start: 1 + rng.int(10), step: 1 };
  if (ruleLabel === "+2") return { start: 2 * (1 + rng.int(4)), step: 2 };
  if (ruleLabel === "offset+2") return { start: 1 + 2 * rng.int(4), step: 2 };
  if (ruleLabel === "+3") return { start: 1 + rng.int(6), step: 3 };
  if (ruleLabel === "+5") return { start: 5 * (1 + rng.int(3)), step: 5 };
  if (ruleLabel === "+10") return { start: 10 * (1 + rng.int(3)), step: 10 };
  if (ruleLabel === "-1") return { start: 6 + rng.int(12), step: -1 };
  return { start: 10 + rng.int(10), step: -2 };
}

function pickStoryOperands(
  maxSum: number,
  isSub: boolean,
  missingAddend: boolean,
  rng: Rng,
): { a: number; b: number } {
  if (missingAddend) {
    const total = 6 + rng.int(maxSum - 5);
    const a = 2 + rng.int(total - 3);
    return { a, b: total - a };
  }
  if (isSub) {
    const a = 5 + rng.int(maxSum - 4);
    const b = 1 + rng.int(Math.min(a, 9));
    return { a, b };
  }
  const a = 2 + rng.int(Math.max(1, maxSum - 4));
  const b = 1 + rng.int(Math.max(1, Math.min(9, maxSum - a)));
  return { a, b };
}
