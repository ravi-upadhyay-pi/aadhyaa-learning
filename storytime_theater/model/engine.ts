import type {
  ActorFrame,
  StageActor,
  StoryCatalog,
  StoryDef,
  StoryScene,
  TheaterState,
  WordLang,
  WordPopCue,
  WordPopMode,
} from "./types";

export const DEFAULT_STORY_ASSET_BASE = "./stories";
export const PLATE_RATIO = 16 / 9;
export const RESPONSIVE_WIDTHS = [800, 1600, 2400] as const;
export type ResponsiveWidth = (typeof RESPONSIVE_WIDTHS)[number];
export const MIN_SCENE_COUNT = 50;

export const WORD_LANG_ORDER: readonly WordLang[] = ["en", "both", "kn"];
export const WORD_LANG_LABEL: Record<WordLang, string> = {
  en: "EN",
  both: "EN + ಕ",
  kn: "ಕನ್ನಡ",
};

export const WORD_MODE_ORDER: readonly WordPopMode[] = ["off", "cvc", "sight", "kannada"];
export const WORD_MODE_LABEL: Record<WordPopMode, string> = {
  off: "Off",
  cvc: "CVC",
  sight: "Sight",
  kannada: "ಕನ್ನಡ",
};

const MIN_HOTSPOT_SEPARATION = 10;
const HOTSPOT_EDGE_MARGIN_PX = 24;
const CAMERA_EDGE_EPSILON = 0.01;

export interface ProjectedHotspot {
  left: number;
  top: number;
  leftPct: number;
  topPct: number;
  visible: boolean;
}

export interface SessionOptions {
  autoAdvance?: boolean;
}

/** Resolves a story-relative asset path against `base`. */
export function storyAsset(rel: string, base = DEFAULT_STORY_ASSET_BASE): string {
  const cleanBase = base.replace(/\/+$/, "") || ".";
  return `${cleanBase}/${rel.replace(/^\/+/, "")}`;
}

/** Resolves the clean-matted Barnaby host portrait used on Home and Shelf. */
export function hostAvatarPath(base = DEFAULT_STORY_ASSET_BASE): string {
  return storyAsset("img/host/barnaby.webp", base);
}

/** Formats a responsive WebP path for `basePath` (without `_<W>w.webp`) and tier `width`. */
export function responsiveImageRel(basePath: string, width: ResponsiveWidth): string {
  return `${basePath}_${width}w.webp`;
}

/** Builds a `<img srcset>` string across all responsive WebP resolution tiers. */
export function responsiveSrcSet(basePath: string, base = DEFAULT_STORY_ASSET_BASE): string {
  return RESPONSIVE_WIDTHS.map((w) => `${storyAsset(responsiveImageRel(basePath, w), base)} ${w}w`).join(", ");
}

/** Picks the smallest responsive width tier >= `viewportCssWidth * dpr` (clamped to `2400`). */
export function pickResponsiveWidth(viewportCssWidth: number, dpr = 1): ResponsiveWidth {
  const needed = Math.max(1, viewportCssWidth) * Math.max(1, dpr);
  for (const width of RESPONSIVE_WIDTHS) {
    if (width >= needed) return width;
  }
  return RESPONSIVE_WIDTHS[RESPONSIVE_WIDTHS.length - 1];
}

/** Resolves the best single URL for `basePath` given CSS width and device pixel ratio. */
export function pickResponsiveUrl(
  basePath: string,
  viewportCssWidth: number,
  dpr = 1,
  base = DEFAULT_STORY_ASSET_BASE,
): string {
  return storyAsset(responsiveImageRel(basePath, pickResponsiveWidth(viewportCssWidth, dpr)), base);
}

/** Projects an image-space hotspot (%) through `object-fit: cover` into stage coordinates. */
export function projectHotspot(
  x: number,
  y: number,
  stageW: number,
  stageH: number,
  focalX: number,
  focalY: number,
): ProjectedHotspot {
  if (stageW <= 0 || stageH <= 0) {
    return { left: 0, top: 0, leftPct: x, topPct: y, visible: true };
  }
  const fillWidth = stageW / stageH >= PLATE_RATIO;
  const renderedW = fillWidth ? stageW : stageH * PLATE_RATIO;
  const renderedH = fillWidth ? stageW / PLATE_RATIO : stageH;
  const left = (stageW - renderedW) * (focalX / 100) + (x / 100) * renderedW;
  const top = (stageH - renderedH) * (focalY / 100) + (y / 100) * renderedH;
  const visible =
    left >= HOTSPOT_EDGE_MARGIN_PX &&
    left <= stageW - HOTSPOT_EDGE_MARGIN_PX &&
    top >= HOTSPOT_EDGE_MARGIN_PX &&
    top <= stageH - HOTSPOT_EDGE_MARGIN_PX;
  return { left, top, leftPct: (left / stageW) * 100, topPct: (top / stageH) * 100, visible };
}

/** Finds the 0-based index of a scene by ID, or -1 if absent. */
export function findSceneIndex(story: StoryDef, sceneId: string): number {
  return story.scenes.findIndex((scene) => scene.id === sceneId);
}

/** Returns indices of scenes directly reachable next from `sceneIndex` (for preloading). */
export function reachableNextIndices(story: StoryDef, sceneIndex: number): number[] {
  const scene = story.scenes[sceneIndex];
  if (!scene) return [];
  const targets = new Set<number>();
  if (scene.choices && scene.choices.length > 0) {
    for (const choice of scene.choices) {
      const idx = findSceneIndex(story, choice.nextSceneId);
      if (idx >= 0) targets.add(idx);
    }
  } else if (scene.next_scene_id) {
    const idx = findSceneIndex(story, scene.next_scene_id);
    if (idx >= 0) targets.add(idx);
  } else if (sceneIndex + 1 < story.scenes.length) {
    targets.add(sceneIndex + 1);
  }
  return [...targets];
}

/** Creates a fresh Storytime Theater v4 playback session starting at Scene 1. */
export function createSession(story: StoryDef, options: SessionOptions = {}): TheaterState {
  if (story.scenes.length === 0) throw new Error(`Story ${story.id} must have at least one scene`);
  return {
    story,
    sceneIndex: 0,
    history: [],
    phase: "playing",
    autoAdvance: options.autoAdvance ?? true,
    discoveredHotspots: {},
  };
}

/** Jumps directly to a clamped scene index and records the previous index in history. */
export function goToScene(state: TheaterState, index: number): TheaterState {
  const maxIndex = Math.max(0, state.story.scenes.length - 1);
  const clamped = Math.max(0, Math.min(maxIndex, index));
  const history = clamped === state.sceneIndex ? state.history : [...state.history, state.sceneIndex];
  return { ...state, sceneIndex: clamped, history, phase: "playing" };
}

/** Transitions into a named scene ID (used by interactive choices and consequence re-merges). */
export function goToSceneId(state: TheaterState, sceneId: string): TheaterState {
  const idx = findSceneIndex(state.story, sceneId);
  if (idx < 0) return nextScene(state);
  return goToScene(state, idx);
}

/** Advances along `next_scene_id`, enters `choice` prompt if present, or reaches `finale`. */
export function nextScene(state: TheaterState): TheaterState {
  const current = state.story.scenes[state.sceneIndex];
  if (current?.next_scene_id) return goToSceneId(state, current.next_scene_id);
  if (state.sceneIndex >= state.story.scenes.length - 1) return { ...state, phase: "finale" };
  return goToScene(state, state.sceneIndex + 1);
}

/** Moves back along navigation history, or one linear step if history is empty. */
export function prevScene(state: TheaterState): TheaterState {
  if (state.history.length > 0) {
    const history = state.history.slice(0, -1);
    const prevIdx = state.history[state.history.length - 1];
    return { ...state, sceneIndex: prevIdx, history, phase: "playing" };
  }
  return { ...state, sceneIndex: Math.max(0, state.sceneIndex - 1), phase: "playing" };
}

/** Enters interactive choice phase for a scene that defines choices. */
export function enterChoicePhase(state: TheaterState): TheaterState {
  const current = state.story.scenes[state.sceneIndex];
  if (!current?.choices || current.choices.length === 0) return state;
  return { ...state, phase: "choice" };
}

/** Switches between playing and paused without leaving choice or finale screens. */
export function setPlaying(state: TheaterState, playing: boolean): TheaterState {
  if (state.phase === "finale") return state;
  return { ...state, phase: playing ? "playing" : "paused" };
}

export function toggleAutoAdvance(state: TheaterState): TheaterState {
  return { ...state, autoAdvance: !state.autoAdvance };
}

/** Records a discovered hotspot once per scene. */
export function recordHotspotDiscovery(
  state: TheaterState,
  sceneId: string,
  hotspotId: string,
): TheaterState {
  const existing = state.discoveredHotspots[sceneId] ?? [];
  if (existing.includes(hotspotId)) return state;
  return {
    ...state,
    discoveredHotspots: { ...state.discoveredHotspots, [sceneId]: [...existing, hotspotId] },
  };
}

/** Returns true when every hotspot sharing `group` on `scene` has been discovered. */
export function isCountGroupComplete(
  state: TheaterState,
  scene: StoryScene,
  group: string,
): boolean {
  const targets = scene.hotspots.filter((item) => item.countGroup === group);
  if (targets.length === 0) return false;
  const found = new Set(state.discoveredHotspots[scene.id] ?? []);
  return targets.every((item) => found.has(item.id));
}

export function totalHotspotCount(story: StoryDef): number {
  return story.scenes.reduce((sum, scene) => sum + scene.hotspots.length, 0);
}

export function discoveredHotspotCount(state: TheaterState): number {
  return Object.values(state.discoveredHotspots).reduce((sum, ids) => sum + ids.length, 0);
}

/** Resolves the active posture keyframe for `actor` at `playbackMs`, or `null` to use its base pose. */
export function resolveActorFrame(actor: StageActor, playbackMs: number): ActorFrame | null {
  if (!actor.frames || actor.frames.length === 0) return null;
  let active: ActorFrame | null = null;
  for (const frame of actor.frames) {
    if (playbackMs >= frame.atMs) active = frame;
  }
  return active;
}

/** Returns the active synced word pop-in cue for `mode` at `playbackMs`, or `null` outside bounds. */
export function activeWordCue(
  scene: StoryScene,
  mode: WordPopMode,
  playbackMs: number,
): WordPopCue | null {
  if (mode === "off") return null;
  for (const cue of scene.words) {
    if (cue.mode === mode && playbackMs >= cue.startMs && playbackMs < cue.endMs) return cue;
  }
  return null;
}

/** Returns the next story ID cyclically from `catalog`, or `null` when unavailable. */
export function nextStoryId(catalog: StoryCatalog | null, currentId: string): string | null {
  if (!catalog || catalog.stories.length <= 1) return null;
  const idx = catalog.stories.findIndex((item) => item.id === currentId);
  if (idx < 0) return catalog.stories[0].id;
  return catalog.stories[(idx + 1) % catalog.stories.length].id;
}

/** Maps a legacy `WordLang` hint to an initial `WordPopMode`. */
export function wordModeFromLang(lang: WordLang): WordPopMode {
  return lang === "kn" || lang === "both" ? "kannada" : "sight";
}

/** Validates v4 schema invariants, scene count >= 50, word cue bounds, choices, camera, and hotspots. */
export function validateStory(story: StoryDef): string[] {
  const errors: string[] = [];
  if (story.schema_version !== 4) errors.push(`${story.id}: expected schema_version 4`);
  if (!story.cover_image.trim() || !story.cover_base.trim()) {
    errors.push(`${story.id}: missing cover_image or cover_base`);
  }
  if (!story.music_track.trim()) errors.push(`${story.id}: missing music_track`);
  if (!story.finale_line.trim() || !story.finale_audio_key.trim()) {
    errors.push(`${story.id}: missing finale_line or finale_audio_key`);
  }
  if (story.scenes.length < MIN_SCENE_COUNT) {
    errors.push(`${story.id}: expected >= ${MIN_SCENE_COUNT} scenes, got ${story.scenes.length}`);
  }
  const seenIds = new Set<string>();
  for (const scene of story.scenes) {
    if (seenIds.has(scene.id)) errors.push(`${story.id}/${scene.id}: duplicate scene id`);
    seenIds.add(scene.id);
  }
  for (const scene of story.scenes) {
    const prefix = `${story.id}/${scene.id}`;
    if (!scene.bg.trim() || !scene.audio_key.trim() || !scene.title.trim() || !scene.alt.trim()) {
      errors.push(`${prefix}: missing required bg, audio_key, title, or alt`);
    }
    if (!scene.narration.trim()) errors.push(`${prefix}: empty narration`);
    if (!(scene.duration_ms > 0)) errors.push(`${prefix}: duration_ms must be positive`);
    validateCamera(scene, prefix, errors);
    validateWords(scene, prefix, errors);
    validateChoices(scene, seenIds, prefix, errors);
    validateHotspots(scene, prefix, errors);
  }
  return errors;
}

function validateCamera(scene: StoryScene, prefix: string, errors: string[]): void {
  const { startScale, endScale, startX, startY, endX, endY, focalX, focalY, durationMs } =
    scene.camera;
  if (startScale < 0.95 || startScale > 1.3 || endScale < 0.95 || endScale > 1.3) {
    errors.push(`${prefix}: camera scale out of bounds [0.95, 1.30]`);
  }
  if (focalX < 0 || focalX > 100 || focalY < 0 || focalY > 100) {
    errors.push(`${prefix}: camera focal point out of bounds [0, 100]`);
  }
  if (!(durationMs > 0)) errors.push(`${prefix}: camera durationMs must be positive`);
  validateCameraEdgeBleed(startScale, startX, startY, focalX, focalY, "start", prefix, errors);
  validateCameraEdgeBleed(endScale, endX, endY, focalX, focalY, "end", prefix, errors);
}

function validateCameraEdgeBleed(
  scale: number,
  tx: number,
  ty: number,
  focalX: number,
  focalY: number,
  label: string,
  prefix: string,
  errors: string[],
): void {
  if (
    tx > focalX * (scale - 1) + CAMERA_EDGE_EPSILON ||
    -tx > (100 - focalX) * (scale - 1) + CAMERA_EDGE_EPSILON
  ) {
    errors.push(`${prefix}: ${label} camera X (${tx}%) bleeds edge at scale ${scale}, focalX ${focalX}`);
  }
  if (
    ty > focalY * (scale - 1) + CAMERA_EDGE_EPSILON ||
    -ty > (100 - focalY) * (scale - 1) + CAMERA_EDGE_EPSILON
  ) {
    errors.push(`${prefix}: ${label} camera Y (${ty}%) bleeds edge at scale ${scale}, focalY ${focalY}`);
  }
}

function validateWords(scene: StoryScene, prefix: string, errors: string[]): void {
  const lastEndByMode = new Map<string, number>();
  for (const cue of scene.words) {
    if (!cue.word.trim()) errors.push(`${prefix}: empty word cue`);
    if (cue.startMs < 0 || cue.endMs <= cue.startMs || cue.endMs > scene.duration_ms + 50) {
      errors.push(`${prefix}/${cue.word}: invalid timing [${cue.startMs}, ${cue.endMs}] for ${scene.duration_ms}ms`);
    }
    const prevEnd = lastEndByMode.get(cue.mode) ?? 0;
    if (cue.startMs < prevEnd) {
      errors.push(`${prefix}/${cue.word}: overlaps prior ${cue.mode} cue ending at ${prevEnd}ms`);
    }
    lastEndByMode.set(cue.mode, cue.endMs);
    if (cue.mode === "kannada" && (!cue.kannada?.trim() || !cue.translit?.trim())) {
      errors.push(`${prefix}/${cue.word}: kannada cue missing kannada script or translit`);
    }
  }
}

function validateChoices(
  scene: StoryScene,
  seenIds: Set<string>,
  prefix: string,
  errors: string[],
): void {
  if (scene.next_scene_id && !seenIds.has(scene.next_scene_id)) {
    errors.push(`${prefix}: next_scene_id references unknown scene ${scene.next_scene_id}`);
  }
  if (!scene.choices || scene.choices.length === 0) return;
  if (!scene.choice_prompt?.trim()) errors.push(`${prefix}: choices require choice_prompt`);
  for (const choice of scene.choices) {
    if (!choice.label.trim()) errors.push(`${prefix}/${choice.id}: empty choice label`);
    if (!seenIds.has(choice.nextSceneId)) {
      errors.push(`${prefix}/${choice.id}: choice references unknown scene ${choice.nextSceneId}`);
    }
  }
}

function validateHotspots(scene: StoryScene, prefix: string, errors: string[]): void {
  const seenIds = new Set<string>();
  for (const hotspot of scene.hotspots) {
    if (seenIds.has(hotspot.id)) errors.push(`${prefix}/${hotspot.id}: duplicate hotspot id`);
    seenIds.add(hotspot.id);
    if (
      hotspot.x < 8 ||
      hotspot.x > 92 ||
      hotspot.y < 14 ||
      hotspot.y > 78 ||
      hotspot.r < 4 ||
      hotspot.r > 18
    ) {
      errors.push(`${prefix}/${hotspot.id}: hotspot out of safe bounds (${hotspot.x}, ${hotspot.y}, r=${hotspot.r})`);
    }
  }
  for (let i = 0; i < scene.hotspots.length; i++) {
    for (let j = i + 1; j < scene.hotspots.length; j++) {
      const a = scene.hotspots[i];
      const b = scene.hotspots[j];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < MIN_HOTSPOT_SEPARATION) {
        errors.push(`${prefix}: hotspots ${a.id} and ${b.id} too close (${dist.toFixed(1)}%)`);
      }
    }
  }
}
