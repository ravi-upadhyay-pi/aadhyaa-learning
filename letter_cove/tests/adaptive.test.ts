import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ALL_ACTIVITY_IDS,
  activeTier,
  activityAccuracy,
  createInitialActivityMastery,
  createProgress,
  normalizeProgress,
  recordRoundOutcome,
  selectAdaptiveItem,
  weakItemsForActivity,
  type Tier,
} from "../engine/adaptive.ts";
import {
  CONFUSABLE_LETTERS,
  selectLetterDistractors,
  selectNumberChoices,
  selectWordDistractors,
} from "../engine/distractors.ts";
import { createRng } from "../engine/generators.ts";

test("recordRoundOutcome_threeCleanAtTierOne_promotesToTierTwoAndResetsWindow", () => {
  // Arrange: start at Tier 1 with zero history
  let mastery = createInitialActivityMastery(1);

  // Act: complete three consecutive clean independent rounds
  const first = recordRoundOutcome(mastery, { itemKey: "a", misses: 0, usedHelp: false, locked: false });
  const second = recordRoundOutcome(first.mastery, { itemKey: "b", misses: 0, usedHelp: false, locked: false });
  const third = recordRoundOutcome(second.mastery, { itemKey: "c", misses: 0, usedHelp: false, locked: false });
  mastery = third.mastery;

  // Assert: promoted strictly on the third clean solve with reset streak/window
  assert.equal(first.transition, "none");
  assert.equal(second.transition, "none");
  assert.equal(third.transition, "up");
  assert.equal(mastery.tier, 2);
  assert.equal(mastery.cleanStreak, 0);
  assert.equal(mastery.recentClean.length, 0);
  assert.equal(activityAccuracy(mastery), 100);
});

test("recordRoundOutcome_singleMissOrHelp_holdsTierSteady", () => {
  // Arrange: Tier 2 mastery with two clean solves already banked
  let mastery = createInitialActivityMastery(2);
  mastery = recordRoundOutcome(mastery, { itemKey: "a", misses: 0, usedHelp: false, locked: false }).mastery;
  mastery = recordRoundOutcome(mastery, { itemKey: "b", misses: 0, usedHelp: false, locked: false }).mastery;

  // Act: solve once with one miss and once with help
  const afterMiss = recordRoundOutcome(mastery, { itemKey: "c", misses: 1, usedHelp: false, locked: false });
  const afterHelp = recordRoundOutcome(afterMiss.mastery, { itemKey: "d", misses: 0, usedHelp: true, locked: false });

  // Assert: tier held steady, streak reset, and missed/assisted items scheduled for review
  assert.equal(afterMiss.transition, "none");
  assert.equal(afterHelp.transition, "none");
  assert.equal(afterHelp.mastery.tier, 2);
  assert.equal(afterHelp.mastery.cleanStreak, 0);
  assert.equal(afterHelp.mastery.struggleStreak, 0);
  assert.equal(afterHelp.mastery.items.c.reviewAfterRound, 6);
  assert.equal(afterHelp.mastery.items.d.reviewAfterRound, 7);
});

test("recordRoundOutcome_twoStruggleRounds_stepsDownSilentlyAndHonorsLock", () => {
  // Arrange: unlocked Tier 3 mastery and locked Tier 3 mastery
  let unlocked = createInitialActivityMastery(3);
  let locked = createInitialActivityMastery(3);

  // Act: record two rounds with 2+ misses each
  unlocked = recordRoundOutcome(unlocked, { itemKey: "x", misses: 2, usedHelp: false, locked: false }).mastery;
  const demoted = recordRoundOutcome(unlocked, { itemKey: "y", misses: 2, usedHelp: false, locked: false });
  locked = recordRoundOutcome(locked, { itemKey: "x", misses: 2, usedHelp: false, locked: true }).mastery;
  const keptLocked = recordRoundOutcome(locked, { itemKey: "y", misses: 2, usedHelp: false, locked: true });

  // Assert: unlocked steps down silently while locked holds steady
  assert.equal(demoted.transition, "down");
  assert.equal(demoted.mastery.tier, 2);
  assert.equal(keptLocked.transition, "none");
  assert.equal(keptLocked.mastery.tier, 3);
});

test("recordRoundOutcome_lowRecentAccuracy_stepsDownWithoutBackToBackStruggles", () => {
  // Arrange: Tier 3 mastery with 4 non-clean rounds and 2 clean rounds spread out
  let mastery = createInitialActivityMastery(3);
  const pattern = [
    { misses: 1, usedHelp: false },
    { misses: 0, usedHelp: false },
    { misses: 1, usedHelp: false },
    { misses: 0, usedHelp: false },
    { misses: 1, usedHelp: false },
  ];
  for (const [idx, step] of pattern.entries()) {
    mastery = recordRoundOutcome(mastery, { itemKey: `k${idx}`, ...step, locked: false }).mastery;
  }

  // Act: sixth round hits 2 misses leaving 2/6 clean accuracy
  const result = recordRoundOutcome(mastery, { itemKey: "k5", misses: 2, usedHelp: false, locked: false });

  // Assert: steps down based on low rolling accuracy
  assert.equal(result.transition, "down");
  assert.equal(result.mastery.tier, 2);
});

test("recordRoundOutcome_sixLowAccuracySingleMissRounds_stepsDownSilently", () => {
  // Arrange: Tier 3 mastery with 3 single-miss rounds and 2 clean rounds
  let mastery = createInitialActivityMastery(3);
  const pattern = [
    { misses: 1, usedHelp: false },
    { misses: 0, usedHelp: false },
    { misses: 1, usedHelp: false },
    { misses: 0, usedHelp: false },
    { misses: 1, usedHelp: false },
  ];
  for (const [idx, step] of pattern.entries()) {
    mastery = recordRoundOutcome(mastery, { itemKey: `k${idx}`, ...step, locked: false }).mastery;
  }

  // Act: sixth round finishes with one miss (2/6 clean accuracy, zero 2-miss streak)
  const result = recordRoundOutcome(mastery, { itemKey: "k5", misses: 1, usedHelp: false, locked: false });

  // Assert: gentle demotion triggers on rolling low accuracy without needing 2 misses
  assert.equal(result.transition, "down");
  assert.equal(result.mastery.tier, 2);
});

test("recordRoundOutcome_cleanReviews_expandIntervalThenGraduate", () => {
  // Arrange: miss item "cat" so it schedules a review after round 3
  let mastery = createInitialActivityMastery(1);
  mastery = recordRoundOutcome(mastery, { itemKey: "cat", misses: 1, usedHelp: false, locked: false }).mastery;
  const initialDue = mastery.items.cat.reviewAfterRound;

  // Act: solve "cat" cleanly twice as reviews
  mastery = { ...mastery, roundsPlayed: initialDue };
  const firstReview = recordRoundOutcome(mastery, { itemKey: "cat", misses: 0, usedHelp: false, locked: false }).mastery;
  const expandedDue = firstReview.items.cat.reviewAfterRound;
  const secondReview = recordRoundOutcome(
    { ...firstReview, roundsPlayed: expandedDue },
    { itemKey: "cat", misses: 0, usedHelp: false, locked: false },
  ).mastery;

  // Assert: first clean review expands by +5 rounds, second graduates and leaves weakItemsForActivity
  assert.equal(initialDue, 4);
  assert.equal(expandedDue, firstReview.roundsPlayed + 5);
  assert.equal(secondReview.items.cat.reviewAfterRound, 0);
  assert.deepEqual(weakItemsForActivity(secondReview), []);
});

test("recordRoundOutcome_overdueCheckBeforeIncrement_doesNotCountFutureDueAsReview", () => {
  // Arrange: item "cat" is due on round 4 while roundsPlayed is currently 3
  const mastery = {
    ...createInitialActivityMastery(1),
    roundsPlayed: 3,
    consecutiveReviews: 1,
    items: {
      cat: { seen: 1, cleanSolves: 0, misses: 1, cleanStreak: 0, reviewAfterRound: 4, lastSeenRound: 1 },
    },
  };

  // Act: record outcome before roundsPlayed reaches 4, then once roundsPlayed is 4
  const early = recordRoundOutcome(mastery, { itemKey: "cat", misses: 0, usedHelp: false, locked: false }).mastery;
  const onTime = recordRoundOutcome({ ...mastery, roundsPlayed: 4 }, { itemKey: "cat", misses: 0, usedHelp: false, locked: false }).mastery;

  // Assert: early play resets consecutiveReviews whereas due play increments it
  assert.equal(early.consecutiveReviews, 0);
  assert.equal(onTime.consecutiveReviews, 2);
});

test("selectAdaptiveItem_overdueReviewAndThrottle_limitsConsecutiveReviews", () => {
  // Arrange: overdue item "a" with consecutiveReviews at throttle cap and non-review items
  const dueMastery = {
    ...createInitialActivityMastery(1),
    roundsPlayed: 5,
    recentKeys: ["b"],
    consecutiveReviews: 0,
    items: {
      a: { seen: 1, cleanSolves: 0, misses: 1, cleanStreak: 0, reviewAfterRound: 3, lastSeenRound: 1 },
    },
  };
  const throttledMastery = { ...dueMastery, consecutiveReviews: 2 };

  // Act: select overdue item before cap and sample throttled picks across many seeds
  const pickedDue = selectAdaptiveItem(["a", "b", "c"], (x) => x, dueMastery, createRng(7));
  const throttledPicks = Array.from({ length: 20 }, (_, i) =>
    selectAdaptiveItem(["a", "b", "c"], (x) => x, throttledMastery, createRng(i + 1)),
  );

  // Assert: overdue review runs first until throttle cap, then never leaks past throttle
  assert.equal(pickedDue, "a");
  assert.ok(throttledPicks.every((pick) => pick !== "a"));
  assert.deepEqual(weakItemsForActivity(dueMastery), ["a"]);
});

test("activeTier_overridePrecedence_activityBeatsGlobalBeatsAuto", () => {
  // Arrange: progress with auto tier 1, global override 3, and per-activity override 5 on dino
  let progress = createProgress(0);
  progress = {
    ...progress,
    tierOverride: 3,
    activities: {
      ...progress.activities,
      dino: { ...progress.activities.dino, tierOverride: 5 },
    },
  };

  // Act & Assert: precedence resolves activity > global > auto
  assert.equal(activeTier(progress, "dino"), 5);
  assert.equal(activeTier(progress, "counting"), 3);
  assert.equal(activeTier({ ...progress, tierOverride: null }, "counting"), 1);
});

test("normalizeProgress_legacyV1Payload_preservesRewardsAndCreatesAllTwelveActivities", () => {
  // Arrange: legacy v1 payload lacking schemaVersion and activities map
  const raw = {
    stars: 11,
    agePreset: 2,
    readingStage: 5,
    mathSkill: 4,
    hatchedCritters: ["cat", "frog"],
    completedStories: [0, 2],
  };

  // Act: upgrade payload through normalizeProgress
  const upgraded = normalizeProgress(raw);

  // Assert: rewards preserved and all 12 activity records initialized cleanly
  assert.equal(upgraded.schemaVersion, 2);
  assert.equal(upgraded.stars, 11);
  assert.deepEqual(upgraded.hatchedCritters, ["cat", "frog"]);
  assert.deepEqual(upgraded.completedStories, [0, 2]);
  assert.equal(Object.keys(upgraded.activities).length, ALL_ACTIVITY_IDS.length);
  assert.ok(upgraded.activities.safari.tier >= 2 && upgraded.activities.safari.tier <= 5);
  assert.ok(upgraded.activities.dino.tier >= 2 && upgraded.activities.dino.tier <= 5);
});

test("normalizeProgress_legacyReadingStageOne_mapsToTierOne", () => {
  // Arrange: legacy v1 default readingStage values 0 and 1 at agePreset 0 (startTier 1)
  const stageZero = { agePreset: 0, readingStage: 0 };
  const stageOne = { agePreset: 0, readingStage: 1 };
  const stageFour = { agePreset: 0, readingStage: 4 };
  const stageSeven = { agePreset: 0, readingStage: 7 };

  // Act: normalize each legacy payload
  const tiers = [stageZero, stageOne, stageFour, stageSeven].map(
    (payload) => normalizeProgress(payload).activities.safari.tier,
  );

  // Assert: stages 0..1 stay at Tier 1, stage 4 maps to 3, stage 7 maps to 5
  assert.deepEqual(tiers, [1, 1, 3, 5]);
});

test("selectLetterDistractors_acrossTiers_excludesConfusablesEarlyAndInjectsLate", () => {
  // Arrange: pool containing b and confusables d, p plus non-confusable letters
  const pool = ["b", "d", "p", "s", "m", "t", "g"];
  const rng = createRng(11);
  const confusableSet = new Set(CONFUSABLE_LETTERS.b);

  // Act: sample distractors at Tier 1 and Tier 5
  const early = selectLetterDistractors("b", pool, 3, 1, rng);
  const late = selectLetterDistractors("b", pool, 4, 5, rng);

  // Assert: Tier 1 avoids b's confusables while Tier 5 injects up to two confusables
  assert.equal(early.length, 3);
  assert.ok(early.every((letter) => !confusableSet.has(letter)));
  assert.equal(late.length, 4);
  assert.ok(late.some((letter) => confusableSet.has(letter)));
});

test("selectNumberChoices_acrossTiers_spacesEarlyAndTightensWithReversalsLate", () => {
  // Arrange: wide numeric range including reversal target 12 -> 20
  const rng = createRng(23);

  // Act: generate Tier 1 choices for 5 and Tier 5 choices for 12
  const early = selectNumberChoices(5, 1, 10, 3, 1 as Tier, rng);
  const late = selectNumberChoices(12, 10, 20, 5, 5 as Tier, rng);

  // Assert: Tier 1 keeps distractors spaced by >= 2 and Tier 5 stays tight with reversal 20
  assert.ok(early.includes(5));
  assert.ok(early.filter((n) => n !== 5).every((n) => Math.abs(n - 5) >= 2));
  assert.ok(late.includes(12));
  assert.ok(late.includes(20));
  assert.ok(late.filter((n) => n !== 12 && n !== 20).every((n) => Math.abs(n - 12) <= 2));
});

test("selectWordDistractors_minimalPairs_avoidsNearPairsEarlyAndPrefersLate", () => {
  // Arrange: word pool with minimal pairs (cat/hat/bat) and distant words (sun/pig/mop)
  const pool = ["cat", "hat", "bat", "sun", "pig", "mop"];
  const rng = createRng(37);

  // Act: sample distractors at Tier 1 and Tier 5
  const early = selectWordDistractors("cat", pool, 2, 1, rng);
  const late = selectWordDistractors("cat", pool, 2, 5, rng);

  // Assert: Tier 1 avoids -at minimal pairs while Tier 5 picks them
  assert.ok(early.every((word) => word !== "hat" && word !== "bat"));
  assert.ok(late.every((word) => word === "hat" || word === "bat"));
});

test("selectWordDistractors_tierOneFallback_preservesLowestSimilarityFirst", () => {
  // Arrange: pool with zero score-0 words (only "cap" shares onset+vowel=3, "hat" shares vowel+rime=6)
  const pool = ["cat", "hat", "cap"];

  // Act: request 1 distractor at Tier 1 across multiple seeds
  const picks = Array.from({ length: 12 }, (_, idx) => selectWordDistractors("cat", pool, 1, 1, createRng(idx + 1))[0]);

  // Assert: sorted fallback always picks lowest-similarity "cap" before minimal pair "hat"
  assert.ok(picks.every((word) => word === "cap"));
});
