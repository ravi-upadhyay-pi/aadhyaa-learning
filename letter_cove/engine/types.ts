import type { WorldId } from "../shared/worlds.ts";
import type { ActivityMastery, ItemStat, ProgressState, Tier, TierTransition } from "./adaptive.ts";

export type { ActivityMastery, ItemStat, ProgressState, Tier, TierTransition, WorldId };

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

export interface SafariRound {
  kind: "safari";
  tier: Tier;
  targetLetter: string;
  targetChoice: string;
  anchorWord: string;
  anchorCued: boolean;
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
  tier: Tier;
  word: string;
  sounds: string[];
  cueFirstSound: boolean;
  filledCount: number;
  tiles: SpellTile[];
  placedSlots: Record<string, number>;
  solved: boolean;
  hatchedNew: boolean;
}

export interface MissingRound {
  kind: "missing";
  tier: Tier;
  word: string;
  sounds: string[];
  blankSlot: number;
  targetSound: string;
  cueTargetSound: boolean;
  choices: string[];
  wrongPicked: string[];
  solved: boolean;
}

export interface DecodeRound {
  kind: "decode";
  tier: Tier;
  word: string;
  sounds: string[];
  compactPrint: boolean;
  choices: string[];
  wrongPicked: string[];
  solved: boolean;
}

export type HeartBannerMode = "show" | "peek" | "cloze";

export interface HeartRound {
  kind: "heart";
  tier: Tier;
  word: string;
  sounds: string[];
  heartMask: number;
  sentence: string;
  bannerMode: HeartBannerMode;
  choices: string[];
  wrongPicked: string[];
  solved: boolean;
}

export interface StoryRound {
  kind: "story";
  tier: Tier;
  storyIndex: number;
  title: string;
  lines: string[][];
  targetWords: string[];
  targetPositions: number[];
  spottedPositions: number[];
  nonTargetTaps: number;
  step: "spot" | "scene";
  correctScene: number;
  scenes: { picture: string; label: string }[];
  wrongScenes: number[];
  solved: boolean;
}

export interface CountingRound {
  kind: "counting";
  tier: Tier;
  targetCount: number;
  frameSize: 5 | 10 | 20;
  starPositions: number[];
  choices: number[];
  wrongPicked: number[];
  tappedStars: number[];
  solved: boolean;
}

export interface RocketRound {
  kind: "rocket";
  tier: Tier;
  whole: number;
  partA: number;
  missingPart: number;
  fadeDots: boolean;
  choices: number[];
  wrongPicked: number[];
  solved: boolean;
}

export interface DinoRound {
  kind: "dino";
  tier: Tier;
  askMore: boolean;
  leftCount: number;
  rightCount: number;
  levelStart: boolean;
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
  tier: Tier;
  sequence: PatternItem[];
  answer: PatternItem;
  choices: PatternItem[];
  wrongPicked: number[];
  ruleLabel: string;
  solved: boolean;
}

export interface SubtractionRound {
  kind: "subtraction";
  tier: Tier;
  startCount: number;
  takeAway: number;
  remaining: number;
  showEquation: boolean;
  choices: number[];
  wrongPicked: number[];
  solved: boolean;
}

export interface StoryMathRound {
  kind: "story_math";
  tier: Tier;
  problemIndex: number;
  isSub: boolean;
  missingAddend: boolean;
  showEquation: boolean;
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
  | { kind: "story_pick_scene"; effect: "pageTurn"; title: string; lines: readonly (readonly string[])[] }
  | { kind: "story_good"; effect: "correct"; title: string }
  | { kind: "story_scene_wrong"; effect: "wrong"; title: string; lines: readonly (readonly string[])[] }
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

/** Active activity play session holding RNG state, consecutive misses, help flag, and de-duplication key. */
export interface GameSession {
  activity: ActivityId;
  round: GameRound;
  misses: number;
  usedHelp: boolean;
  seed: number;
  lastKey: string;
}

export interface AnswerResult {
  session: GameSession;
  progress: ProgressState;
  feedback: FeedbackEvent;
  completedRound: boolean;
  tierTransition: TierTransition;
}
