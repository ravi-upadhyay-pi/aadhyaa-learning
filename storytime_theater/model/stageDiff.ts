import type {
  Atmosphere,
  CloudMood,
  EnterStyle,
  ExitStyle,
  MotionKind,
  PropCue,
  PropMotion,
  PuppetCue,
  RestingMotion,
  TimeOfDay,
  TravelGait,
} from "./types";

export type EntityLifecycle = "entering" | "present" | "exiting";

export interface RenderedActor {
  id: string;
  x: number;
  y: number;
  scale: number;
  facing: "left" | "right";
  restFacing: "left" | "right";
  expr: "happy" | "worried";
  motion: RestingMotion;
  travel: TravelGait;
  exit?: ExitStyle;
  lifecycle: EntityLifecycle;
  moving: boolean;
  moveMs: number;
  opacity: number;
  zIndex: number;
}

export interface ActorSettleStep {
  id: string;
  afterMs: number;
  settled: RenderedActor;
}

export interface PruneStep {
  id: string;
  afterMs: number;
}

export interface ActorDiffResult {
  ids: string[];
  immediate: Record<string, RenderedActor>;
  nextFrame: Record<string, RenderedActor>;
  settle: ActorSettleStep[];
  prune: PruneStep[];
}

export interface RenderedProp {
  id: string;
  x: number;
  y: number;
  motion: PropMotion;
  lifecycle: EntityLifecycle;
  moveMs: number;
  opacity: number;
  zIndex: number;
}

export interface PropSettleStep {
  id: string;
  afterMs: number;
  settled: RenderedProp;
}

export interface PropDiffResult {
  ids: string[];
  immediate: Record<string, RenderedProp>;
  nextFrame: Record<string, RenderedProp>;
  settle: PropSettleStep[];
  prune: PruneStep[];
}

export const SLOT_X = [18, 39, 61, 82] as const;

const DEFAULT_TRAVEL: Partial<Record<string, TravelGait>> = {
  kiki: "hop",
  toto: "waddle",
  nani: "swoop",
};

const INDOOR_BACKDROPS = new Set(["bg_cozy_kitchen"]);
const SETTLED_MOVE_MS = 360;

/** Returns true when `backdrop` depicts an indoor scene without exterior sky or clouds. */
export function isIndoorBackdrop(backdrop: string): boolean {
  return INDOOR_BACKDROPS.has(backdrop);
}

/** Maps a 0..3 legacy stage slot to a horizontal stage percentage. */
export function slotToX(slot?: number): number {
  return SLOT_X[Math.max(0, Math.min(3, slot ?? 1))];
}

/** Infers time-of-day lighting when a story beat omits an explicit `time_of_day`. */
export function inferTimeOfDay(
  backdrop: string,
  atmosphere: Atmosphere,
  explicit?: TimeOfDay,
): TimeOfDay {
  if (explicit) return explicit;
  if (backdrop === "bg_starry_camp" || atmosphere === "stars") return "night";
  if (backdrop === "bg_twilight_hill") return atmosphere === "fireflies" ? "twilight" : "sunset";
  if (atmosphere === "fireflies") return "twilight";
  if (atmosphere === "raindrops" || backdrop === "bg_rainy_garden") return "afternoon";
  if (backdrop === "bg_hillside" && atmosphere === "petals") return "sunrise";
  if (atmosphere === "petals") return "afternoon";
  return "morning";
}

/** Infers sky cloud mood when a story beat omits an explicit `clouds` field. */
export function inferClouds(
  backdrop: string,
  atmosphere: Atmosphere,
  timeOfDay: TimeOfDay,
  explicit?: CloudMood,
): CloudMood {
  if (explicit) return explicit;
  if (isIndoorBackdrop(backdrop)) return "none";
  if (atmosphere === "raindrops" || backdrop === "bg_rainy_garden") return "rain";
  if (timeOfDay === "night" || timeOfDay === "twilight") return "none";
  return "fluffy";
}

/** Normalizes legacy entry/exit motion tags into resting pose motions. */
export function normalizeMotion(motion: MotionKind): RestingMotion {
  if (motion === "exit_drop") return "droop_sad";
  if (motion === "enter_pop" || motion === "enter_slide_l" || motion === "enter_slide_r") {
    return "idle_breathe";
  }
  return motion;
}

/** Returns the default locomotion gait for a character species. */
export function defaultTravelFor(actorId: string): TravelGait {
  return DEFAULT_TRAVEL[actorId] ?? "walk";
}

/** Computes a distance-proportional travel duration in milliseconds. */
export function travelDurationMs(fromX: number, fromY: number, toX: number, toY: number): number {
  const raw = Math.round(420 + Math.hypot(toX - fromX, toY - fromY) * 10);
  return Math.max(450, Math.min(1400, raw));
}

/** Computes persistent ID-keyed actor transitions across beats without remounting DOM nodes. */
export function diffActors(
  previous: Record<string, RenderedActor>,
  nextCues: PuppetCue[],
): ActorDiffResult {
  const immediate: Record<string, RenderedActor> = {};
  const nextFrame: Record<string, RenderedActor> = {};
  const settle: ActorSettleStep[] = [];
  const prune: PruneStep[] = [];
  const incomingIds = new Set<string>();
  for (const cue of nextCues) {
    incomingIds.add(cue.id);
    const prev = previous[cue.id];
    const resolved = resolveActorTarget(cue);
    if (!prev) {
      applyActorEnter(cue, resolved, immediate, nextFrame, settle);
      continue;
    }
    applyActorStayOrMove(prev, resolved, immediate, settle);
  }
  for (const [id, prev] of Object.entries(previous)) {
    if (incomingIds.has(id)) continue;
    if (prev.lifecycle === "exiting") {
      immediate[id] = prev;
      continue;
    }
    applyActorExit(prev, immediate, prune);
  }
  return { ids: stableIds(previous, nextCues, immediate), immediate, nextFrame, settle, prune };
}

/** Computes persistent ID-keyed prop transitions across beats without remounting DOM nodes. */
export function diffProps(
  previous: Record<string, RenderedProp>,
  nextCues: PropCue[],
): PropDiffResult {
  const immediate: Record<string, RenderedProp> = {};
  const nextFrame: Record<string, RenderedProp> = {};
  const settle: PropSettleStep[] = [];
  const prune: PruneStep[] = [];
  const incomingIds = new Set<string>();
  for (const cue of nextCues) {
    incomingIds.add(cue.id);
    const prev = previous[cue.id];
    const target = resolvePropTarget(cue);
    if (!prev) {
      applyPropEnter(target, immediate, nextFrame, settle);
      continue;
    }
    const moved = Math.abs(target.x - prev.x) > 1 || Math.abs(target.y - prev.y) > 1;
    immediate[cue.id] = {
      ...target,
      lifecycle: "present",
      moveMs: moved ? travelDurationMs(prev.x, prev.y, target.x, target.y) : 320,
      opacity: 1,
    };
  }
  for (const [id, prev] of Object.entries(previous)) {
    if (incomingIds.has(id)) continue;
    if (prev.lifecycle === "exiting") {
      immediate[id] = prev;
      continue;
    }
    immediate[id] = { ...prev, lifecycle: "exiting", opacity: 0, moveMs: 360 };
    prune.push({ id, afterMs: 360 });
  }
  return { ids: stableIds(previous, nextCues, immediate), immediate, nextFrame, settle, prune };
}

function resolveActorTarget(cue: PuppetCue): RenderedActor {
  const x = cue.x ?? slotToX(cue.slot);
  const y = cue.y ?? (cue.track === "upstage" ? 22 : 0);
  const scale = cue.scale ?? (cue.track === "upstage" ? 0.72 : 1);
  const restFacing = cue.facing ?? "right";
  return {
    id: cue.id,
    x,
    y,
    scale,
    facing: restFacing,
    restFacing,
    expr: cue.expr ?? "happy",
    motion: normalizeMotion(cue.motion),
    travel: cue.travel ?? defaultTravelFor(cue.id),
    exit: cue.exit,
    lifecycle: "present",
    moving: false,
    moveMs: SETTLED_MOVE_MS,
    opacity: 1,
    zIndex: Math.max(1, 60 - Math.round(y)),
  };
}

function applyActorEnter(
  cue: PuppetCue,
  target: RenderedActor,
  immediate: Record<string, RenderedActor>,
  nextFrame: Record<string, RenderedActor>,
  settle: ActorSettleStep[],
): void {
  const enterStyle = inferEnterStyle(cue, target.x, target.travel);
  const spawn = enterSpawn(enterStyle, target);
  const isPositional = enterStyle !== "pop" && enterStyle !== "fade";
  const enterGait = enterTravelGait(enterStyle, target.travel);
  const moveMs = isPositional ? travelDurationMs(spawn.x, spawn.y, target.x, target.y) : 420;
  // Emit frame-0 off-screen/faded coordinates first so CSS transitions animate cleanly onto stage.
  immediate[target.id] = {
    ...target,
    x: spawn.x,
    y: spawn.y,
    scale: spawn.scale,
    facing: spawn.facing,
    travel: enterGait,
    lifecycle: "entering",
    moving: isPositional,
    moveMs: 0,
    opacity: spawn.opacity,
  };
  nextFrame[target.id] = {
    ...target,
    facing: spawn.facing,
    travel: enterGait,
    lifecycle: "entering",
    moving: isPositional,
    moveMs,
    opacity: 1,
  };
  settle.push({ id: target.id, afterMs: moveMs, settled: { ...target, lifecycle: "present" } });
}

function applyActorStayOrMove(
  prev: RenderedActor,
  target: RenderedActor,
  immediate: Record<string, RenderedActor>,
  settle: ActorSettleStep[],
): void {
  const dx = target.x - prev.x;
  const dy = target.y - prev.y;
  const moved = Math.abs(dx) > 1 || Math.abs(dy) > 1;
  if (!moved) {
    immediate[target.id] = { ...target, lifecycle: "present", moving: false, moveMs: SETTLED_MOVE_MS, opacity: 1 };
    return;
  }
  const travelFacing = Math.abs(dx) > 1 ? (dx > 0 ? "right" : "left") : target.restFacing;
  const moveMs = travelDurationMs(prev.x, prev.y, target.x, target.y);
  immediate[target.id] = {
    ...target,
    facing: travelFacing,
    lifecycle: "present",
    moving: true,
    moveMs,
    opacity: 1,
  };
  settle.push({ id: target.id, afterMs: moveMs, settled: { ...target, lifecycle: "present" } });
}

function applyActorExit(
  prev: RenderedActor,
  immediate: Record<string, RenderedActor>,
  prune: PruneStep[],
): void {
  const style = prev.exit ?? inferExitStyle(prev.x, prev.travel);
  const target = exitDestination(style, prev);
  const isPositional = style !== "fade";
  const moveMs = isPositional ? travelDurationMs(prev.x, prev.y, target.x, target.y) : 420;
  immediate[prev.id] = {
    ...prev,
    x: target.x,
    y: target.y,
    facing: target.facing,
    opacity: target.opacity,
    lifecycle: "exiting",
    moving: isPositional,
    moveMs,
  };
  prune.push({ id: prev.id, afterMs: moveMs });
}

function resolvePropTarget(cue: PropCue): RenderedProp {
  const x = cue.x ?? slotToX(cue.slot);
  const y = cue.y ?? 0;
  return {
    id: cue.id,
    x,
    y,
    motion: cue.motion ?? "idle",
    lifecycle: "present",
    moveMs: SETTLED_MOVE_MS,
    opacity: 1,
    zIndex: Math.max(1, 35 - Math.round(y * 0.5)),
  };
}

function applyPropEnter(
  target: RenderedProp,
  immediate: Record<string, RenderedProp>,
  nextFrame: Record<string, RenderedProp>,
  settle: PropSettleStep[],
): void {
  const isRoll = target.motion === "roll_in";
  const spawnX = isRoll ? (target.x < 50 ? -16 : 116) : target.x;
  const moveMs = isRoll ? travelDurationMs(spawnX, target.y, target.x, target.y) : 380;
  immediate[target.id] = {
    ...target,
    x: spawnX,
    lifecycle: "entering",
    moveMs: 0,
    opacity: isRoll ? 1 : 0,
  };
  nextFrame[target.id] = { ...target, lifecycle: "entering", moveMs, opacity: 1 };
  settle.push({ id: target.id, afterMs: moveMs, settled: { ...target, lifecycle: "present" } });
}

function inferEnterStyle(cue: PuppetCue, x: number, travel: TravelGait): EnterStyle {
  if (cue.enter) return cue.enter;
  if (cue.motion === "enter_slide_l") return "walk_left";
  if (cue.motion === "enter_slide_r") return "walk_right";
  if (cue.motion === "enter_pop") return "pop";
  if (travel === "swoop") return x < 50 ? "swoop_left" : "swoop_right";
  if (travel === "hop") return x < 50 ? "hop_left" : "hop_right";
  return x < 50 ? "walk_left" : "walk_right";
}

function enterSpawn(
  style: EnterStyle,
  target: RenderedActor,
): { x: number; y: number; scale: number; facing: "left" | "right"; opacity: number } {
  if (style === "walk_left" || style === "hop_left") {
    return { x: -18, y: target.y, scale: target.scale, facing: "right", opacity: 1 };
  }
  if (style === "walk_right" || style === "hop_right") {
    return { x: 118, y: target.y, scale: target.scale, facing: "left", opacity: 1 };
  }
  if (style === "swoop_left") {
    return { x: -16, y: Math.max(78, target.y + 36), scale: target.scale, facing: "right", opacity: 1 };
  }
  if (style === "swoop_right") {
    return { x: 116, y: Math.max(78, target.y + 36), scale: target.scale, facing: "left", opacity: 1 };
  }
  if (style === "pop") {
    return { x: target.x, y: target.y, scale: target.scale * 0.6, facing: target.restFacing, opacity: 0 };
  }
  return { x: target.x, y: target.y, scale: target.scale, facing: target.restFacing, opacity: 0 };
}

function enterTravelGait(style: EnterStyle, fallback: TravelGait): TravelGait {
  if (style === "hop_left" || style === "hop_right") return "hop";
  if (style === "swoop_left" || style === "swoop_right") return "swoop";
  if (style === "walk_left" || style === "walk_right") return fallback === "waddle" ? "waddle" : "walk";
  return "glide";
}

function inferExitStyle(x: number, travel: TravelGait): ExitStyle {
  if (travel === "swoop") return "swoop_up";
  return x < 50 ? "walk_left" : "walk_right";
}

function exitDestination(
  style: ExitStyle,
  prev: RenderedActor,
): { x: number; y: number; facing: "left" | "right"; opacity: number } {
  if (style === "walk_left") return { x: -20, y: prev.y, facing: "left", opacity: 1 };
  if (style === "walk_right") return { x: 120, y: prev.y, facing: "right", opacity: 1 };
  if (style === "swoop_up") {
    return { x: prev.x < 50 ? -16 : 116, y: 105, facing: prev.x < 50 ? "left" : "right", opacity: 0.25 };
  }
  return { x: prev.x, y: prev.y, facing: prev.facing, opacity: 0 };
}

function stableIds<T>(
  previous: Record<string, T>,
  nextCues: Array<{ id: string }>,
  immediate: Record<string, T>,
): string[] {
  const retained = Object.keys(previous).filter((id) => id in immediate);
  const retainedSet = new Set(retained);
  const added: string[] = [];
  for (const cue of nextCues) {
    if (!retainedSet.has(cue.id) && cue.id in immediate) {
      retainedSet.add(cue.id);
      added.push(cue.id);
    }
  }
  return [...retained, ...added];
}
