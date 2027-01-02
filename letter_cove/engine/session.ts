import { readStorageJson, removeStorage, writeStorageJson } from "@aadhyaa/core";
import { lettersOnly } from "../shared/words.ts";
import {
  createProgress,
  normalizeProgress,
  presetStartingTier,
  recordRoundOutcome,
  type Tier,
  type TierTransition,
} from "./adaptive.ts";
import { CRITTER_SET } from "./curriculum.ts";
import { createRng, generateRound, roundKey } from "./generators.ts";
import type {
  ActivityId,
  AgePreset,
  AnswerResult,
  FeedbackEvent,
  GameRound,
  GameSession,
  ProgressState,
} from "./types.ts";

export { createProgress, normalizeProgress };

export type SettingsPatch = Partial<{
  agePreset: AgePreset;
  tierOverride: Tier | null;
  activityTierOverride: { activity: ActivityId; tier: Tier | null };
}>;

const PROGRESS_STORAGE_KEY = "letter_cove_solid_progress_v1";

export function loadProgress(): ProgressState {
  return normalizeProgress(readStorageJson<unknown>(PROGRESS_STORAGE_KEY));
}

export function saveProgress(progress: ProgressState): void {
  writeStorageJson(PROGRESS_STORAGE_KEY, progress);
}

export function resetProgress(): ProgressState {
  removeStorage(PROGRESS_STORAGE_KEY);
  return createProgress();
}

/** Applies parent setting updates without capping growth or erasing earned tiers. */
export function updateSettings(progress: ProgressState, patch: SettingsPatch): ProgressState {
  let activities = progress.activities;
  if (patch.agePreset !== undefined) {
    const startTier = presetStartingTier(patch.agePreset);
    activities = { ...activities };
    for (const [id, mastery] of Object.entries(activities) as [ActivityId, ProgressState["activities"][ActivityId]][]) {
      if (mastery.roundsPlayed === 0) activities[id] = { ...mastery, tier: startTier };
    }
  }
  if (patch.activityTierOverride !== undefined) {
    const { activity, tier } = patch.activityTierOverride;
    activities = { ...activities, [activity]: { ...activities[activity], tierOverride: tier } };
  }
  return {
    ...progress,
    agePreset: patch.agePreset ?? progress.agePreset,
    tierOverride: patch.tierOverride !== undefined ? patch.tierOverride : progress.tierOverride,
    activities,
  };
}

/** Starts a seeded play session and generates its opening round. */
export function startActivity(activity: ActivityId, progress: ProgressState, seed = Date.now()): GameSession {
  const rng = createRng(seed);
  const round = generateRound(activity, progress, "", rng);
  return { activity, round, misses: 0, usedHelp: false, seed: rng.seed(), lastKey: roundKey(round) };
}

/** Deals the next round using the carried session RNG seed and adaptive mastery state. */
export function nextRound(session: GameSession, progress: ProgressState): GameSession {
  const rng = createRng(session.seed);
  const round = generateRound(session.activity, progress, session.lastKey, rng);
  return { activity: session.activity, round, misses: 0, usedHelp: false, seed: rng.seed(), lastKey: roundKey(round) };
}

/** Flags the active round as assisted so Barnaby help holds adaptive tier steady instead of promoting. */
export function markHelpUsed(session: GameSession): GameSession {
  if (session.usedHelp || session.round.solved) return session;
  return { ...session, usedHelp: true };
}

/** Records a tapped star index so CountingBoard labels stars in the child's tap order. */
export function tapCountingStar(session: GameSession, starIndex: number): GameSession {
  if (session.round.kind !== "counting" || session.round.solved) return session;
  if (session.round.tappedStars.includes(starIndex)) return session;
  const tapped = [...session.round.tappedStars, starIndex];
  return { ...session, round: { ...session.round, tappedStars: tapped } };
}

/** Grades one player input against the active round and updates per-activity mastery and rewards. */
export function answerRound(
  session: GameSession,
  progress: ProgressState,
  input: string | number,
): AnswerResult {
  const { round } = session;
  if (round.solved) return noopResult(session, progress);
  switch (round.kind) {
    case "safari": {
      const picked = String(input);
      if (picked.toLowerCase() === round.targetLetter.toLowerCase()) {
        return winResult(session, progress, { ...round, solved: true }, {
          kind: "safari_good",
          effect: "correct",
          letter: round.targetLetter,
          anchor: round.anchorWord,
        });
      }
      return missResult(session, progress, { ...round, wrongPicked: appendUnique(round.wrongPicked, picked) }, {
        kind: "safari_wrong",
        effect: "wrong",
        picked: picked.toLowerCase(),
        target: round.targetLetter,
      }, round.wrongPicked.includes(picked));
    }
    case "spell": {
      const tileId = String(input);
      const tile = round.tiles.find((item) => item.id === tileId && !(tileId in round.placedSlots));
      if (!tile) return noopResult(session, progress);
      const expected = round.sounds[round.filledCount];
      if (tile.sound !== expected) {
        // Wrong letter never removes or hides any tile; it only gives spoken guidance.
        return missResult(session, progress, round, {
          kind: "spell_wrong",
          effect: "wrong",
          picked: tile.sound,
          expected,
        });
      }
      const filledCount = round.filledCount + 1;
      const placedSlots = { ...round.placedSlots, [tileId]: round.filledCount };
      if (filledCount < round.sounds.length) {
        return {
          session: { ...session, round: { ...round, placedSlots, filledCount } },
          progress,
          feedback: { kind: "spell_dock", effect: "dock", sound: tile.sound },
          completedRound: false,
          tierTransition: "none",
        };
      }
      const completion = completeRound(session, progress, { hatchedWord: round.word });
      return {
        session: {
          ...session,
          round: { ...round, placedSlots, filledCount, solved: true, hatchedNew: completion.hatchedNew },
        },
        progress: completion.progress,
        feedback: {
          kind: "spell_good",
          effect: completion.hatchedNew ? "hatch" : "correct",
          word: round.word,
          sounds: round.sounds,
          hatchedNew: completion.hatchedNew,
        },
        completedRound: true,
        tierTransition: completion.transition,
      };
    }
    case "missing": {
      const picked = String(input);
      if (picked === round.targetSound) {
        return winResult(session, progress, { ...round, solved: true }, {
          kind: "missing_good",
          effect: "correct",
          word: round.word,
          sounds: round.sounds,
        });
      }
      return missResult(session, progress, { ...round, wrongPicked: appendUnique(round.wrongPicked, picked) }, {
        kind: "missing_wrong",
        effect: "wrong",
        picked,
        expected: round.targetSound,
      }, round.wrongPicked.includes(picked));
    }
    case "decode": {
      const picked = String(input);
      if (picked === round.word) {
        return winResult(session, progress, { ...round, solved: true }, {
          kind: "decode_good",
          effect: "correct",
          word: round.word,
          sounds: round.sounds,
        });
      }
      return missResult(session, progress, { ...round, wrongPicked: appendUnique(round.wrongPicked, picked) }, {
        kind: "decode_wrong",
        effect: "wrong",
        picked,
        first: round.sounds[0],
      }, round.wrongPicked.includes(picked));
    }
    case "heart": {
      const picked = String(input);
      if (picked === round.word) {
        return winResult(session, progress, { ...round, solved: true }, {
          kind: "heart_good",
          effect: "correct",
          word: round.word,
        });
      }
      return missResult(session, progress, { ...round, wrongPicked: appendUnique(round.wrongPicked, picked) }, {
        kind: "heart_wrong",
        effect: "wrong",
        picked,
        target: round.word,
      }, round.wrongPicked.includes(picked));
    }
    case "story":
      return answerStoryRound(session, progress, round, Number(input));
    case "counting": {
      const picked = Number(input);
      if (picked === round.targetCount) {
        return winResult(session, progress, { ...round, solved: true }, {
          kind: "counting_good",
          effect: "correct",
          count: picked,
        });
      }
      return missResult(session, progress, { ...round, wrongPicked: appendUnique(round.wrongPicked, picked) }, {
        kind: "math_wrong",
        effect: "wrong",
        picked,
      }, round.wrongPicked.includes(picked));
    }
    case "rocket": {
      const picked = Number(input);
      if (picked === round.missingPart) {
        return winResult(session, progress, { ...round, solved: true }, {
          kind: "rocket_good",
          effect: "rocket",
          partA: round.partA,
          partB: picked,
          whole: round.whole,
        });
      }
      return missResult(session, progress, { ...round, wrongPicked: appendUnique(round.wrongPicked, picked) }, {
        kind: "rocket_wrong",
        effect: "wrong",
        picked,
        whole: round.whole,
      }, round.wrongPicked.includes(picked));
    }
    case "dino": {
      const side = String(input) as "left" | "right";
      const leftWins = round.askMore ? round.leftCount > round.rightCount : round.leftCount < round.rightCount;
      if (side === (leftWins ? "left" : "right")) {
        return winResult(session, progress, { ...round, solved: true }, {
          kind: "dino_good",
          effect: "correct",
          left: round.leftCount,
          right: round.rightCount,
        });
      }
      return missResult(session, progress, { ...round, wrongSide: side }, {
        kind: "dino_wrong",
        effect: "wrong",
        askMore: round.askMore,
        pickedCount: side === "left" ? round.leftCount : round.rightCount,
      });
    }
    case "patterns": {
      const index = Number(input);
      const picked = round.choices[index];
      if (picked && picked.kind === round.answer.kind && picked.value === round.answer.value) {
        return winResult(session, progress, { ...round, solved: true }, {
          kind: "pattern_good",
          effect: "correct",
        });
      }
      return missResult(session, progress, { ...round, wrongPicked: appendUnique(round.wrongPicked, index) }, {
        kind: "pattern_wrong",
        effect: "wrong",
      }, round.wrongPicked.includes(index));
    }
    case "subtraction": {
      const picked = Number(input);
      if (picked === round.remaining) {
        return winResult(session, progress, { ...round, solved: true }, {
          kind: "subtraction_good",
          effect: "splash",
          remaining: round.remaining,
        });
      }
      return missResult(session, progress, { ...round, wrongPicked: appendUnique(round.wrongPicked, picked) }, {
        kind: "math_wrong",
        effect: "wrong",
        picked,
      }, round.wrongPicked.includes(picked));
    }
    case "story_math": {
      const picked = Number(input);
      if (picked === round.answer) {
        return winResult(session, progress, { ...round, solved: true }, {
          kind: "story_math_good",
          effect: "correct",
          answer: round.answer,
          noun: round.answer === 1 ? round.noun : round.nounPlural,
        });
      }
      return missResult(session, progress, { ...round, wrongPicked: appendUnique(round.wrongPicked, picked) }, {
        kind: "math_wrong",
        effect: "wrong",
        picked,
      }, round.wrongPicked.includes(picked));
    }
  }
}

function answerStoryRound(
  session: GameSession,
  progress: ProgressState,
  round: Extract<GameRound, { kind: "story" }>,
  index: number,
): AnswerResult {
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
          ? { kind: "story_pick_scene", effect: "pageTurn", title: round.title, lines: round.lines }
          : { kind: "story_word_hit", effect: "star", word },
        completedRound: false,
        tierTransition: "none",
      };
    }
    const nextNonTargetTaps = round.targetPositions.includes(index) ? round.nonTargetTaps : round.nonTargetTaps + 1;
    return {
      session: { ...session, round: { ...round, nonTargetTaps: nextNonTargetTaps } },
      progress,
      feedback: { kind: "story_word_read", effect: "tap", word },
      completedRound: false,
      tierTransition: "none",
    };
  }
  if (index === round.correctScene) {
    return winResult(session, progress, { ...round, solved: true }, {
      kind: "story_good",
      effect: "correct",
      title: round.title,
    }, { completedStoryIndex: round.storyIndex });
  }
  return missResult(session, progress, { ...round, wrongScenes: appendUnique(round.wrongScenes, index) }, {
    kind: "story_scene_wrong",
    effect: "wrong",
    title: round.title,
    lines: round.lines,
  }, round.wrongScenes.includes(index));
}

function completeRound(
  session: GameSession,
  progress: ProgressState,
  extras: { hatchedWord?: string; completedStoryIndex?: number } = {},
): { progress: ProgressState; transition: TierTransition; hatchedNew: boolean } {
  const locked = progress.tierOverride !== null || progress.activities[session.activity].tierOverride !== null;
  const { mastery, transition } = recordRoundOutcome(progress.activities[session.activity], {
    itemKey: roundKey(session.round),
    misses: session.misses,
    usedHelp: session.usedHelp,
    locked,
  });
  const hatchedNew = Boolean(
    extras.hatchedWord &&
      CRITTER_SET.has(extras.hatchedWord) &&
      !progress.hatchedCritters.includes(extras.hatchedWord),
  );
  const hatchedCritters = hatchedNew ? [...progress.hatchedCritters, extras.hatchedWord!] : progress.hatchedCritters;
  const completedStories =
    extras.completedStoryIndex !== undefined && !progress.completedStories.includes(extras.completedStoryIndex)
      ? [...progress.completedStories, extras.completedStoryIndex]
      : progress.completedStories;
  return {
    transition,
    hatchedNew,
    progress: {
      ...progress,
      activities: { ...progress.activities, [session.activity]: mastery },
      hatchedCritters,
      completedStories,
      stars: progress.stars + 1,
      roundCounter: progress.roundCounter + 1,
    },
  };
}

function winResult(
  session: GameSession,
  progress: ProgressState,
  round: GameRound,
  feedback: FeedbackEvent,
  extras?: { hatchedWord?: string; completedStoryIndex?: number },
): AnswerResult {
  const completion = completeRound(session, progress, extras);
  return {
    session: { ...session, round },
    progress: completion.progress,
    feedback,
    completedRound: true,
    tierTransition: completion.transition,
  };
}

function missResult(
  session: GameSession,
  progress: ProgressState,
  round: GameRound,
  feedback: FeedbackEvent,
  alreadyMissed = false,
): AnswerResult {
  return {
    session: alreadyMissed ? session : { ...session, misses: session.misses + 1, round },
    progress,
    feedback,
    completedRound: false,
    tierTransition: "none",
  };
}

function noopResult(session: GameSession, progress: ProgressState): AnswerResult {
  return {
    session,
    progress,
    feedback: { kind: "noop", effect: "tap" },
    completedRound: false,
    tierTransition: "none",
  };
}

function appendUnique<T>(items: readonly T[], value: T): T[] {
  return items.includes(value) ? [...items] : [...items, value];
}
