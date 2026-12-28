export type RestingMotion =
  | "idle_breathe"
  | "talk_bob"
  | "hop_happy"
  | "tilt_surprised"
  | "wobble_uhoh"
  | "droop_sad"
  | "firm_stand"
  | "wave"
  | "peek"
  | "spin_joy";

export type LegacyMotion = "enter_pop" | "enter_slide_l" | "enter_slide_r" | "exit_drop";
export type MotionKind = RestingMotion | LegacyMotion;

export type TravelGait = "walk" | "hop" | "waddle" | "swoop" | "glide";
export type EnterStyle =
  | "walk_left"
  | "walk_right"
  | "hop_left"
  | "hop_right"
  | "swoop_left"
  | "swoop_right"
  | "pop"
  | "fade";
export type ExitStyle = "walk_left" | "walk_right" | "swoop_up" | "fade";
export type PropMotion = "idle" | "glow" | "roll_in" | "float" | "tumble" | "wiggle";
export type TimeOfDay = "sunrise" | "morning" | "afternoon" | "sunset" | "twilight" | "night";
export type CloudMood = "none" | "fluffy" | "rain";

export type FoleyKind =
  | "curtainSwoosh"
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
  slot?: number;
  x?: number;
  y?: number;
  scale?: number;
  track?: "upstage" | "downstage";
  expr?: "happy" | "worried";
  motion: MotionKind;
  facing?: "left" | "right";
  enter?: EnterStyle;
  exit?: ExitStyle;
  travel?: TravelGait;
}

export interface PropCue {
  id: string;
  slot?: number;
  x?: number;
  y?: number;
  motion?: PropMotion;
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
  branch?: "uhoh";
  backdrop?: string;
  time_of_day?: TimeOfDay;
  clouds?: CloudMood;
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

export interface StoryAssets {
  backdrops: string[];
  puppets: string[];
  props: string[];
}

/** Compiled Living Storyboard v2 graph loaded from a storybook JSON pack. */
export interface StoryDef {
  schema_version: number;
  id: string;
  title: string;
  preload?: StoryAssets;
  entry: string;
  nodes: Record<string, StoryNode>;
}

/** Stage visuals snapshot saved on entering a Pause so Rewind can restore prior scene continuity. */
export interface StageSnapshot {
  backdrop: string;
  atmosphere: Atmosphere;
  timeOfDay: TimeOfDay;
  clouds: CloudMood;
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

interface SessionBase {
  story: StoryDef;
  nodeId: string;
  backdrop: string;
  atmosphere: Atmosphere;
  timeOfDay: TimeOfDay;
  clouds: CloudMood;
  puppets: PuppetCue[];
  props: PropCue[];
  activeSpeaker: string;
  wordPop: WordPopDef | null;
  triedByPause: Record<string, string[]>;
  prePauseSnapshot: StageSnapshot | null;
}

export interface BeatSession extends SessionBase {
  phase: "beat";
  node: BeatNode;
  pendingNextNodeId: string | null;
}

export interface UhOhSession extends SessionBase {
  phase: "uhoh";
  node: BeatNode;
  pendingNextNodeId: string | null;
  pendingRewindPauseId: string | null;
  pendingRewindPrompt: string;
}

export interface PauseSession extends SessionBase {
  phase: "pause";
  node: PauseNode;
}

export interface ReplySession extends SessionBase {
  phase: "reply";
  node: PauseNode;
  replyText: string;
  replyAudioKey?: string;
  replyWasWise: boolean;
  pendingNextNodeId: string | null;
}

export interface RewindSession extends SessionBase {
  phase: "rewind";
  pendingRewindPauseId: string;
  pendingRewindPrompt: string;
}

export interface CurtainCallSession extends SessionBase {
  phase: "curtain_call";
  node: CurtainCallNode;
}

/** Discriminated playback state covering beats, pauses, replies, uh-oh branches, rewind, and curtain calls. */
export type TheaterSession =
  | BeatSession
  | UhOhSession
  | PauseSession
  | ReplySession
  | RewindSession
  | CurtainCallSession;

export interface TheaterPrefs {
  sound: boolean;
  wordLang: WordLang;
  stars: Record<string, boolean>;
}
