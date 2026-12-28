import type { WorldId } from "../shared/worlds.ts";

export type { WorldId };

export type ActivityId =
  | "safari"
  | "spell"
  | "missing"
  | "decode"
  | "heart"
  | "story"
  | "counting"
  | "rocket"
  | "dino"
  | "patterns"
  | "subtraction"
  | "story_math";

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

export interface StoryRound {
  kind: "story";
  storyIndex: number;
  title: string;
  lines: string[][];
  targetWords: string[];
  targetPositions: number[];
  spottedPositions: number[];
  step: "spot" | "scene";
  correctScene: number;
  scenes: { picture: string; label: string }[];
  wrongScenes: number[];
  solved: boolean;
}

export interface CountingRound {
  kind: "counting";
  targetCount: number;
  frameSize: 5 | 10 | 20;
  choices: number[];
  wrongPicked: number[];
  tappedStars: number[];
  solved: boolean;
}

export interface RocketRound {
  kind: "rocket";
  whole: number;
  partA: number;
  missingPart: number;
  choices: number[];
  wrongPicked: number[];
  solved: boolean;
}

export interface DinoRound {
  kind: "dino";
  askMore: boolean;
  leftCount: number;
  rightCount: number;
  itemTheme: "dino" | "egg";
  wrongSide: "left" | "right" | null;
  solved: boolean;
}

export interface PatternItem {
  kind: "valley" | "number";
  value: number;
  theme: number;
}

export interface PatternRound {
  kind: "patterns";
  sequence: PatternItem[];
  answer: PatternItem;
  choices: PatternItem[];
  wrongPicked: number[];
  solved: boolean;
}

export interface SubtractionRound {
  kind: "subtraction";
  startCount: number;
  takeAway: number;
  remaining: number;
  choices: number[];
  wrongPicked: number[];
  solved: boolean;
}

export interface StoryMathRound {
  kind: "story_math";
  problemIndex: number;
  isSub: boolean;
  a: number;
  b: number;
  answer: number;
  noun: string;
  nounPlural: string;
  lines: string[][];
  spoken: string;
  question: string;
  choices: number[];
  wrongPicked: number[];
  solved: boolean;
}

export type GameRound =
  | SafariRound
  | SpellRound
  | MissingRound
  | DecodeRound
  | HeartRound
  | StoryRound
  | CountingRound
  | RocketRound
  | DinoRound
  | PatternRound
  | SubtractionRound
  | StoryMathRound;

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
  | { kind: "heart_wrong"; effect: "wrong"; picked: string; target: string }
  | { kind: "story_word_hit"; effect: "star"; word: string }
  | { kind: "story_word_read"; effect: "tap"; word: string }
  | { kind: "story_pick_scene"; effect: "pageTurn" }
  | { kind: "story_good"; effect: "correct"; title: string }
  | { kind: "story_scene_wrong"; effect: "wrong" }
  | { kind: "counting_good"; effect: "correct"; count: number }
  | { kind: "rocket_good"; effect: "rocket"; partA: number; partB: number; whole: number }
  | { kind: "rocket_wrong"; effect: "wrong"; picked: number; whole: number }
  | { kind: "dino_good"; effect: "correct"; left: number; right: number }
  | { kind: "dino_wrong"; effect: "wrong"; askMore: boolean; pickedCount: number }
  | { kind: "pattern_good"; effect: "correct" }
  | { kind: "pattern_wrong"; effect: "wrong" }
  | { kind: "subtraction_good"; effect: "splash"; remaining: number }
  | { kind: "story_math_good"; effect: "correct"; answer: number; noun: string }
  | { kind: "math_wrong"; effect: "wrong"; picked: number };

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
