import type { WorldId } from "../shared/worlds.ts";

export type { WorldId };

export type ActivityId =
  | "safari"
  | "spell"
  | "missing"
  | "decode"
  | "heart";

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

export interface SafariRound {
  kind: "safari";
  targetLetter: string;
  anchorWord: string;
  choices: string[];
  wrongPicked: string[];
  solved: boolean;
}

export interface SpellTile {
  id: string;
  sound: string;
}

export interface SpellRound {
  kind: "spell";
  word: string;
  sounds: string[];
  filledCount: number;
  tiles: SpellTile[];
  placedSlots: Record<string, number>;
  solved: boolean;
  hatchedNew: boolean;
}

export interface MissingRound {
  kind: "missing";
  word: string;
  sounds: string[];
  blankSlot: number;
  targetSound: string;
  choices: string[];
  wrongPicked: string[];
  solved: boolean;
}

export interface DecodeRound {
  kind: "decode";
  word: string;
  sounds: string[];
  choices: string[];
  wrongPicked: string[];
  solved: boolean;
}

export interface HeartRound {
  kind: "heart";
  word: string;
  sounds: string[];
  heartMask: number;
  sentence: string;
  choices: string[];
  wrongPicked: string[];
  solved: boolean;
}

export type GameRound =
  | SafariRound
  | SpellRound
  | MissingRound
  | DecodeRound
  | HeartRound;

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

export type FeedbackEvent =
  | { kind: "noop"; effect: "tap" }
  | { kind: "safari_good"; effect: "correct"; letter: string; anchor: string }
  | { kind: "safari_wrong"; effect: "wrong"; picked: string; target: string }
  | { kind: "spell_dock"; effect: "dock"; sound: string }
  | { kind: "spell_good"; effect: "correct" | "hatch"; word: string; sounds: string[]; hatchedNew: boolean }
  | { kind: "spell_wrong"; effect: "wrong"; picked: string; expected: string }
  | { kind: "missing_good"; effect: "correct"; word: string; sounds: string[] }
  | { kind: "missing_wrong"; effect: "wrong"; picked: string; expected: string }
  | { kind: "decode_good"; effect: "correct"; word: string; sounds: string[] }
  | { kind: "decode_wrong"; effect: "wrong"; picked: string; first: string }
  | { kind: "heart_good"; effect: "correct"; word: string }
  | { kind: "heart_wrong"; effect: "wrong"; picked: string; target: string };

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
