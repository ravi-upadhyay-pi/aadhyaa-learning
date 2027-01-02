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
  WordPopVariant,
} from "./types";

export const DEFAULT_STORY_ASSET_BASE = "./stories";
export const PLATE_RATIO = 16 / 9;
export const RESPONSIVE_WIDTHS = [800, 1600, 2400] as const;
export type ResponsiveWidth = (typeof RESPONSIVE_WIDTHS)[number];
export const MIN_SCENE_COUNT = 50;

export const WORD_LANG_ORDER: readonly WordLang[] = ["en", "both", "kn"];
export const WORD_LANG_LABEL: Record<WordLang, string> = {
  en: "EN",
  both: "EN + KN",
  kn: "Kannada",
};

export const WORD_MODE_ORDER: readonly WordPopMode[] = ["off", "cvc", "sight", "kannada"];
export const WORD_MODE_LABEL: Record<WordPopMode, string> = {
  off: "Off",
  cvc: "CVC",
  sight: "Sight",
  kannada: "Kannada",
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

export interface WordPlacement {
  x: number;
  y: number;
  tier: 1 | 2 | 3;
  tiltDeg: number;
  tailDir?: "left" | "center" | "right";
  pointerTarget?: { x: number; y: number };
}

export interface ResolvedSceneAudio {
  audioKey: string;
  durationMs: number;
  narration: string;
  isKannada: boolean;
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

/** Selects English or curated spoken-Kannada narration metadata for `scene` and `mode`. */
export function resolveSceneAudio(scene: StoryScene, mode: WordPopMode): ResolvedSceneAudio {
  if (mode === "kannada" && scene.audio_kn) {
    return {
      audioKey: scene.audio_kn,
      durationMs: scene.duration_ms_kn ?? scene.duration_ms,
      narration: scene.narration_kn ?? scene.narration,
      isKannada: true,
    };
  }
  return {
    audioKey: scene.audio_key,
    durationMs: scene.duration_ms,
    narration: scene.narration,
    isKannada: false,
  };
}

/** Routes a word cue to its Option E visual variant (tiles, sticker, bubble, or burst). */
export function resolveWordVariant(cue: WordPopCue): WordPopVariant {
  if (cue.isSfx || cue.anchor?.kind === "sfx") return "burst";
  if (cue.mode === "cvc") return "tiles";
  if (cue.mode === "kannada" || cue.anchor?.kind === "speaker") return "bubble";
  return "sticker";
}

interface ActorBox {
  id: string;
  x: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function activeActorBoxes(scene: StoryScene, playbackMs: number): ActorBox[] {
  return (scene.actors ?? []).map((actor) => {
    const frame = resolveActorFrame(actor, playbackMs);
    const x = frame?.x ?? actor.x;
    const y = frame?.y ?? actor.y;
    const scale = frame?.scale ?? actor.scale;
    const h = scale * 48;
    const w = Math.min(26, Math.max(10, h * 0.42));
    return { id: actor.id, x, left: x - w / 2, right: x + w / 2, top: y - h, bottom: y };
  });
}

function findActorBox(boxes: readonly ActorBox[], actorId?: string): ActorBox | undefined {
  if (!actorId) return undefined;
  return boxes.find((b) => b.id === actorId || b.id.startsWith(`${actorId}_`) || b.id.startsWith(actorId));
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function overlapArea(
  ax1: number, ay1: number, ax2: number, ay2: number,
  bx1: number, by1: number, bx2: number, by2: number,
): number {
  const ox = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1));
  const oy = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1));
  return ox * oy;
}

function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const SKY_XS = [22, 36, 50, 64, 78] as const;
const SKY_YS = [22, 31, 40] as const;

/** Computes stage-aware landscape placement (Tier 1 speaker, Tier 2 target, Tier 3 open-sky). */
export function resolveWordPlacement(
  scene: StoryScene,
  cue: WordPopCue,
  playbackMs: number,
  stageW = 1280,
  stageH = 720,
): WordPlacement {
  const seed = hashSeed(`${scene.id}:${cue.word}:${cue.mode}`);
  const tiltDeg = ((seed % 7) - 3) * 0.9;
  const boxes = activeActorBoxes(scene, playbackMs);
  const anchor = cue.anchor;
  if (anchor?.kind === "speaker") {
    const speaker = findActorBox(boxes, anchor.actorId);
    if (speaker) {
      const shift = speaker.x < 42 ? 12 : speaker.x > 58 ? -12 : 0;
      const x = clamp(speaker.x + shift, 18, 82);
      const y = clamp(speaker.top - 15, 22, 41);
      const tailDir = speaker.x < x - 4 ? "left" : speaker.x > x + 4 ? "right" : "center";
      return { x, y, tier: 1, tiltDeg, tailDir };
    }
  }
  if (anchor?.kind === "target") {
    const actorBox = findActorBox(boxes, anchor.actorId);
    const hotspot = anchor.hotspotId ? scene.hotspots.find((h) => h.id === anchor.hotspotId) : undefined;
    let tx: number | null = null;
    let targetTop: number | null = null;
    if (actorBox) {
      tx = actorBox.x;
      targetTop = actorBox.top;
    } else if (hotspot) {
      const proj = projectHotspot(hotspot.x, hotspot.y, stageW, stageH, scene.camera.focalX, scene.camera.focalY);
      tx = proj.leftPct;
      targetTop = proj.topPct;
    }
    if (tx !== null && targetTop !== null) {
      const x = clamp(tx, 18, 82);
      const y = clamp(targetTop - 20, 21, 38);
      const pointerY = clamp(targetTop - 4, y + 11, 78);
      return { x, y, tier: 2, tiltDeg, pointerTarget: { x: clamp(tx, 12, 88), y: pointerY } };
    }
  }
  const hw = Math.min(18, 7 + cue.word.length * 1.15);
  const hh = cue.mode === "kannada" ? 10 : 8;
  let bestX = cue.slot === "top-left" ? 24 : cue.slot === "top-right" ? 76 : 50;
  let bestY = 26;
  let bestScore = Infinity;
  for (let yi = 0; yi < SKY_YS.length; yi++) {
    for (let xi = 0; xi < SKY_XS.length; xi++) {
      const cx = SKY_XS[xi];
      const cy = SKY_YS[yi];
      const x1 = cx - hw;
      const x2 = cx + hw;
      const y1 = cy - hh;
      const y2 = cy + hh;
      let score =
        overlapArea(x1, y1, x2, y2, 0, 0, 100, 14) * 6 +
        overlapArea(x1, y1, x2, y2, 30, 82, 70, 100) * 6 +
        overlapArea(x1, y1, x2, y2, 68, 0, 100, 16) * 4;
      for (const box of boxes) {
        score += overlapArea(x1, y1, x2, y2, box.left - 3, box.top - 5, box.right + 3, box.bottom) * 5;
      }
      score += Math.abs(cx - 50) * 0.05 + Math.abs(cy - 26) * 0.08 + ((seed + xi * 13 + yi * 7) % 5) * 0.01;
      if (score < bestScore) {
        bestScore = score;
        bestX = cx;
        bestY = cy;
      }
    }
  }
  const tailDir = bestX < 40 ? "left" : bestX > 60 ? "right" : "center";
  return { x: bestX, y: bestY, tier: 3, tiltDeg, ...(cue.mode === "kannada" ? { tailDir } : {}) };
}

const WORD_MIN_HOLD_MS: Record<Exclude<WordPopMode, "off">, number> = {
  sight: 2600,
  cvc: 3200,
  kannada: 4000,
};
const WORD_MIN_SWAP_MS: Record<Exclude<WordPopMode, "off">, number> = {
  sight: 1800,
  cvc: 2000,
  kannada: 2800,
};
const WORD_SWAP_GAP_MS = 80;

export interface WordCueWindow {
  readonly cue: WordPopCue;
  readonly startMs: number;
  readonly endMs: number;
}

/** Computes reader-friendly `[startMs, endMs)` display windows while anchoring the first cue to audio sync. */
export function resolveWordWindows(scene: StoryScene, mode: WordPopMode): WordCueWindow[] {
  if (mode === "off") return [];
  const cues = scene.words.filter((cue) => cue.mode === mode);
  if (cues.length === 0) return [];
  const minHold = WORD_MIN_HOLD_MS[mode];
  const minSwap = WORD_MIN_SWAP_MS[mode];
  const starts: number[] = [];
  for (let i = 0; i < cues.length; i++) {
    starts.push(i === 0 ? cues[i].startMs : Math.max(cues[i].startMs, starts[i - 1] + minSwap));
  }
  return cues.map((cue, i) => {
    const startMs = starts[i];
    const naturalEnd = Math.max(cue.endMs, startMs + minHold);
    const endMs =
      i + 1 < cues.length
        ? Math.max(startMs + minSwap - WORD_SWAP_GAP_MS, Math.min(naturalEnd, starts[i + 1] - WORD_SWAP_GAP_MS))
        : naturalEnd;
    return { cue, startMs, endMs };
  });
}

/** Returns remaining display time until the scene's last word cue finishes its minimum hold. */
export function wordHoldRemainingMs(scene: StoryScene, mode: WordPopMode, playbackMs: number): number {
  const windows = resolveWordWindows(scene, mode);
  if (windows.length === 0) return 0;
  return Math.max(0, windows[windows.length - 1].endMs - playbackMs);
}

/** Returns the active word pop-in cue for `mode` at `playbackMs`, extending short audio spans for readability. */
export function activeWordCue(
  scene: StoryScene,
  mode: WordPopMode,
  playbackMs: number,
  holdLast = false,
): WordPopCue | null {
  const windows = resolveWordWindows(scene, mode);
  for (let i = 0; i < windows.length; i++) {
    const win = windows[i];
    const isLast = i === windows.length - 1;
    if (playbackMs >= win.startMs && (playbackMs < win.endMs || (holdLast && isLast))) return win.cue;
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

const KANNADA_SCRIPT_RE = /[\u0C80-\u0CFF]/;

function validateWords(scene: StoryScene, prefix: string, errors: string[]): void {
  const lastEndByMode = new Map<string, number>();
  for (const cue of scene.words) {
    if (!cue.word.trim()) errors.push(`${prefix}: empty word cue`);
    const maxDur = cue.mode === "kannada" ? (scene.duration_ms_kn ?? scene.duration_ms) : scene.duration_ms;
    if (cue.startMs < 0 || cue.endMs <= cue.startMs || cue.endMs > maxDur + 50) {
      errors.push(`${prefix}/${cue.word}: invalid timing [${cue.startMs}, ${cue.endMs}] for ${maxDur}ms`);
    }
    const prevEnd = lastEndByMode.get(cue.mode) ?? 0;
    if (cue.startMs < prevEnd) {
      errors.push(`${prefix}/${cue.word}: overlaps prior ${cue.mode} cue ending at ${prevEnd}ms`);
    }
    lastEndByMode.set(cue.mode, cue.endMs);
    if (cue.mode === "kannada" && !cue.meaning?.trim()) {
      errors.push(`${prefix}/${cue.word}: kannada cue missing spoken meaning`);
    }
    if (
      KANNADA_SCRIPT_RE.test(cue.word) ||
      (cue.meaning && KANNADA_SCRIPT_RE.test(cue.meaning)) ||
      (cue.phrase && KANNADA_SCRIPT_RE.test(cue.phrase))
    ) {
      errors.push(`${prefix}/${cue.word}: written Kannada script is not allowed in v4.1`);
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
