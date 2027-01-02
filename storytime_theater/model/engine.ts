import type { StoryCatalog, StoryDef, StoryScene, TheaterState, WordLang } from "./types";

export const DEFAULT_STORY_ASSET_BASE = "./stories";
export const PLATE_RATIO = 16 / 9;
export const WORD_LANG_ORDER: readonly WordLang[] = ["en", "both", "kn"];
export const WORD_LANG_LABEL: Record<WordLang, string> = {
  en: "EN",
  both: "EN + ಕ",
  kn: "ಕನ್ನಡ",
};
const EXPECTED_SCENE_COUNT = 6;
const MIN_HOTSPOT_SEPARATION = 11;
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
  showCaptions?: boolean;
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
  return {
    left,
    top,
    leftPct: (left / stageW) * 100,
    topPct: (top / stageH) * 100,
    visible,
  };
}

/** Creates a fresh Cinema Storybook playback session starting at Scene 1. */
export function createSession(story: StoryDef, options: SessionOptions = {}): TheaterState {
  if (story.scenes.length === 0) throw new Error(`Story ${story.id} must have at least one scene`);
  return {
    story,
    sceneIndex: 0,
    phase: "playing",
    autoAdvance: options.autoAdvance ?? true,
    showCaptions: options.showCaptions ?? true,
    discoveredHotspots: {},
  };
}

/** Jumps directly to a clamped scene index and resumes playback. */
export function goToScene(state: TheaterState, index: number): TheaterState {
  const maxIndex = Math.max(0, state.story.scenes.length - 1);
  return { ...state, sceneIndex: Math.max(0, Math.min(maxIndex, index)), phase: "playing" };
}

/** Advances to the next scene, or transitions to `finale` after the final scene. */
export function nextScene(state: TheaterState): TheaterState {
  if (state.sceneIndex >= state.story.scenes.length - 1) return { ...state, phase: "finale" };
  return { ...state, sceneIndex: state.sceneIndex + 1, phase: "playing" };
}

/** Moves back one scene, clamping safely at Scene 1. */
export function prevScene(state: TheaterState): TheaterState {
  return { ...state, sceneIndex: Math.max(0, state.sceneIndex - 1), phase: "playing" };
}

/** Switches between playing and paused without leaving the finale card. */
export function setPlaying(state: TheaterState, playing: boolean): TheaterState {
  if (state.phase === "finale") return state;
  return { ...state, phase: playing ? "playing" : "paused" };
}

export function toggleAutoAdvance(state: TheaterState): TheaterState {
  return { ...state, autoAdvance: !state.autoAdvance };
}

export function toggleCaptions(state: TheaterState): TheaterState {
  return { ...state, showCaptions: !state.showCaptions };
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

/** Returns the active phrase index for `playbackMs`, holding smoothly across inter-phrase gaps. */
export function activePhraseIndex(scene: StoryScene, playbackMs: number): number {
  if (scene.phrases.length === 0) return -1;
  if (playbackMs <= scene.phrases[0].startMs) return 0;
  let latest = 0;
  for (let i = 0; i < scene.phrases.length; i++) {
    const phrase = scene.phrases[i];
    if (playbackMs >= phrase.startMs && playbackMs < phrase.endMs) return i;
    if (playbackMs >= phrase.startMs) latest = i;
  }
  return latest;
}

/** Returns the next story ID cyclically from `catalog`, or `null` when unavailable. */
export function nextStoryId(catalog: StoryCatalog | null, currentId: string): string | null {
  if (!catalog || catalog.stories.length <= 1) return null;
  const idx = catalog.stories.findIndex((item) => item.id === currentId);
  if (idx < 0) return catalog.stories[0].id;
  return catalog.stories[(idx + 1) % catalog.stories.length].id;
}

/** Validates v3 schema invariants, monotonic phrase timings, camera bounds, and safe hotspot geometry. */
export function validateStory(story: StoryDef): string[] {
  const errors: string[] = [];
  if (story.schema_version !== 3) errors.push(`${story.id}: expected schema_version 3`);
  if (!story.cover_image.trim()) errors.push(`${story.id}: missing cover_image`);
  if (!story.music_track.trim()) errors.push(`${story.id}: missing music_track`);
  if (!story.finale_line.trim()) errors.push(`${story.id}: missing finale_line`);
  if (!story.finale_audio_key.trim()) errors.push(`${story.id}: missing finale_audio_key`);
  if (story.scenes.length !== EXPECTED_SCENE_COUNT) {
    errors.push(`${story.id}: expected ${EXPECTED_SCENE_COUNT} scenes, got ${story.scenes.length}`);
  }
  const seenSceneIds = new Set<string>();
  for (const scene of story.scenes) {
    const prefix = `${story.id}/${scene.id}`;
    if (seenSceneIds.has(scene.id)) errors.push(`${prefix}: duplicate scene id`);
    seenSceneIds.add(scene.id);
    if (!scene.image.trim() || !scene.audio_key.trim() || !scene.title.trim() || !scene.alt.trim()) {
      errors.push(`${prefix}: missing required image, audio_key, title, or alt`);
    }
    if (!(scene.duration_ms > 0)) errors.push(`${prefix}: duration_ms must be positive`);
    validateCamera(scene, prefix, errors);
    validatePhrases(scene, prefix, errors);
    validateHotspots(scene, prefix, errors);
  }
  return errors;
}

function validateCamera(scene: StoryScene, prefix: string, errors: string[]): void {
  const { startScale, endScale, startX, startY, endX, endY, focalX, focalY, durationMs } =
    scene.camera;
  if (startScale < 0.95 || startScale > 1.25 || endScale < 0.95 || endScale > 1.25) {
    errors.push(`${prefix}: camera scale out of bounds [0.95, 1.25]`);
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
  if (tx > focalX * (scale - 1) + CAMERA_EDGE_EPSILON || -tx > (100 - focalX) * (scale - 1) + CAMERA_EDGE_EPSILON) {
    errors.push(`${prefix}: ${label} camera X (${tx}%) bleeds edge at scale ${scale}, focalX ${focalX}`);
  }
  if (ty > focalY * (scale - 1) + CAMERA_EDGE_EPSILON || -ty > (100 - focalY) * (scale - 1) + CAMERA_EDGE_EPSILON) {
    errors.push(`${prefix}: ${label} camera Y (${ty}%) bleeds edge at scale ${scale}, focalY ${focalY}`);
  }
}

function validatePhrases(scene: StoryScene, prefix: string, errors: string[]): void {
  if (scene.phrases.length === 0) {
    errors.push(`${prefix}: must have at least one phrase`);
    return;
  }
  let prevEnd = 0;
  for (const phrase of scene.phrases) {
    if (!phrase.text.trim()) errors.push(`${prefix}/${phrase.id}: empty phrase text`);
    if (phrase.startMs < 0 || phrase.endMs <= phrase.startMs || phrase.endMs > scene.duration_ms) {
      errors.push(`${prefix}/${phrase.id}: invalid timing [${phrase.startMs}, ${phrase.endMs}] for ${scene.duration_ms}ms`);
    }
    if (phrase.startMs < prevEnd) {
      errors.push(`${prefix}/${phrase.id}: overlaps prior phrase ending at ${prevEnd}ms`);
    }
    prevEnd = phrase.endMs;
  }
}

function validateHotspots(scene: StoryScene, prefix: string, errors: string[]): void {
  if (scene.hotspots.length < 2 || scene.hotspots.length > 4) {
    errors.push(`${prefix}: expected 2..4 hotspots, got ${scene.hotspots.length}`);
  }
  const seenIds = new Set<string>();
  for (const hotspot of scene.hotspots) {
    if (seenIds.has(hotspot.id)) errors.push(`${prefix}/${hotspot.id}: duplicate hotspot id`);
    seenIds.add(hotspot.id);
    if (
      hotspot.x < 8 || hotspot.x > 92 ||
      hotspot.y < 12 || hotspot.y > 74 ||
      hotspot.r < 4 || hotspot.r > 18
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
