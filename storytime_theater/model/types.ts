export type ArtStyleId = "gouache" | "mithila_gold" | "home_gouache" | "park_gouache";

export type AtmosphereId =
  | "rain_ripples"
  | "sunbreak_motes"
  | "paper_breeze"
  | "sunset_petals"
  | "gold_fireflies"
  | "stardust_swirl"
  | "flour_motes"
  | "fairy_bokeh";

export type HotspotReaction =
  | "water_ripple"
  | "paper_rustle"
  | "wind_gust"
  | "star_chime"
  | "dough_bounce"
  | "glow_pulse"
  | "steam_curl"
  | "petal_burst"
  | "bird_flutter";

export type FoleyKind =
  | "waterRipple"
  | "windWhoosh"
  | "starBell"
  | "doughBoing"
  | "paperRustle"
  | "kettleSteam"
  | "frogRibbit"
  | "owlHoot"
  | "teacupClink"
  | "chimeWarm"
  | "splash"
  | "tapPop"
  | "bubblePop"
  | "woodTap"
  | "puppetHop"
  | "harp"
  | "marimba"
  | "starCollect"
  | "pageTurn"
  | "applauseClap";

export type WordLang = "en" | "kn" | "both";
export type WordPopMode = "off" | "cvc" | "sight" | "kannada";
export type ActiveWordMode = Exclude<WordPopMode, "off">;
export type TheaterPhase = "playing" | "paused" | "choice" | "finale";

export type CameraPreset =
  | "hold"
  | "zoom-in"
  | "zoom-out"
  | "pan-left"
  | "pan-right"
  | "gentle-drift"
  | "shake";

export type StageMood =
  | "normal"
  | "warm-gold"
  | "divine"
  | "cool-mist"
  | "gloom"
  | "sunset"
  | "twilight"
  | "joy";

export type StageTransition = "crossfade" | "wipe-left" | "wipe-right" | "zoom-fade";

export type ActorMotion =
  | "idle-bob"
  | "breathe"
  | "enter-left"
  | "enter-right"
  | "exit-left"
  | "exit-right"
  | "hop"
  | "bounce"
  | "fly-arc"
  | "wave"
  | "tilt"
  | "shrink-sad"
  | "glow-pulse";

export type ActorGlow = "gold" | "soft" | "arrow" | "warn";

export type StageEffect =
  | "divine-aura"
  | "sunbeams"
  | "sparkles"
  | "clouds"
  | "petals"
  | "stars"
  | "rain"
  | "hearts"
  | "warning-cloud"
  | "arrow-trail"
  | "confetti";

export type WordSlot = "top-left" | "top-center" | "top-right";
export type WordAnchorKind = "speaker" | "target" | "sky" | "sfx";
export type WordPopVariant = "tiles" | "sticker" | "bubble" | "burst";

export interface WordAnchor {
  kind: WordAnchorKind;
  actorId?: string;
  hotspotId?: string;
}

export interface CameraCue {
  preset?: CameraPreset;
  startScale: number;
  endScale: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  focalX: number;
  focalY: number;
  durationMs: number;
}

export interface ActorFrame {
  atMs: number;
  sprite: string;
  motion?: ActorMotion;
  x?: number;
  y?: number;
  scale?: number;
  flip?: boolean;
  glow?: ActorGlow;
}

export interface StageActor {
  id: string;
  sprite: string;
  x: number;
  y: number;
  scale: number;
  flip?: boolean;
  z?: number;
  motion: ActorMotion;
  delayMs?: number;
  glow?: ActorGlow;
  opacity?: number;
  /** Optional in-scene posture/action keyframes sequenced deterministically by narration `playbackMs`. */
  frames?: ActorFrame[];
}

export interface WordPopCue {
  word: string;
  startMs: number;
  endMs: number;
  mode: ActiveWordMode;
  phonemes?: string[];
  /** Spoken Kannada meaning caption (e.g. `means "come"`). */
  meaning?: string;
  /** Optional compact spoken example phrase (e.g. `Ba, Hanuman!`). */
  phrase?: string;
  /** Marks an action/SFX word rendered as a comic burst. */
  isSfx?: boolean;
  audioKey?: string;
  anchor?: WordAnchor;
  slot?: WordSlot;
}

export interface SceneChoice {
  id: string;
  label: string;
  emoji: string;
  tone: "kind" | "risk";
  nextSceneId: string;
}

export interface SceneHotspot {
  id: string;
  label: string;
  x: number;
  y: number;
  r: number;
  reaction: HotspotReaction;
  foley: FoleyKind;
  pitchStep?: number;
  countGroup?: string;
}

export interface StoryScene {
  id: string;
  title: string;
  /** Responsive background base path without `_<W>w.webp` suffix (e.g. `img/bg/ram_forest`). */
  bg: string;
  alt: string;
  audio_key: string;
  duration_ms: number;
  /** Optional manifest clip key for curated spoken-Kannada instructional narration. */
  audio_kn?: string;
  /** Duration in milliseconds of `audio_kn` when present. */
  duration_ms_kn?: number;
  /** Optional spoken-Kannada narration transcript for accessibility/fallback TTS. */
  narration_kn?: string;
  /** Spoken narration text for fallback TTS/accessibility; never rendered as bottom subtitles. */
  narration: string;
  camera: CameraCue;
  mood?: StageMood;
  transition?: StageTransition;
  atmosphere: AtmosphereId;
  effects?: StageEffect[];
  actors?: StageActor[];
  words: WordPopCue[];
  hotspots: SceneHotspot[];
  next_scene_id?: string;
  choice_prompt?: string;
  choices?: SceneChoice[];
  is_consequence?: boolean;
}

/** Interactive layered Storytime Theater v4 definition loaded from `stories/<id>.json`. */
export interface StoryDef {
  schema_version: 4;
  id: string;
  title: string;
  art_style: ArtStyleId;
  art_style_label: string;
  duration_label: string;
  theme_accent: string;
  ribbon_tint: string;
  /** Default cover image path (800w WebP) plus responsive base path without `_<W>w.webp`. */
  cover_image: string;
  cover_base: string;
  music_track: string;
  finale_line: string;
  finale_audio_key: string;
  scenes: StoryScene[];
}

export interface CatalogStory {
  id: string;
  title: string;
  art_style: ArtStyleId;
  art_style_label: string;
  duration_label: string;
  scene_count: number;
  cover_image: string;
  cover_base: string;
  theme_accent: string;
  ribbon_tint: string;
}

export interface StoryCatalog {
  schema_version: 4;
  host_welcome_key: string;
  stories: CatalogStory[];
}

export interface TheaterState {
  story: StoryDef;
  sceneIndex: number;
  history: number[];
  phase: TheaterPhase;
  autoAdvance: boolean;
  discoveredHotspots: Record<string, string[]>;
}

export interface TheaterPrefs {
  sound: boolean;
  music: boolean;
  wordLang: WordLang;
  wordMode: WordPopMode;
  autoAdvance: boolean;
  stars: Record<string, boolean>;
}
