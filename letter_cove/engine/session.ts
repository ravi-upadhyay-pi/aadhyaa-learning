import { forgetSaved, readSaved, writeSaved } from "../shared/storage.ts";
import { lettersOnly } from "../shared/words.ts";
import { CRITTER_SET, activeMathSkill, activeReadingStage, presetStageBounds } from "./curriculum.ts";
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

export function loadProgress(): ProgressState {
  const raw = readSaved(PROGRESS_STORAGE_KEY);
  if (!raw) return createProgress();
  try {
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    const base = createProgress();
    return {
      ...base,
      ...parsed,
      readingAudio: Array.isArray(parsed.readingAudio) && parsed.readingAudio.length === 8 ? parsed.readingAudio : base.readingAudio,
      readingEncode: Array.isArray(parsed.readingEncode) && parsed.readingEncode.length === 8 ? parsed.readingEncode : base.readingEncode,
      readingDecode: Array.isArray(parsed.readingDecode) && parsed.readingDecode.length === 8 ? parsed.readingDecode : base.readingDecode,
      mathMastery: Array.isArray(parsed.mathMastery) && parsed.mathMastery.length === 10 ? parsed.mathMastery : base.mathMastery,
      hatchedCritters: Array.isArray(parsed.hatchedCritters) ? parsed.hatchedCritters : [],
      completedStories: Array.isArray(parsed.completedStories) ? parsed.completedStories : [],
    };
  } catch {
    return createProgress();
  }
}

export function saveProgress(progress: ProgressState): void {
  writeSaved(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
}

export function resetProgress(): ProgressState {
  forgetSaved(PROGRESS_STORAGE_KEY);
  return createProgress();
}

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

export function startActivity(activity: ActivityId, progress: ProgressState, seed = Date.now()): GameSession {
  const rng = createRng(seed);
  const round = generateRound(activity, progress, "", rng);
  return { activity, round, misses: 0, seed: rng.seed(), lastKey: roundKey(round) };
}

export function nextRound(session: GameSession, progress: ProgressState): GameSession {
  const rng = createRng(session.seed);
  const round = generateRound(session.activity, progress, session.lastKey, rng);
  return { activity: session.activity, round, misses: 0, seed: rng.seed(), lastKey: roundKey(round) };
}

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
    const totalAtStage = audio[stage] + encode[stage] + decode[stage];
    if (totalAtStage >= 6 && readingStage < hi) readingStage++;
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

function recordMiss(progress: ProgressState): ProgressState {
  return { ...progress, scaffoldStreak: progress.scaffoldStreak + 1 };
}

export function tapCountingStar(session: GameSession, starIndex: number): GameSession {
  if (session.round.kind !== "counting" || session.round.solved) return session;
  const tapped = session.round.tappedStars.includes(starIndex)
    ? session.round.tappedStars
    : [...session.round.tappedStars, starIndex];
  return { ...session, round: { ...session.round, tappedStars: tapped } };
}

export function answerRound(
  session: GameSession,
  progress: ProgressState,
  input: string | number,
): AnswerResult {
  const { round } = session;
  if (round.solved) {
    return { session, progress, feedback: { effect: "tap", speechKey: "noop" }, completedRound: false };
  }

  switch (round.kind) {
    case "safari": {
      const picked = String(input);
      if (picked === round.targetLetter) {
        const { progress: nextProg } = recordReadingSuccess(progress, "audio");
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: nextProg,
          feedback: { effect: "correct", speechKey: "safari_good", data: { letter: picked, anchor: round.anchorWord } },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { effect: "wrong", speechKey: "safari_wrong", data: { picked, target: round.targetLetter } },
        completedRound: false,
      };
    }

    case "spell": {
      const tileId = String(input);
      const tile = round.tiles.find((t) => t.id === tileId && t.placedSlot === null);
      if (!tile) {
        return { session, progress, feedback: { effect: "tap", speechKey: "noop" }, completedRound: false };
      }
      const expected = round.sounds[round.filledCount];
      if (tile.sound === expected) {
        const nextFilled = round.filledCount + 1;
        const tiles = round.tiles.map((t) => (t.id === tileId ? { ...t, placedSlot: round.filledCount } : t));
        const done = nextFilled >= round.sounds.length;
        if (done) {
          const { progress: nextProg, hatchedNew } = recordReadingSuccess(progress, "encode", round.word);
          return {
            session: { ...session, round: { ...round, tiles, filledCount: nextFilled, solved: true, hatchedNew } },
            progress: nextProg,
            feedback: {
              effect: hatchedNew ? "hatch" : "correct",
              speechKey: "spell_good",
              data: { word: round.word, sounds: round.sounds, hatchedNew },
            },
            completedRound: true,
          };
        }
        return {
          session: { ...session, round: { ...round, tiles, filledCount: nextFilled } },
          progress,
          feedback: { effect: "dock", speechKey: "spell_dock", data: { sound: tile.sound } },
          completedRound: false,
        };
      }
      // Wrong letter NEVER removes or hides any tile — it only gives friendly spoken guidance.
      return {
        session: { ...session, misses: session.misses + 1 },
        progress: recordMiss(progress),
        feedback: { effect: "wrong", speechKey: "spell_wrong", data: { picked: tile.sound, expected } },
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
          feedback: { effect: "correct", speechKey: "missing_good", data: { word: round.word, sounds: round.sounds } },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { effect: "wrong", speechKey: "missing_wrong", data: { picked, expected: round.targetSound } },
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
          feedback: { effect: "correct", speechKey: "decode_good", data: { word: round.word, sounds: round.sounds } },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { effect: "wrong", speechKey: "decode_wrong", data: { picked, word: round.word, first: round.sounds[0] } },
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
          feedback: { effect: "correct", speechKey: "heart_good", data: { word: round.word, sentence: round.sentence } },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { effect: "wrong", speechKey: "heart_wrong", data: { picked, target: round.word } },
        completedRound: false,
      };
    }

    case "story": {
      const index = Number(input);
      if (round.step === "spot") {
        const flat = round.lines.flat();
        const word = lettersOnly(flat[index] ?? "");
        if (round.targetPositions.includes(index) && !round.spottedPositions.includes(index)) {
          const spottedPositions = [...round.spottedPositions, index];
          const allFound = spottedPositions.length >= round.targetPositions.length;
          return {
            session: {
              ...session,
              round: { ...round, spottedPositions, step: allFound ? "scene" : "spot" },
            },
            progress,
            feedback: {
              effect: allFound ? "pageTurn" : "star",
              speechKey: allFound ? "story_pick_scene" : "story_word_hit",
              data: { word },
            },
            completedRound: false,
          };
        }
        return {
          session,
          progress,
          feedback: { effect: "tap", speechKey: "story_word_read", data: { word } },
          completedRound: false,
        };
      }
      // Step 2: scene choice
      if (index === round.correctScene) {
        const { progress: baseProg } = recordReadingSuccess(progress, "decode");
        const completedStories = baseProg.completedStories.includes(round.storyIndex)
          ? baseProg.completedStories
          : [...baseProg.completedStories, round.storyIndex];
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: { ...baseProg, completedStories },
          feedback: { effect: "correct", speechKey: "story_good", data: { title: round.title } },
          completedRound: true,
        };
      }
      const wrongScenes = round.wrongScenes.includes(index) ? round.wrongScenes : [...round.wrongScenes, index];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongScenes } },
        progress: recordMiss(progress),
        feedback: { effect: "wrong", speechKey: "story_scene_wrong", data: { label: round.scenes[index]?.label ?? "" } },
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
          feedback: { effect: "correct", speechKey: "counting_good", data: { count: picked } },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { effect: "wrong", speechKey: "math_wrong", data: { picked } },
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
          feedback: {
            effect: "rocket",
            speechKey: "rocket_good",
            data: { partA: round.partA, partB: picked, whole: round.whole },
          },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { effect: "wrong", speechKey: "rocket_wrong", data: { picked, partA: round.partA, whole: round.whole } },
        completedRound: false,
      };
    }

    case "dino": {
      const side = String(input) as "left" | "right";
      const leftWins = round.askMore ? round.leftCount > round.rightCount : round.leftCount < round.rightCount;
      const correctSide = leftWins ? "left" : "right";
      if (side === correctSide) {
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: recordMathSuccess(progress, 2),
          feedback: {
            effect: "correct",
            speechKey: "dino_good",
            data: { askMore: round.askMore, left: round.leftCount, right: round.rightCount, theme: round.itemTheme },
          },
          completedRound: true,
        };
      }
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongSide: side } },
        progress: recordMiss(progress),
        feedback: {
          effect: "wrong",
          speechKey: "dino_wrong",
          data: {
            askMore: round.askMore,
            pickedCount: side === "left" ? round.leftCount : round.rightCount,
            otherCount: side === "left" ? round.rightCount : round.leftCount,
          },
        },
        completedRound: false,
      };
    }

    case "patterns": {
      const index = Number(input);
      const picked = round.choices[index];
      if (picked && picked.kind === round.answer.kind && picked.value === round.answer.value) {
        const skillSlot = picked.kind === "number" ? 7 : 6;
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: recordMathSuccess(progress, skillSlot),
          feedback: { effect: "correct", speechKey: "pattern_good", data: { value: picked.value, kind: picked.kind } },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(index) ? round.wrongPicked : [...round.wrongPicked, index];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { effect: "wrong", speechKey: "pattern_wrong" },
        completedRound: false,
      };
    }

    case "subtraction": {
      const picked = Number(input);
      if (picked === round.remaining) {
        return {
          session: { ...session, round: { ...round, solved: true } },
          progress: recordMathSuccess(progress, 5),
          feedback: {
            effect: "splash",
            speechKey: "subtraction_good",
            data: { start: round.startCount, takeAway: round.takeAway, remaining: round.remaining },
          },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { effect: "wrong", speechKey: "math_wrong", data: { picked } },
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
            effect: "correct",
            speechKey: "story_math_good",
            data: { answer: round.answer, noun: round.answer === 1 ? round.noun : round.nounPlural },
          },
          completedRound: true,
        };
      }
      const wrongPicked = round.wrongPicked.includes(picked) ? round.wrongPicked : [...round.wrongPicked, picked];
      return {
        session: { ...session, misses: session.misses + 1, round: { ...round, wrongPicked } },
        progress: recordMiss(progress),
        feedback: { effect: "wrong", speechKey: "math_wrong", data: { picked } },
        completedRound: false,
      };
    }
  }
}

export function activeSkillSummary(progress: ProgressState): { readingStage: number; mathSkill: number } {
  return {
    readingStage: activeReadingStage(progress),
    mathSkill: activeMathSkill(progress),
  };
}
