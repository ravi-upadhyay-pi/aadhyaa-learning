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

export type WorldId = "reef" | "city" | "village" | "moon" | "dino" | "sanctuary";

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
  placedSlot: number | null;
}

export interface SpellRound {
  kind: "spell";
  word: string;
  sounds: string[];
  filledCount: number;
  tiles: SpellTile[];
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

export interface FeedbackEvent {
  effect: RoundEffect;
  speechKey: string;
  data?: Record<string, string | number | boolean | string[]>;
}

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
