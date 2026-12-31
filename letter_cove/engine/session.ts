import { readStorageJson, removeStorage, writeStorageJson } from "@aadhyaa/core";
import { lettersOnly } from "../shared/words.ts";
import { CRITTER_SET, activeReadingStage, presetStageBounds } from "./curriculum.ts";
import { createRng, generateRound, roundKey } from "./generators.ts";
import type {
  ActivityId,
  AgePreset,
  AnswerResult,
  Difficulty,
  GameSession,
  ProgressState,
} from "./types.ts";

const PROGRESS_STORAGE_KEY = "letter_cove_solid_progress_v1";

export function createProgress(): ProgressState {
  return {
    agePreset: 1,
    difficulty: 0,
    readingStage: 1,
    readingStageOverride: null,
    mathSkill: 0,
    mathSkillOverride: null,
    readingAudio: Array(8).fill(0),
    readingEncode: Array(8).fill(0),
    readingDecode: Array(8).fill(0),
    mathMastery: Array(10).fill(0),
    hatchedCritters: [],
    completedStories: [],
    stars: 0,
    scaffoldStreak: 0,
    roundCounter: 0,
  };
}

/** Normalizes partial or untrusted progress data onto valid default array lengths and shapes. */
export function normalizeProgress(raw: Partial<ProgressState> | null | undefined): ProgressState {
  const base = createProgress();
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    readingAudio:
      Array.isArray(raw.readingAudio) && raw.readingAudio.length === 8
        ? [...raw.readingAudio]
        : base.readingAudio,
    readingEncode:
      Array.isArray(raw.readingEncode) && raw.readingEncode.length === 8
        ? [...raw.readingEncode]
        : base.readingEncode,
    readingDecode:
      Array.isArray(raw.readingDecode) && raw.readingDecode.length === 8
        ? [...raw.readingDecode]
        : base.readingDecode,
    mathMastery:
      Array.isArray(raw.mathMastery) && raw.mathMastery.length === 10
        ? [...raw.mathMastery]
        : base.mathMastery,
    hatchedCritters: Array.isArray(raw.hatchedCritters) ? [...raw.hatchedCritters] : [],
    completedStories: Array.isArray(raw.completedStories) ? [...raw.completedStories] : [],
  };
}

export function loadProgress(): ProgressState {
  return normalizeProgress(readStorageJson<Partial<ProgressState>>(PROGRESS_STORAGE_KEY));
}

export function saveProgress(progress: ProgressState): void {
  writeStorageJson(PROGRESS_STORAGE_KEY, progress);
}

export function resetProgress(): ProgressState {
  removeStorage(PROGRESS_STORAGE_KEY);
  return createProgress();
}

/** Applies parent setting updates and clamps auto reading stage to the new age preset bounds. */
export function updateSettings(
  progress: ProgressState,
  patch: Partial<{
    agePreset: AgePreset;
    difficulty: Difficulty;
    readingStageOverride: number | null;
    mathSkillOverride: number | null;
  }>,
): ProgressState {
  const next = { ...progress, ...patch };
  if (patch.agePreset !== undefined && next.readingStageOverride === null) {
    const [lo, hi] = presetStageBounds(next.agePreset);
    next.readingStage = Math.max(lo, Math.min(hi, next.readingStage));
  }
  return next;
}

/** Starts a seeded play session and generates its opening round. */
export function startActivity(activity: ActivityId, progress: ProgressState, seed = Date.now()): GameSession {
  const rng = createRng(seed);
  const round = generateRound(activity, progress, "", rng);
  return { activity, round, misses: 0, seed: rng.seed(), lastKey: roundKey(round) };
}

/** Deals the next non-repeating round using the carried session RNG seed. */
export function nextRound(session: GameSession, progress: ProgressState): GameSession {
  const rng = createRng(session.seed);
  const round = generateRound(session.activity, progress, session.lastKey, rng);
  return { activity: session.activity, round, misses: 0, seed: rng.seed(), lastKey: roundKey(round) };
}

/** Records a tapped star index so CountingBoard labels stars in the child's tap order. */
export function tapCountingStar(session: GameSession, starIndex: number): GameSession {
  if (session.round.kind !== "counting" || session.round.solved) return session;
  const tapped = session.round.tappedStars.includes(starIndex)
    ? session.round.tappedStars
    : [...session.round.tappedStars, starIndex];
  return { ...session, round: { ...session.round, tappedStars: tapped } };
}

/** Grades one player input against the active round and updates mastery and reward counters. */
export function answerRound(
  session: GameSession,
  progress: ProgressState,
  input: string | number,
): AnswerResult {
  const { round } = session;
  if (round.solved) {
    return { session, progress, feedback: { kind: "noop", effect: "tap" }, completedRound: false };
  }
  switch (round.kind) {
    case "safari": {
      const picked = String(input);
      if (picked === round.targetLetter) {
        const { progress: nextProg } = recordReadingSuccess(progress, "audio");
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: nextProg,
          feedback: { kind: "safari_good", effect: "correct", letter: picked, anchor: round.anchorWord },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { kind: "safari_wrong", effect: "wrong", picked, target: round.targetLetter },
        completedRound: false,
      };
    }
    case "spell": {
      const tileId = String(input);
      const tile = round.tiles.find((t) => t.id === tileId && !(tileId in round.placedSlots));
      if (!tile) {
        return { session, progress, feedback: { kind: "noop", effect: "tap" }, completedRound: false };
      }
      const expected = round.sounds[round.filledCount];
      if (tile.sound === expected) {
        const nextFilled = round.filledCount + 1;
        const placedSlots = { ...round.placedSlots, [tileId]: round.filledCount };
        if (nextFilled >= round.sounds.length) {
          const { progress: nextProg, hatchedNew } = recordReadingSuccess(progress, "encode", round.word);
          return {
            session: { ...session, round: { ...round, placedSlots, filledCount: nextFilled, solved: true, hatchedNew } },
            progress: nextProg,
            feedback: {
              kind: "spell_good",
              effect: hatchedNew ? "hatch" : "correct",
              word: round.word,
              sounds: round.sounds,
              hatchedNew,
            },
            completedRound: true,
          };
        }
        return {
          session: { ...session, round: { ...round, placedSlots, filledCount: nextFilled } },
          progress,
          feedback: { kind: "spell_dock", effect: "dock", sound: tile.sound },
          completedRound: false,
        };
      }
      // Wrong letter never removes or hides any tile; it only gives spoken guidance.
      return {
        session: { ...session, misses: session.misses + 1 },
        progress: recordMiss(progress),
        feedback: { kind: "spell_wrong", effect: "wrong", picked: tile.sound, expected },
        completedRound: false,
      };
    }
    case "missing": {
      const picked = String(input);
      if (picked === round.targetSound) {
        const { progress: nextProg } = recordReadingSuccess(progress, "encode");
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: nextProg,
          feedback: { kind: "missing_good", effect: "correct", word: round.word, sounds: round.sounds },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { kind: "missing_wrong", effect: "wrong", picked, expected: round.targetSound },
        completedRound: false,
      };
    }
    case "decode": {
      const picked = String(input);
      if (picked === round.word) {
        const { progress: nextProg } = recordReadingSuccess(progress, "decode");
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: nextProg,
          feedback: { kind: "decode_good", effect: "correct", word: round.word, sounds: round.sounds },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { kind: "decode_wrong", effect: "wrong", picked, first: round.sounds[0] },
        completedRound: false,
      };
    }
    case "heart": {
      const picked = String(input);
      if (picked === round.word) {
        const { progress: nextProg } = recordReadingSuccess(progress, "decode");
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: nextProg,
          feedback: { kind: "heart_good", effect: "correct", word: round.word },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { kind: "heart_wrong", effect: "wrong", picked, target: round.word },
        completedRound: false,
      };
    }
    case "story": {
      const index = Number(input);
      if (round.step === "spot") {
        const word = lettersOnly(round.lines.flat()[index] ?? "");
        if (round.targetPositions.includes(index) && !round.spottedPositions.includes(index)) {
          const spottedPositions = [...round.spottedPositions, index];
          const allFound = spottedPositions.length >= round.targetPositions.length;
          return {
            session: {
              ...session,
              round: { ...round, spottedPositions, step: allFound ? "scene" : "spot" },
            },
            progress,
            feedback: allFound
              ? { kind: "story_pick_scene", effect: "pageTurn" }
              : { kind: "story_word_hit", effect: "star", word },
            completedRound: false,
          };
        }
        return {
          session,
          progress,
          feedback: { kind: "story_word_read", effect: "tap", word },
          completedRound: false,
        };
      }
      if (index === round.correctScene) {
        const { progress: baseProg } = recordReadingSuccess(progress, "decode");
        const completedStories = baseProg.completedStories.includes(round.storyIndex)
          ? baseProg.completedStories
          : [...baseProg.completedStories, round.storyIndex];
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: { ...baseProg, completedStories },
          feedback: { kind: "story_good", effect: "correct", title: round.title },
          completedRound: true,
        };
      }
      const wrongScenes = round.wrongScenes.includes(index) ? round.wrongScenes : [...round.wrongScenes, index];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongScenes } },
        progress: recordMiss(progress),
        feedback: { kind: "story_scene_wrong", effect: "wrong" },
        completedRound: false,
      };
    }
    case "counting": {
      const picked = Number(input);
      if (picked === round.targetCount) {
        const skillSlot = round.frameSize === 20 ? 8 : round.frameSize === 10 ? 1 : 0;
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: recordMathSuccess(progress, skillSlot),
          feedback: { kind: "counting_good", effect: "correct", count: picked },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { kind: "math_wrong", effect: "wrong", picked },
        completedRound: false,
      };
    }
    case "rocket": {
      const picked = Number(input);
      if (picked === round.missingPart) {
        const skillSlot = round.whole >= 10 ? 4 : 3;
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: recordMathSuccess(progress, skillSlot),
          feedback: { kind: "rocket_good", effect: "rocket", partA: round.partA, partB: picked, whole: round.whole },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { kind: "rocket_wrong", effect: "wrong", picked, whole: round.whole },
        completedRound: false,
      };
    }
    case "dino": {
      const side = String(input) as "left" | "right";
      const leftWins = round.askMore ? round.leftCount > round.rightCount : round.leftCount < round.rightCount;
      if (side === (leftWins ? "left" : "right")) {
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: recordMathSuccess(progress, 2),
          feedback: { kind: "dino_good", effect: "correct", left: round.leftCount, right: round.rightCount },
          completedRound: true,
        };
      }
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongSide: side } },
        progress: recordMiss(progress),
        feedback: {
          kind: "dino_wrong",
          effect: "wrong",
          askMore: round.askMore,
          pickedCount: side === "left" ? round.leftCount : round.rightCount,
        },
        completedRound: false,
      };
    }
    case "patterns": {
      const index = Number(input);
      const picked = round.choices[index];
      if (picked && picked.kind === round.answer.kind && picked.value === round.answer.value) {
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: recordMathSuccess(progress, picked.kind === "number" ? 7 : 6),
          feedback: { kind: "pattern_good", effect: "correct" },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(index) ? round.wrongPicked : [...round.wrongPicked, index];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { kind: "pattern_wrong", effect: "wrong" },
        completedRound: false,
      };
    }
    case "subtraction": {
      const picked = Number(input);
      if (picked === round.remaining) {
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: recordMathSuccess(progress, 5),
          feedback: { kind: "subtraction_good", effect: "splash", remaining: round.remaining },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { kind: "math_wrong", effect: "wrong", picked },
        completedRound: false,
      };
    }
    case "story_math": {
      const picked = Number(input);
      if (picked === round.answer) {
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: recordMathSuccess(progress, 9),
          feedback: {
            kind: "story_math_good",
            effect: "correct",
            answer: round.answer,
            noun: round.answer === 1 ? round.noun : round.nounPlural,
          },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { kind: "math_wrong", effect: "wrong", picked },
        completedRound: false,
      };
    }
  }
}

/** Increments stage vector mastery, advances auto stage at threshold, and unlocks critter words. */
function recordReadingSuccess(
  progress: ProgressState,
  vector: "audio" | "encode" | "decode",
  word?: string,
): { progress: ProgressState; hatchedNew: boolean } {
  const stage = Math.max(0, Math.min(7, activeReadingStage(progress)));
  const audio = [...progress.readingAudio];
  const encode = [...progress.readingEncode];
  const decode = [...progress.readingDecode];
  if (vector === "audio") audio[stage]++;
  else if (vector === "encode") encode[stage]++;
  else decode[stage]++;
  let readingStage = progress.readingStage;
  if (progress.readingStageOverride === null) {
    const [, hi] = presetStageBounds(progress.agePreset);
    if (audio[stage] + encode[stage] + decode[stage] >= 6 && readingStage < hi) readingStage++;
  }
  const hatchedNew = Boolean(word && CRITTER_SET.has(word) && !progress.hatchedCritters.includes(word));
  const hatchedCritters = hatchedNew ? [...progress.hatchedCritters, word!] : progress.hatchedCritters;
  return {
    hatchedNew,
    progress: {
      ...progress,
      readingStage,
      readingAudio: audio,
      readingEncode: encode,
      readingDecode: decode,
      hatchedCritters,
      stars: progress.stars + 1,
      scaffoldStreak: 0,
      roundCounter: progress.roundCounter + 1,
    },
  };
}

/** Increments math skill mastery and advances the auto skill slot after 3 successes. */
function recordMathSuccess(progress: ProgressState, skillSlot: number): ProgressState {
  const slot = Math.max(0, Math.min(9, skillSlot));
  const mastery = [...progress.mathMastery];
  mastery[slot] = Math.min(20, mastery[slot] + 1);
  let mathSkill = progress.mathSkill;
  if (progress.mathSkillOverride === null && mastery[slot] >= 3 && mathSkill < 9) {
    mathSkill = (mathSkill + 1) % 10;
  }
  return {
    ...progress,
    mathSkill,
    mathMastery: mastery,
    stars: progress.stars + 1,
    scaffoldStreak: 0,
    roundCounter: progress.roundCounter + 1,
  };
}

/** Tracks consecutive misses so `effectiveDifficulty` can soften after repeated struggles. */
function recordMiss(progress: ProgressState): ProgressState {
  return { ...progress, scaffoldStreak: progress.scaffoldStreak + 1 };
}
