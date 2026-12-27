export type MotionKind =
  | "idle_breathe"
  | "enter_pop"
  | "enter_slide_l"
  | "enter_slide_r"
  | "exit_drop"
  | "talk_bob"
  | "hop_happy"
  | "tilt_surprised"
  | "wobble_uhoh"
  | "droop_sad"
  | "firm_stand";

export type FoleyKind =
  | "curtainSwoosh"
  | "stickSlide"
  | "cardboardFlip"
  | "crankRewind"
  | "puppetHop"
  | "softBonk"
  | "splash"
  | "splat"
  | "chimeWarm"
  | "starCollect"
  | "applauseClap";

export type Atmosphere = "sunbeams" | "petals" | "raindrops" | "fireflies" | "stars";
export type WordLang = "en" | "kn" | "both";
export type WordPopStyle = "burst" | "splash" | "sparkle";
export type PauseKind = "judge" | "empathy" | "predict" | "decide";
export type ChoiceOutcome = "wise" | "guide" | "hint_retry" | "tricky_rewind";

export interface CatalogStory {
  id: string;
  title: string;
  theme_color: string;
  backdrop: string;
  hero_puppet: string;
  co_puppet: string;
  prop_icon: string;
  spoken_title: string;
}

export interface StoryCatalog {
  schema_version: number;
  host: string;
  puppet_reactions: Record<string, string>;
  prop_reactions?: Record<string, string>;
  stories: CatalogStory[];
}

export interface PuppetCue {
  id: string;
  slot: number;
  track?: "upstage" | "downstage";
  expr?: "happy" | "worried";
  motion: MotionKind;
  facing?: "left" | "right";
}

export interface PropCue {
  id: string;
  slot: number;
}

export interface WordPopDef {
  text: string;
  kn?: string;
  style: WordPopStyle;
  slot: number;
  audio_en?: string;
  audio_kn?: string;
}

export interface BeatNode {
  kind: "beat";
  transition?: "curtain_open";
  backdrop?: string;
  atmosphere?: Atmosphere;
  speaker: string;
  sfx?: FoleyKind;
  audio_key?: string;
  text: string;
  word_pop?: WordPopDef;
  stage: {
    props?: PropCue[];
    puppets: PuppetCue[];
  };
  next?: string;
  rewind_to?: string;
  rewind_prompt?: string;
}

export interface ChoiceArt {
  badge?: string;
  puppet?: string;
  prop?: string;
}

export interface ChoiceDef {
  id: string;
  outcome: ChoiceOutcome;
  spoken: string;
  art: ChoiceArt;
  reply?: string;
  reply_audio_key?: string;
  next?: string;
  uhoh_node?: string;
}

export interface PauseNode {
  kind: "pause";
  pause_kind: PauseKind;
  prompt: string;
  audio_key?: string;
  choices: ChoiceDef[];
}

export interface CurtainCallNode {
  kind: "curtain_call";
  sfx?: FoleyKind;
  audio_key?: string;
  takeaway_rhyme: string;
}

export type StoryNode = BeatNode | PauseNode | CurtainCallNode;

export interface StoryDef {
  schema_version: number;
  id: string;
  title: string;
  preload: {
    backdrops: string[];
    puppets: string[];
    props: string[];
  };
  entry: string;
  nodes: Record<string, StoryNode>;
}

export interface StageSnapshot {
  backdrop: string;
  atmosphere: Atmosphere;
  puppets: PuppetCue[];
  props: PropCue[];
}

export type TheaterPhase =
  | "beat"
  | "pause"
  | "reply"
  | "uhoh"
  | "rewind"
  | "curtain_call";

export interface TheaterSession {
  story: StoryDef;
  phase: TheaterPhase;
  nodeId: string;
  backdrop: string;
  atmosphere: Atmosphere;
  puppets: PuppetCue[];
  props: PropCue[];
  activeSpeaker: string;
  wordPop: WordPopDef | null;
  curtainOpen: boolean;
  triedByPause: Record<string, string[]>;
  prePauseSnapshot: StageSnapshot | null;
  pendingNextNodeId: string | null;
  pendingRewindPauseId: string | null;
  pendingRewindPrompt: string;
  replyText: string;
  replyAudioKey: string | undefined;
  replyWasWise: boolean;
  beatSeq: number;
}

export interface TheaterPrefs {
  sound: boolean;
  wordLang: WordLang;
  stars: Record<string, boolean>;
}
