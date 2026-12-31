import type { WorldId } from "../shared/worlds.ts";

export type { WorldId };

export type ActivityId = never;

export type ActivityCategory = "reading" | "math";

export type Difficulty = 0 | 1 | 2;
export type AgePreset = 0 | 1 | 2 | 3;

export interface ActivityMeta {
  id: ActivityId;
  title: string;
  category: ActivityCategory;
  world: WorldId;
  accent: string;
  previewImage: string;
  helpCharacter: string;
}

/** Persistent child mastery counters, curriculum overrides, and collectible progress. */
export interface ProgressState {
  agePreset: AgePreset;
  difficulty: Difficulty;
  readingStage: number;
  readingStageOverride: number | null;
  mathSkill: number;
  mathSkillOverride: number | null;
  readingAudio: number[];
  readingEncode: number[];
  readingDecode: number[];
  mathMastery: number[];
  hatchedCritters: string[];
  completedStories: number[];
  stars: number;
  scaffoldStreak: number;
  roundCounter: number;
}

export type GameRound = {
  kind: never;
  solved: boolean;
};

export type RoundEffect =
  | "tap"
  | "dock"
  | "correct"
  | "wrong"
  | "hatch"
  | "star"
  | "splash"
  | "rocket"
  | "pageTurn";

export type FeedbackEvent = { kind: "noop"; effect: "tap" };

/** Active activity play session holding RNG state, consecutive misses, and de-duplication key. */
export interface GameSession {
  activity: ActivityId;
  round: GameRound;
  misses: number;
  seed: number;
  lastKey: string;
}

export interface AnswerResult {
  session: GameSession;
  progress: ProgressState;
  feedback: FeedbackEvent;
  completedRound: boolean;
}
