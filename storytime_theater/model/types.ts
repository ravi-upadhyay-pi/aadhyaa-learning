export type ArtStyleId = "gouache" | "cut_paper" | "woodblock_gold" | "wool_felt";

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
  | "applauseClap"
  | "curtainSwoosh";

export type WordLang = "en" | "kn" | "both";
export type TheaterPhase = "playing" | "paused" | "finale";

export interface CameraCue {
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

export interface StoryPhrase {
  id: string;
  speaker: string;
  text: string;
  startMs: number;
  endMs: number;
  isRefrain?: boolean;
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

export interface WordSparkle {
  en: string;
  kn: string;
  audio_en?: string;
  audio_kn?: string;
}

export interface StoryScene {
  id: string;
  title: string;
  image: string;
  alt: string;
  audio_key: string;
  duration_ms: number;
  camera: CameraCue;
  atmosphere: AtmosphereId;
  ribbon_tint: string;
  phrases: StoryPhrase[];
  hotspots: SceneHotspot[];
  word_sparkle?: WordSparkle;
}

/** Cinema Storybook v3 picture-book definition loaded from `stories/<id>.json`. */
export interface StoryDef {
  schema_version: 3;
  id: string;
  title: string;
  subtitle: string;
  art_style: ArtStyleId;
  art_style_label: string;
  age_range: string;
  duration_label: string;
  theme_accent: string;
  ribbon_tint: string;
  cover_image: string;
  music_track: string;
  finale_line: string;
  finale_audio_key: string;
  scenes: StoryScene[];
}

export interface CatalogStory {
  id: string;
  title: string;
  subtitle: string;
  art_style: ArtStyleId;
  art_style_label: string;
  duration_label: string;
  scene_count: number;
  cover_image: string;
  theme_accent: string;
  ribbon_tint: string;
  spoken_title: string;
  title_audio_key: string;
}

export interface StoryCatalog {
  schema_version: 3;
  host: string;
  host_welcome_key: string;
  stories: CatalogStory[];
}

export interface TheaterState {
  story: StoryDef;
  sceneIndex: number;
  phase: TheaterPhase;
  autoAdvance: boolean;
  showCaptions: boolean;
  discoveredHotspots: Record<string, string[]>;
}

export interface TheaterPrefs {
  sound: boolean;
  music: boolean;
  wordLang: WordLang;
  showCaptions: boolean;
  autoAdvance: boolean;
  stars: Record<string, boolean>;
}
