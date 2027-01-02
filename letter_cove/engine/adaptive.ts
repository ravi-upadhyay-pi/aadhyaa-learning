import { ACTIVITIES } from "./curriculum.ts";
import type { ActivityId, AgePreset } from "./types.ts";

export type Tier = 1 | 2 | 3 | 4 | 5;
export type TierTransition = "none" | "up" | "down";

export interface AdaptiveRng {
  next(): number;
  pick<T>(items: readonly T[]): T;
}

export interface ItemStat {
  seen: number;
  cleanSolves: number;
  misses: number;
  cleanStreak: number;
  reviewAfterRound: number;
  lastSeenRound: number;
}

export interface ActivityMastery {
  tier: Tier;
  tierOverride: Tier | null;
  roundsPlayed: number;
  cleanSolves: number;
  assistedSolves: number;
  totalMisses: number;
  cleanStreak: number;
  struggleStreak: number;
  recentClean: boolean[];
  recentKeys: string[];
  consecutiveReviews: number;
  items: Record<string, ItemStat>;
}

/** Persistent v2 child progress tracking independent mastery per activity. */
export interface ProgressState {
  schemaVersion: 2;
  agePreset: AgePreset;
  tierOverride: Tier | null;
  activities: Record<ActivityId, ActivityMastery>;
  hatchedCritters: string[];
  completedStories: number[];
  stars: number;
  roundCounter: number;
}

export interface RoundOutcome {
  itemKey: string;
  misses: number;
  usedHelp: boolean;
  locked: boolean;
}

interface LegacyProgressInput {
  schemaVersion?: unknown;
  agePreset?: unknown;
  tierOverride?: unknown;
  activities?: unknown;
  readingStage?: unknown;
  mathSkill?: unknown;
  hatchedCritters?: unknown;
  completedStories?: unknown;
  stars?: unknown;
  roundCounter?: unknown;
}

export const ALL_ACTIVITY_IDS: readonly ActivityId[] = ACTIVITIES.map((item) => item.id);
const READING_ACTIVITY_SET = new Set<ActivityId>(
  ACTIVITIES.filter((item) => item.category === "reading").map((item) => item.id),
);

const RECENT_CLEAN_LIMIT = 6;
const RECENT_KEYS_LIMIT = 4;
const MAX_CONSECUTIVE_REVIEWS = 2;

/** Maps each age preset (3-4 through 6-7) to its starting adaptive tier without capping growth. */
export function presetStartingTier(preset: AgePreset): Tier {
  if (preset === 2) return 2;
  if (preset === 3) return 3;
  return 1;
}

/** Returns the consecutive clean-solve target needed to promote out of `tier`. */
export function promotionStreakTarget(tier: Tier): number {
  return tier <= 2 ? 3 : 4;
}

/** Builds a clean initial mastery record starting at `startTier`. */
export function createInitialActivityMastery(startTier: Tier): ActivityMastery {
  return {
    tier: clampTier(startTier),
    tierOverride: null,
    roundsPlayed: 0,
    cleanSolves: 0,
    assistedSolves: 0,
    totalMisses: 0,
    cleanStreak: 0,
    struggleStreak: 0,
    recentClean: [],
    recentKeys: [],
    consecutiveReviews: 0,
    items: {},
  };
}

/** Creates a default v2 progress state seeded from `agePreset`. */
export function createProgress(agePreset: AgePreset = 1): ProgressState {
  const startTier = presetStartingTier(agePreset);
  return {
    schemaVersion: 2,
    agePreset,
    tierOverride: null,
    activities: buildActivities(startTier),
    hatchedCritters: [],
    completedStories: [],
    stars: 0,
    roundCounter: 0,
  };
}

/** Resolves the active tier for `activity`, honoring per-activity then global parent locks. */
export function activeTier(progress: ProgressState, activity: ActivityId): Tier {
  const mastery = progress.activities[activity];
  return clampTier(mastery.tierOverride ?? progress.tierOverride ?? mastery.tier);
}

/** Updates activity mastery, tier transitions, and per-item spaced-repetition scheduling. */
export function recordRoundOutcome(
  mastery: ActivityMastery,
  outcome: RoundOutcome,
): { mastery: ActivityMastery; transition: TierTransition } {
  const roundsPlayed = mastery.roundsPlayed + 1;
  const misses = Math.max(0, Math.floor(outcome.misses));
  const prevStat = mastery.items[outcome.itemKey] ?? createItemStat();
  const wasReview = isOverdueReview(prevStat, mastery.roundsPlayed);
  const isClean = misses === 0 && !outcome.usedHelp;
  const recentKeys = [...mastery.recentKeys, outcome.itemKey].slice(-RECENT_KEYS_LIMIT);
  const recentClean = [...mastery.recentClean, isClean].slice(-RECENT_CLEAN_LIMIT);
  const items = {
    ...mastery.items,
    [outcome.itemKey]: updateItemStat(prevStat, roundsPlayed, misses, outcome.usedHelp),
  };
  let tier = mastery.tier;
  let cleanStreak = isClean ? mastery.cleanStreak + 1 : 0;
  let struggleStreak = misses >= 2 ? mastery.struggleStreak + 1 : 0;
  let nextRecentClean = recentClean;
  let transition: TierTransition = "none";
  if (isClean && shouldPromote(tier, cleanStreak, recentClean, outcome.locked)) {
    tier = clampTier(tier + 1);
    cleanStreak = 0;
    struggleStreak = 0;
    nextRecentClean = [];
    transition = "up";
  } else if (!isClean && shouldDemote(tier, struggleStreak, recentClean, outcome.locked)) {
    tier = clampTier(tier - 1);
    cleanStreak = 0;
    struggleStreak = 0;
    nextRecentClean = [];
    transition = "down";
  }
  return {
    transition,
    mastery: {
      ...mastery,
      tier,
      roundsPlayed,
      cleanSolves: mastery.cleanSolves + (isClean ? 1 : 0),
      assistedSolves: mastery.assistedSolves + (isClean ? 0 : 1),
      totalMisses: mastery.totalMisses + misses,
      cleanStreak,
      struggleStreak,
      recentClean: nextRecentClean,
      recentKeys,
      consecutiveReviews: wasReview ? mastery.consecutiveReviews + 1 : 0,
      items,
    },
  };
}

/** Selects the next item using anti-repeat, throttled overdue review, and weighted mastery draw. */
export function selectAdaptiveItem<T>(
  pool: readonly T[],
  keyOf: (item: T) => string,
  mastery: ActivityMastery,
  rng: AdaptiveRng,
): T {
  if (pool.length === 1) return pool[0];
  const lastKey = mastery.recentKeys[mastery.recentKeys.length - 1] ?? "";
  const withoutLast = pool.filter((item) => keyOf(item) !== lastKey);
  const candidates = withoutLast.length > 0 ? withoutLast : pool;
  const overdue = candidates
    .filter((item) => isOverdueReview(mastery.items[keyOf(item)], mastery.roundsPlayed))
    .sort((a, b) => mastery.items[keyOf(a)].reviewAfterRound - mastery.items[keyOf(b)].reviewAfterRound);
  const nonOverdue = candidates.filter((item) => !isOverdueReview(mastery.items[keyOf(item)], mastery.roundsPlayed));
  if (overdue.length > 0 && (mastery.consecutiveReviews < MAX_CONSECUTIVE_REVIEWS || nonOverdue.length === 0)) {
    return overdue[0];
  }
  const eligible = overdue.length > 0 ? nonOverdue : candidates;
  const recentSet = new Set(mastery.recentKeys);
  const fresh = eligible.filter((item) => !recentSet.has(keyOf(item)));
  const drawPool = fresh.length > 0 ? fresh : eligible;
  const weights = drawPool.map((item) => itemWeight(mastery.items[keyOf(item)]));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = rng.next() * total;
  for (let i = 0; i < drawPool.length; i++) {
    cursor -= weights[i];
    if (cursor < 0) return drawPool[i];
  }
  return rng.pick(drawPool);
}

/** Returns up to `maxCount` struggling or scheduled-review item keys for Parent Settings. */
export function weakItemsForActivity(mastery: ActivityMastery, maxCount = 3): string[] {
  return Object.entries(mastery.items)
    .filter(([, stat]) => stat.reviewAfterRound > 0 || (stat.misses > 0 && stat.cleanStreak < 2))
    .sort(([keyA, statA], [keyB, statB]) => {
      const dueA = isOverdueReview(statA, mastery.roundsPlayed) ? 1 : 0;
      const dueB = isOverdueReview(statB, mastery.roundsPlayed) ? 1 : 0;
      if (dueA !== dueB) return dueB - dueA;
      if (statA.misses !== statB.misses) return statB.misses - statA.misses;
      if (statA.cleanStreak !== statB.cleanStreak) return statA.cleanStreak - statB.cleanStreak;
      return keyA.localeCompare(keyB);
    })
    .slice(0, maxCount)
    .map(([key]) => key);
}

/** Returns rounded independent accuracy percentage, or `null` before any completed round. */
export function activityAccuracy(mastery: ActivityMastery): number | null {
  if (mastery.roundsPlayed <= 0) return null;
  return Math.round((mastery.cleanSolves / mastery.roundsPlayed) * 100);
}

/** Upgrades v1 payloads and sanitizes untrusted v2 storage payloads without losing earned progress. */
export function normalizeProgress(raw: unknown): ProgressState {
  if (!raw || typeof raw !== "object") return createProgress();
  const data = raw as LegacyProgressInput;
  const agePreset = normalizeAgePreset(data.agePreset);
  const startTier = presetStartingTier(agePreset);
  const tierOverride = normalizeOptionalTier(data.tierOverride);
  const activities =
    data.schemaVersion === 2 && data.activities && typeof data.activities === "object"
      ? normalizeActivities(data.activities as Record<string, unknown>, startTier)
      : deriveLegacyActivities(data, startTier);
  return {
    schemaVersion: 2,
    agePreset,
    tierOverride,
    activities,
    hatchedCritters: Array.isArray(data.hatchedCritters)
      ? data.hatchedCritters.filter((item): item is string => typeof item === "string")
      : [],
    completedStories: Array.isArray(data.completedStories)
      ? data.completedStories.filter((item): item is number => typeof item === "number" && Number.isFinite(item))
      : [],
    stars: normalizeNonNegativeInt(data.stars),
    roundCounter: normalizeNonNegativeInt(data.roundCounter),
  };
}

/** Clamps any numeric value onto a valid integer tier in `1..5`. */
export function clampTier(value: number): Tier {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(5, Math.round(value))) as Tier;
}

function buildActivities(startTier: Tier): Record<ActivityId, ActivityMastery> {
  const map = {} as Record<ActivityId, ActivityMastery>;
  for (const id of ALL_ACTIVITY_IDS) map[id] = createInitialActivityMastery(startTier);
  return map;
}

function createItemStat(): ItemStat {
  return { seen: 0, cleanSolves: 0, misses: 0, cleanStreak: 0, reviewAfterRound: 0, lastSeenRound: 0 };
}

function updateItemStat(prev: ItemStat, roundsPlayed: number, misses: number, usedHelp: boolean): ItemStat {
  if (misses > 0) {
    return {
      seen: prev.seen + 1,
      cleanSolves: prev.cleanSolves,
      misses: prev.misses + misses,
      cleanStreak: 0,
      reviewAfterRound: roundsPlayed + (misses >= 2 ? 2 : 3),
      lastSeenRound: roundsPlayed,
    };
  }
  if (usedHelp) {
    return {
      seen: prev.seen + 1,
      cleanSolves: prev.cleanSolves,
      misses: prev.misses,
      cleanStreak: 0,
      reviewAfterRound: roundsPlayed + 3,
      lastSeenRound: roundsPlayed,
    };
  }
  const cleanStreak = prev.cleanStreak + 1;
  const reviewAfterRound = prev.reviewAfterRound > 0 ? (cleanStreak >= 2 ? 0 : roundsPlayed + 5) : 0;
  return {
    seen: prev.seen + 1,
    cleanSolves: prev.cleanSolves + 1,
    misses: prev.misses,
    cleanStreak,
    reviewAfterRound,
    lastSeenRound: roundsPlayed,
  };
}

/** Returns true when rolling recent accuracy meets the promotion gate (or before any rounds finish). */
export function hasPromotionAccuracy(recentClean: readonly boolean[]): boolean {
  if (recentClean.length === 0) return true;
  return recentClean.filter(Boolean).length / recentClean.length >= 0.75;
}

function shouldPromote(tier: Tier, cleanStreak: number, recentClean: readonly boolean[], locked: boolean): boolean {
  if (locked || tier >= 5) return false;
  if (cleanStreak < promotionStreakTarget(tier)) return false;
  return recentClean.length > 0 && hasPromotionAccuracy(recentClean);
}

function shouldDemote(tier: Tier, struggleStreak: number, recentClean: readonly boolean[], locked: boolean): boolean {
  if (locked || tier <= 1) return false;
  if (struggleStreak >= 2) return true;
  return recentClean.length >= RECENT_CLEAN_LIMIT && recentClean.filter(Boolean).length <= 2;
}

function isOverdueReview(stat: ItemStat | undefined, roundsPlayed: number): stat is ItemStat {
  return Boolean(stat && stat.reviewAfterRound > 0 && roundsPlayed >= stat.reviewAfterRound);
}

function itemWeight(stat: ItemStat | undefined): number {
  if (!stat || stat.seen === 0) return 4.0;
  if (stat.cleanSolves < 2) return 2.5;
  return 1.0;
}

function normalizeAgePreset(raw: unknown): AgePreset {
  if (raw === 0 || raw === 1 || raw === 2 || raw === 3) return raw;
  return 1;
}

function normalizeOptionalTier(raw: unknown): Tier | null {
  return typeof raw === "number" && Number.isFinite(raw) ? clampTier(raw) : null;
}

function normalizeNonNegativeInt(raw: unknown): number {
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
}

function normalizeActivities(raw: Record<string, unknown>, startTier: Tier): Record<ActivityId, ActivityMastery> {
  const map = {} as Record<ActivityId, ActivityMastery>;
  for (const id of ALL_ACTIVITY_IDS) map[id] = normalizeMastery(raw[id], startTier);
  return map;
}

function normalizeMastery(raw: unknown, startTier: Tier): ActivityMastery {
  if (!raw || typeof raw !== "object") return createInitialActivityMastery(startTier);
  const data = raw as Partial<ActivityMastery>;
  const rawItems = data.items && typeof data.items === "object" ? data.items : {};
  const items: Record<string, ItemStat> = {};
  for (const [key, value] of Object.entries(rawItems)) {
    if (!value || typeof value !== "object") continue;
    const stat = value as Partial<ItemStat>;
    items[key] = {
      seen: normalizeNonNegativeInt(stat.seen),
      cleanSolves: normalizeNonNegativeInt(stat.cleanSolves),
      misses: normalizeNonNegativeInt(stat.misses),
      cleanStreak: normalizeNonNegativeInt(stat.cleanStreak),
      reviewAfterRound: normalizeNonNegativeInt(stat.reviewAfterRound),
      lastSeenRound: normalizeNonNegativeInt(stat.lastSeenRound),
    };
  }
  return {
    tier: typeof data.tier === "number" ? clampTier(data.tier) : startTier,
    tierOverride: normalizeOptionalTier(data.tierOverride),
    roundsPlayed: normalizeNonNegativeInt(data.roundsPlayed),
    cleanSolves: normalizeNonNegativeInt(data.cleanSolves),
    assistedSolves: normalizeNonNegativeInt(data.assistedSolves),
    totalMisses: normalizeNonNegativeInt(data.totalMisses),
    cleanStreak: normalizeNonNegativeInt(data.cleanStreak),
    struggleStreak: normalizeNonNegativeInt(data.struggleStreak),
    recentClean: Array.isArray(data.recentClean)
      ? data.recentClean.filter((value): value is boolean => typeof value === "boolean").slice(-RECENT_CLEAN_LIMIT)
      : [],
    recentKeys: Array.isArray(data.recentKeys)
      ? data.recentKeys.filter((value): value is string => typeof value === "string").slice(-RECENT_KEYS_LIMIT)
      : [],
    consecutiveReviews: normalizeNonNegativeInt(data.consecutiveReviews),
    items,
  };
}

function deriveLegacyActivities(data: LegacyProgressInput, startTier: Tier): Record<ActivityId, ActivityMastery> {
  const readingTier =
    typeof data.readingStage === "number" && Number.isFinite(data.readingStage)
      ? clampTier(Math.max(startTier, Math.round((Math.max(0, data.readingStage - 1) * 4) / 6) + 1))
      : startTier;
  const mathTier =
    typeof data.mathSkill === "number" && Number.isFinite(data.mathSkill)
      ? clampTier(Math.max(startTier, Math.round((data.mathSkill * 4) / 9) + 1))
      : startTier;
  const map = {} as Record<ActivityId, ActivityMastery>;
  for (const id of ALL_ACTIVITY_IDS) {
    map[id] = createInitialActivityMastery(READING_ACTIVITY_SET.has(id) ? readingTier : mathTier);
  }
  return map;
}
