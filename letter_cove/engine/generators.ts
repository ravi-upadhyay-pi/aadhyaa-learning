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
  MISSING_DIGRAPH_POOL,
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

interface ValleyTemplate {
  ruleLabel: string;
  seq: readonly number[];
  answer: number;
}

type StoryMathMode = "add" | "sub" | "missing";

const SIGHT_CANDIDATES = new Set(HEART_WORDS.map((item) => item.word));
const DECODABLE_SET = new Set(DECODABLE_WORDS);
const ALL_LETTERS_26 = lettersForStage(4);
const SAFARI_T5_POOL: readonly string[] = [...ALL_LETTERS_26, ...DIGRAPH_SOUNDS];
const VELAR_COLLISIONS = new Set(["c", "k", "ck"]);
const DIGRAPH_ANCHORS: Record<string, string> = {
  qu: "queen",
  sh: "ship",
  ch: "chin",
  th: "moth",
  ng: "ring",
};
const SAFARI_POOLS: Record<Tier, readonly string[]> = {
  1: lettersForStage(1),
  2: lettersForStage(2),
  3: lettersForStage(3),
  4: ALL_LETTERS_26,
  5: SAFARI_T5_POOL,
};
const HEART_POOL_COUNTS: Record<Tier, number> = {
  1: 5,
  2: 9,
  3: 12,
  4: HEART_WORDS.length,
  5: HEART_WORDS.length,
};
const STORY_INDEX_RANGES: Record<Tier, readonly [number, number]> = {
  1: [0, 1],
  2: [0, 3],
  3: [1, 5],
  4: [3, 7],
  5: [4, 7],
};
const ROCKET_WHOLES: Record<Tier, readonly number[]> = {
  1: [5],
  2: [6, 7, 8],
  3: [10],
  4: [7, 8, 9, 10],
  5: [12, 15, 20],
};
const DINO_RANGES: Record<Tier, readonly [number, number, number, number]> = {
  1: [1, 5, 2, 4],
  2: [1, 6, 2, 5],
  3: [2, 8, 1, 2],
  4: [4, 10, 1, 2],
  5: [6, 12, 1, 1],
};
const SUBTRACTION_RANGES: Record<Tier, readonly [number, number, number]> = {
  1: [2, 5, 1],
  2: [2, 6, 1],
  3: [5, 10, 1],
  4: [6, 10, 1],
  5: [10, 15, 2],
};
const STORY_MATH_MAX_SUM: Record<3 | 4 | 5, number> = {
  3: 10,
  4: 12,
  5: 18,
};
const VALLEY_TEMPLATES: Record<1 | 2 | 3 | 4, readonly ValleyTemplate[]> = {
  1: [{ ruleLabel: "AB", seq: [0, 1, 0, 1, 0], answer: 1 }],
  2: [
    { ruleLabel: "AB", seq: [0, 1, 0, 1, 0], answer: 1 },
    { ruleLabel: "AAB", seq: [0, 0, 1, 0, 0], answer: 1 },
    { ruleLabel: "ABB", seq: [0, 1, 1, 0, 1], answer: 1 },
  ],
  3: [
    { ruleLabel: "ABC", seq: [0, 1, 2, 0, 1], answer: 2 },
    { ruleLabel: "AABB", seq: [0, 0, 1, 1, 0], answer: 0 },
  ],
  4: [
    { ruleLabel: "ABCD", seq: [0, 1, 2, 3, 0], answer: 1 },
    { ruleLabel: "ABAC", seq: [0, 1, 0, 2, 0], answer: 1 },
  ],
};
const NUMBER_PATTERN_SPECS: Record<string, (rng: Rng) => { start: number; step: number }> = {
  "+1": (rng) => ({ start: 1 + rng.int(10), step: 1 }),
  "+2": (rng) => ({ start: 2 * (1 + rng.int(4)), step: 2 }),
  "offset+2": (rng) => ({ start: 1 + 2 * rng.int(4), step: 2 }),
  "+3": (rng) => ({ start: 1 + rng.int(6), step: 3 }),
  "+5": (rng) => ({ start: 5 * (1 + rng.int(3)), step: 5 }),
  "+10": (rng) => ({ start: 10 * (1 + rng.int(3)), step: 10 }),
  "-1": (rng) => ({ start: 6 + rng.int(12), step: -1 }),
  "-2": (rng) => ({ start: 10 + rng.int(10), step: -2 }),
};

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
    case "patterns": return patternKey(round.ruleLabel, round.answer.kind, round.answer.value);
    case "subtraction": return `${round.startCount}-${round.takeAway}`;
    case "story_math": return storyMathKey(round.missingAddend ? "missing" : round.isSub ? "sub" : "add", round.problemIndex);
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

function makeSafariRound(progress: ProgressState, lastKey: string, rng: Rng): SafariRound {
  const tier = activeTier(progress, "safari");
  const pool = SAFARI_POOLS[tier];
  const targetLetter = selectAdaptiveItem(pool, (letter) => letter, masteryWithLast(progress.activities.safari, lastKey), rng);
  const distractorPool = pool.filter(
    (item) => !(targetLetter === "qu" && item === "q") && !(targetLetter === "q" && item === "qu"),
  );
  const others = selectLetterDistractors(targetLetter, distractorPool, tier, tier, rng);
  const upperChance = tier <= 2 ? 0 : tier === 3 ? 0.4 : 0.5;
  const formatCase = (glyph: string): string =>
    glyph.length === 1 && upperChance > 0 && rng.next() < upperChance ? glyph.toUpperCase() : glyph;
  const targetChoice = formatCase(targetLetter);
  return {
    kind: "safari",
    tier,
    targetLetter,
    targetChoice,
    anchorWord: ANCHORS[targetLetter] ?? DIGRAPH_ANCHORS[targetLetter],
    anchorCued: tier <= 3,
    choices: rng.shuffle([targetChoice, ...others.map(formatCase)]),
    wrongPicked: [],
    solved: false,
  };
}

function makeSpellRound(progress: ProgressState, lastKey: string, rng: Rng): SpellRound {
  const tier = activeTier(progress, "spell");
  const word = selectAdaptiveItem(
    decodableWordsForStage(tier + 1),
    (item) => item,
    masteryWithLast(progress.activities.spell, lastKey),
    rng,
  );
  const sounds = wordSounds(word);
  const hasVelar = sounds.some((sound) => VELAR_COLLISIONS.has(sound));
  const distractorPool = ALL_SOUNDS_FOR_DISTRACTORS.filter(
    (sound) => !sounds.includes(sound) && !(hasVelar && VELAR_COLLISIONS.has(sound)) && (tier >= 4 || sound.length === 1),
  );
  const extras = selectLetterDistractors(sounds[0], distractorPool, tier <= 2 ? 1 : tier <= 4 ? 2 : 3, tier, rng);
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
  const words = tier <= 4 ? decodableWordsForStage(tier + 1) : [...STAGE5_DIGRAPH_WORDS, ...STAGE6_BLEND_WORDS];
  const word = selectAdaptiveItem(words, (item) => item, masteryWithLast(progress.activities.missing, lastKey), rng);
  const sounds = wordSounds(word);
  const blankSlot = pickMissingSlot(sounds, tier, rng);
  const targetSound = sounds[blankSlot];
  const choiceCount = choiceCountForTier(tier);
  const isVowel = "aeiou".includes(targetSound);
  const soundPool =
    targetSound.length === 2
      ? MISSING_DIGRAPH_POOL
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
  const allWords = decodableWordsForStage(tier + 1);
  const targetPool = tier === 5 ? [...STAGE5_DIGRAPH_WORDS, ...STAGE6_BLEND_WORDS, ...allWords.filter((word) => wordStage(word) === 4)] : allWords;
  const word = selectAdaptiveItem(targetPool, (item) => item, masteryWithLast(progress.activities.decode, lastKey), rng);
  const others = selectWordDistractors(word, allWords, tier === 1 ? 1 : tier <= 3 ? 2 : 3, tier, rng);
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
  const target = selectAdaptiveItem(
    heartWordsForCount(HEART_POOL_COUNTS[tier]),
    (item) => item.word,
    masteryWithLast(progress.activities.heart, lastKey),
    rng,
  );
  const others = selectWordDistractors(
    target.word,
    HEART_WORDS.map((item) => item.word),
    choiceCountForTier(tier) - 1,
    tier,
    rng,
  );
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
  const [minIdx, maxIdx] = STORY_INDEX_RANGES[tier];
  const storyIndex = selectAdaptiveItem(
    rangeNumbers(minIdx, maxIdx),
    (idx) => String(idx),
    masteryWithLast(progress.activities.story, lastKey),
    rng,
  );
  const story = STORIES[storyIndex];
  const flatWords = story.lines.flat();
  const sightWords = [...new Set(flatWords.map(lettersOnly).filter((word) => SIGHT_CANDIDATES.has(word)))];
  const decodableInStory = [
    ...new Set(flatWords.map(lettersOnly).filter((word) => !SIGHT_CANDIDATES.has(word) && DECODABLE_SET.has(word))),
  ];
  const targetSet = new Set(pickStoryTargets(sightWords, decodableInStory, tier, rng));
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
  const frameSize: 5 | 10 | 20 = tier === 1 ? 5 : tier <= 3 ? 10 : 20;
  const range =
    tier === 3
      ? rng.next() < 0.7
        ? [6, 7, 8, 9, 10]
        : [1, 2, 3, 4, 5]
      : rangeNumbers(frameSize === 20 ? 11 : tier === 2 ? 4 : 1, frameSize);
  const targetCount = selectAdaptiveItem(range, (n) => String(n), masteryWithLast(progress.activities.counting, lastKey), rng);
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
    choices: selectNumberChoices(targetCount, frameSize === 20 ? 10 : 1, frameSize, choiceCountForTier(tier), tier, rng),
    wrongPicked: [],
    tappedStars: [],
    solved: false,
  };
}

function makeRocketRound(progress: ProgressState, lastKey: string, rng: Rng): RocketRound {
  const tier = activeTier(progress, "rocket");
  const pairs: { whole: number; partA: number; missingPart: number }[] = [];
  for (const whole of ROCKET_WHOLES[tier]) {
    const maxMissing = tier === 5 ? 10 : whole - 1;
    for (let missingPart = 1; missingPart <= maxMissing; missingPart++) {
      pairs.push({ whole, partA: whole - missingPart, missingPart });
    }
  }
  const chosen = selectAdaptiveItem(pairs, (item) => `${item.whole}-${item.partA}`, masteryWithLast(progress.activities.rocket, lastKey), rng);
  return {
    kind: "rocket",
    tier,
    whole: chosen.whole,
    partA: chosen.partA,
    missingPart: chosen.missingPart,
    fadeDots: tier >= 4,
    choices: selectNumberChoices(chosen.missingPart, 1, tier === 5 ? 10 : chosen.whole - 1, choiceCountForTier(tier), tier, rng),
    wrongPicked: [],
    solved: false,
  };
}

function makeDinoRound(progress: ProgressState, lastKey: string, rng: Rng): DinoRound {
  const tier = activeTier(progress, "dino");
  const [minCount, maxCount, minGap, maxGap] = DINO_RANGES[tier];
  const pairs: { leftCount: number; rightCount: number; askMore: boolean }[] = [];
  for (let leftCount = minCount; leftCount <= maxCount; leftCount++) {
    for (let rightCount = minCount; rightCount <= maxCount; rightCount++) {
      const gap = Math.abs(leftCount - rightCount);
      if (gap < minGap || gap > maxGap) continue;
      pairs.push({ leftCount, rightCount, askMore: true });
      if (tier >= 2) pairs.push({ leftCount, rightCount, askMore: false });
    }
  }
  const chosen = selectAdaptiveItem(pairs, (p) => `${p.leftCount}-${p.rightCount}-${p.askMore}`, masteryWithLast(progress.activities.dino, lastKey), rng);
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

function makePatternRound(progress: ProgressState, lastKey: string, rng: Rng): PatternRound {
  const tier = activeTier(progress, "patterns");
  const mastery = masteryWithLast(progress.activities.patterns, lastKey);
  if (tier === 5) return makeNumberPatternRound(tier, mastery, rng, ["-1", "-2", "+3", "offset+2", "+5", "+10"], 5);
  if (tier === 4 && rng.next() < 0.6) return makeNumberPatternRound(tier, mastery, rng, ["+2", "+5", "+10"], 4);
  if (tier === 3 && rng.next() < 0.45) return makeNumberPatternRound(tier, mastery, rng, ["+1"], 4);
  const chosen = selectAdaptiveItem(VALLEY_TEMPLATES[tier], (tpl) => patternKey(tpl.ruleLabel, "valley", tpl.answer), mastery, rng);
  const theme = rng.int(5);
  const choiceCount = tier <= 2 ? 3 : 4;
  const baseValues = new Set<number>([...chosen.seq, chosen.answer]);
  for (let val = 0; baseValues.size < choiceCount; val++) baseValues.add(val);
  return {
    kind: "patterns",
    tier,
    sequence: chosen.seq.map((value) => ({ kind: "valley", value, theme })),
    answer: { kind: "valley", value: chosen.answer, theme },
    choices: rng.shuffle([...baseValues].slice(0, choiceCount)).map((value) => ({ kind: "valley", value, theme })),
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
  const ruleLabel = selectAdaptiveItem(rules, (rule) => patternKey(rule, "number"), mastery, rng);
  const { start, step } = NUMBER_PATTERN_SPECS[ruleLabel](rng);
  const answerVal = start + 4 * step;
  const span = Math.max(4, Math.abs(step) * 2);
  return {
    kind: "patterns",
    tier,
    sequence: [0, 1, 2, 3].map((idx) => ({ kind: "number", value: start + idx * step, theme: 0 })),
    answer: { kind: "number", value: answerVal, theme: 0 },
    choices: selectNumberChoices(answerVal, Math.max(0, answerVal - span), answerVal + span, choiceCount, tier, rng).map(
      (value) => ({ kind: "number", value, theme: 0 }),
    ),
    wrongPicked: [],
    ruleLabel,
    solved: false,
  };
}

function makeSubtractionRound(progress: ProgressState, lastKey: string, rng: Rng): SubtractionRound {
  const tier = activeTier(progress, "subtraction");
  const [minStart, maxStart, minTake] = SUBTRACTION_RANGES[tier];
  const pairs: { startCount: number; takeAway: number }[] = [];
  for (let startCount = minStart; startCount <= maxStart; startCount++) {
    const maxTake = tier === 1 ? startCount - 1 : tier === 5 ? Math.min(7, startCount) : startCount;
    for (let takeAway = minTake; takeAway <= maxTake; takeAway++) pairs.push({ startCount, takeAway });
  }
  const chosen = selectAdaptiveItem(pairs, (p) => `${p.startCount}-${p.takeAway}`, masteryWithLast(progress.activities.subtraction, lastKey), rng);
  const remaining = chosen.startCount - chosen.takeAway;
  return {
    kind: "subtraction",
    tier,
    startCount: chosen.startCount,
    takeAway: chosen.takeAway,
    remaining,
    showEquation: tier >= 4,
    choices: selectNumberChoices(remaining, 0, Math.max(5, chosen.startCount), choiceCountForTier(tier), tier, rng),
    wrongPicked: [],
    solved: false,
  };
}

function makeStoryMathRound(progress: ProgressState, lastKey: string, rng: Rng): StoryMathRound {
  const tier = activeTier(progress, "story_math");
  const mastery = masteryWithLast(progress.activities.story_math, lastKey);
  const choiceCount = choiceCountForTier(tier);
  if (tier === 1 || tier === 2) {
    const candidates = STORY_PROBLEMS.map((problem, index) => ({ problem, index })).filter(({ problem }) =>
      tier === 1 ? !problem.isSub && problem.a + problem.b <= 5 : true,
    );
    const { problem, index } = selectAdaptiveItem(
      candidates,
      ({ problem: candidate, index: idx }) => storyMathKey(candidate.isSub ? "sub" : "add", idx),
      mastery,
      rng,
    );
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
  const modes: readonly StoryMathMode[] = tier === 5 ? ["add", "sub", "missing"] : ["add", "sub"];
  const templates = modes.flatMap((mode) =>
    PARAMETRIC_STORY_ANIMALS.map((animal, animalIdx) => ({ mode, animal, animalIdx })),
  );
  const chosen = selectAdaptiveItem(templates, ({ mode, animalIdx }) => storyMathKey(mode, 100 + animalIdx), mastery, rng);
  const missingAddend = chosen.mode === "missing";
  const isSub = chosen.mode === "sub";
  const { a, b } = pickStoryOperands(STORY_MATH_MAX_SUM[tier], isSub, missingAddend, rng);
  const problem = buildParametricStoryProblem({ animal: chosen.animal, isSub, missingAddend, a, b });
  return {
    kind: "story_math",
    tier,
    problemIndex: 100 + chosen.animalIdx,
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

function patternKey(ruleLabel: string, kind: PatternItem["kind"], value = 0): string {
  return kind === "number" ? `${ruleLabel}-number` : `${ruleLabel}-valley-${value}`;
}

function storyMathKey(mode: StoryMathMode, problemIndex: number): string {
  const prefix = mode === "missing" ? "m" : mode === "sub" ? "s" : "a";
  return `${prefix}-${problemIndex}`;
}

function choiceCountForTier(tier: Tier): number {
  return tier <= 2 ? 3 : tier <= 4 ? 4 : 5;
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
    if (!picked.every((value, idx) => value === 10 + idx) || extraCount >= 10) return picked;
  }
  return slots.filter((value) => value !== 10).slice(0, extraCount);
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
    return { a, b: 1 + rng.int(Math.min(a, 9)) };
  }
  const a = 2 + rng.int(Math.max(1, maxSum - 4));
  return { a, b: 1 + rng.int(Math.max(1, Math.min(9, maxSum - a))) };
}
