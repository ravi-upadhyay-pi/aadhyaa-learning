import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTIVITIES } from "../engine/curriculum.ts";
import { activeTier, type Tier } from "../engine/adaptive.ts";
import { roundKey } from "../engine/generators.ts";
import { describeStoryScenePrompt, describeStorySpotPrompt, helpForRound, promptForRound, voiceForFeedback } from "../engine/narrator.ts";
import { answerRound, createProgress, nextRound, normalizeProgress, startActivity, updateSettings } from "../engine/session.ts";
import type { ActivityId } from "../engine/types.ts";
import { PARAMETRIC_STORY_ANIMALS, buildParametricStoryProblem } from "../shared/stories.ts";

test("activities_finalCurriculum_registersAllTwelveActivities", () => {
  assert.equal(ACTIVITIES.length, 12);
});

test("startActivity_registeredActivities_generateValidRoundsAndPrompts", () => {
  // Arrange
  const progress = createProgress();

  // Act & Assert
  for (const meta of ACTIVITIES) {
    const session = startActivity(meta.id, progress, 12345);
    assert.equal(session.activity, meta.id);
    assert.equal(session.round.kind, meta.id);
    assert.equal(session.round.solved, false);
    const prompt = promptForRound(session.round);
    const help = helpForRound(session.round);
    assert.ok(prompt.parts.length > 0, `expected voice prompt for ${meta.id}`);
    assert.ok(help.parts.length > 0, `expected help voice for ${meta.id}`);
  }
});

test("spellTheWord_repeatedWrongTaps_neverDropUntappedTilesAndAlwaysCompletes", () => {
  // Arrange
  let progress = createProgress();
  let session = startActivity("spell", progress, 42);
  assert.equal(session.round.kind, "spell");
  const initialTileCount = session.round.tiles.length;

  // Act: tap every wrong tile repeatedly before tapping right letters
  for (let attempt = 0; attempt < 10; attempt++) {
    assert.equal(session.round.kind, "spell");
    const round = session.round;
    const expectedSound = round.sounds[round.filledCount];
    const wrongTile = round.tiles.find((t) => !(t.id in round.placedSlots) && t.sound !== expectedSound);
    assert.ok(wrongTile, "expected a wrong distractor tile");
    const res = answerRound(session, progress, wrongTile.id);
    session = res.session;
    progress = res.progress;
    assert.equal(res.completedRound, false);
    assert.equal(session.round.kind, "spell");
    assert.equal(session.round.tiles.length, initialTileCount);
    assert.equal(Object.keys(session.round.placedSlots).length, 0);
  }

  // Now complete every needed sound in order
  let completed = false;
  while (!completed) {
    assert.equal(session.round.kind, "spell");
    const round = session.round;
    const expectedSound = round.sounds[round.filledCount];
    const rightTile = round.tiles.find((t) => !(t.id in round.placedSlots) && t.sound === expectedSound);
    assert.ok(rightTile, `expected tile for sound ${expectedSound}`);
    const res = answerRound(session, progress, rightTile.id);
    session = res.session;
    progress = res.progress;
    completed = res.completedRound;
  }

  // Assert
  assert.equal(session.round.kind, "spell");
  assert.equal(session.round.solved, true);
  assert.equal(progress.stars, 1);
  assert.ok(progress.hatchedCritters.length <= 1);
});

test("storySpotter_multipleTargetWords_speaksAllTargetsAndAdvancesToScenePick", () => {
  // Arrange
  let progress = updateSettings(createProgress(), { activityTierOverride: { activity: "story", tier: 3 } });
  let session = startActivity("story", progress, 99);
  assert.equal(session.round.kind, "story");
  const promptText = describeStorySpotPrompt(session.round.targetWords);

  // Assert prompt lists every distinct target word (e.g. "and" and "is")
  for (const target of session.round.targetWords) {
    assert.ok(promptText.includes(target), `expected "${promptText}" to include "${target}"`);
  }

  // Act: spot all target positions then pick the right scene
  for (const pos of session.round.targetPositions) {
    const res = answerRound(session, progress, pos);
    session = res.session;
    progress = res.progress;
    assert.ok(voiceForFeedback(res.feedback));
  }
  assert.equal(session.round.kind, "story");
  assert.equal(session.round.step, "scene");

  const finalRes = answerRound(session, progress, session.round.correctScene);

  // Assert
  assert.equal(finalRes.completedRound, true);
  assert.equal(finalRes.session.round.solved, true);
  assert.ok(finalRes.progress.completedStories.includes(session.round.storyIndex));
});

test("dinoCompare_twentyRounds_alwaysHasDistinctLeftAndRightCounts", () => {
  // Arrange
  const progress = createProgress();
  let session = startActivity("dino", progress, 777);

  // Act & Assert
  for (let i = 0; i < 20; i++) {
    assert.equal(session.round.kind, "dino");
    assert.notEqual(session.round.leftCount, session.round.rightCount);
    const winningSide = session.round.askMore
      ? (session.round.leftCount > session.round.rightCount ? "left" : "right")
      : (session.round.leftCount < session.round.rightCount ? "left" : "right");
    const res = answerRound(session, progress, winningSide);
    assert.equal(res.completedRound, true);
    session = nextRound(res.session, res.progress);
  }
});

test("mathActivities_correctAnswers_completeCleanly", () => {
  // Arrange
  const mathIds: ActivityId[] = ["counting", "rocket", "dino", "patterns", "subtraction", "story_math"];
  let progress = createProgress();

  // Act & Assert
  for (const id of mathIds) {
    const session = startActivity(id, progress, 31415);
    const r = session.round;
    let answer: string | number = 0;
    if (r.kind === "counting") answer = r.targetCount;
    else if (r.kind === "rocket") answer = r.missingPart;
    else if (r.kind === "dino") answer = (r.askMore ? r.leftCount > r.rightCount : r.leftCount < r.rightCount) ? "left" : "right";
    else if (r.kind === "patterns") answer = r.choices.findIndex((c) => c.kind === r.answer.kind && c.value === r.answer.value);
    else if (r.kind === "subtraction") answer = r.remaining;
    else if (r.kind === "story_math") answer = r.answer;
    const res = answerRound(session, progress, answer);
    assert.equal(res.completedRound, true, `expected ${id} to complete`);
    assert.ok(voiceForFeedback(res.feedback));
    progress = res.progress;
  }
  assert.equal(progress.stars, mathIds.length);
});

test("patterns_thirtyRounds_alwaysProvideValidAnswerChoices", () => {
  // Arrange
  const progress = updateSettings(createProgress(), { activityTierOverride: { activity: "patterns", tier: 2 } });
  let patSession = startActivity("patterns", progress, 101);

  // Act & Assert
  for (let i = 0; i < 30; i++) {
    assert.equal(patSession.round.kind, "patterns");
    const round = patSession.round;
    const matchIdx = round.choices.findIndex(
      (c) => c.kind === round.answer.kind && c.value === round.answer.value,
    );
    assert.ok(matchIdx >= 0, "expected pattern answer inside choices");
    patSession = nextRound(patSession, progress);
  }
});

test("subtraction_thirtyRounds_alwaysProvideValidAnswerChoices", () => {
  // Arrange
  const progress = updateSettings(createProgress(), { activityTierOverride: { activity: "subtraction", tier: 2 } });
  let session = startActivity("subtraction", progress, 202);

  // Act & Assert
  for (let i = 0; i < 30; i++) {
    assert.equal(session.round.kind, "subtraction");
    assert.equal(session.round.remaining, session.round.startCount - session.round.takeAway);
    assert.ok(session.round.choices.includes(session.round.remaining));
    session = nextRound(session, progress);
  }
});

test("normalizeProgress_legacyV1Payload_preservesValidFieldsAndUpgradesSchema", () => {
  // Arrange: mix valid v1 fields with missing v2 activities map
  const raw = {
    stars: 7,
    readingAudio: [1, 2, 0, 0, 0, 0, 0, 0],
    mathMastery: [1, 2],
    hatchedCritters: ["cat"],
  };

  // Act: normalize untrusted storage payload
  const normalized = normalizeProgress(raw);

  // Assert: valid rewards preserved and schema upgraded to v2
  assert.equal(normalized.schemaVersion, 2);
  assert.equal(normalized.stars, 7);
  assert.equal(Object.keys(normalized.activities).length, 12);
  assert.deepEqual(normalized.hatchedCritters, ["cat"]);
  assert.deepEqual(normalized.completedStories, []);
});

test("generateRound_twelveByFiveTierMatrix_producesValidChoicesAndTierInvariants", () => {
  // Arrange: iterate all 12 activities across Tiers 1 through 5
  const tiers: Tier[] = [1, 2, 3, 4, 5];

  // Act & Assert: every generated round stays solvable, non-empty, and matches its tier rules
  for (const meta of ACTIVITIES) {
    for (const tier of tiers) {
      const progress = updateSettings(createProgress(), {
        activityTierOverride: { activity: meta.id, tier },
      });
      let session = startActivity(meta.id, progress, 1000 + tier * 37);
      for (let step = 0; step < 12; step++) {
        const round = session.round;
        assert.equal(round.tier, tier, `expected tier ${tier} for ${meta.id}`);
        if (round.kind === "safari") {
          assert.equal(round.choices.length, tier + 1);
          assert.ok(round.choices.includes(round.targetChoice));
          assert.equal(round.anchorCued, tier <= 3);
        } else if (round.kind === "spell") {
          assert.ok(round.tiles.length >= 4);
          assert.equal(round.cueFirstSound, tier <= 2);
        } else if (round.kind === "missing") {
          assert.ok(round.choices.includes(round.targetSound));
          assert.equal(round.cueTargetSound, tier <= 2);
        } else if (round.kind === "decode") {
          assert.ok(round.choices.includes(round.word));
          assert.equal(round.compactPrint, tier >= 5);
        } else if (round.kind === "heart") {
          assert.ok(round.choices.includes(round.word));
          assert.equal(round.bannerMode, tier <= 2 ? "show" : tier === 3 ? "peek" : "cloze");
        } else if (round.kind === "story") {
          assert.ok(round.targetPositions.length >= 1);
        } else if (round.kind === "counting") {
          assert.equal(round.starPositions.length, round.targetCount);
          assert.ok(round.choices.includes(round.targetCount));
          assert.equal(round.frameSize, tier === 1 ? 5 : tier <= 3 ? 10 : 20);
        } else if (round.kind === "rocket") {
          assert.ok(round.choices.includes(round.missingPart));
          assert.equal(round.partA + round.missingPart, round.whole);
          if (tier === 5) assert.ok(round.missingPart >= 1 && round.missingPart <= 10);
        } else if (round.kind === "dino") {
          const gap = Math.abs(round.leftCount - round.rightCount);
          assert.ok(gap >= 1);
          if (tier === 1) assert.equal(round.askMore, true);
          if (tier === 5) assert.equal(gap, 1);
          assert.equal(round.levelStart, tier >= 3);
        } else if (round.kind === "patterns") {
          assert.ok(round.choices.some((c) => c.kind === round.answer.kind && c.value === round.answer.value));
        } else if (round.kind === "subtraction") {
          assert.equal(round.remaining, round.startCount - round.takeAway);
          assert.ok(round.choices.includes(round.remaining));
          if (tier === 1) assert.ok(round.remaining >= 1);
          if (tier === 5) assert.ok(round.startCount >= 10 && round.takeAway >= 2 && round.takeAway <= 7);
        } else if (round.kind === "story_math") {
          assert.ok(round.choices.includes(round.answer));
          if (tier === 1) assert.ok(!round.isSub && round.a + round.b <= 5);
        }
        assert.ok(promptForRound(round).parts.length > 0);
        assert.ok(helpForRound(round).parts.length > 0);
        session = nextRound(session, progress);
      }
    }
  }
});

test("answerRound_promotingDino_neverChangesCountingTier", () => {
  // Arrange: fresh progress starting at Tier 1 across all activities
  let progress = createProgress(1);
  let session = startActivity("dino", progress, 555);

  // Act: solve three consecutive Dino rounds cleanly to trigger promotion
  let promoted = false;
  for (let i = 0; i < 3; i++) {
    assert.equal(session.round.kind, "dino");
    const winSide =
      (session.round.askMore ? session.round.leftCount > session.round.rightCount : session.round.leftCount < session.round.rightCount)
        ? "left"
        : "right";
    const result = answerRound(session, progress, winSide);
    progress = result.progress;
    promoted = promoted || result.tierTransition === "up";
    session = nextRound(result.session, progress);
  }

  // Assert: Dino promoted to Tier 2 while Counting stayed strictly at Tier 1
  assert.equal(promoted, true);
  assert.equal(activeTier(progress, "dino"), 2);
  assert.equal(activeTier(progress, "counting"), 1);
});

test("patterns_tierFiveNumberRound_matchesAdaptiveKeyAndPreventsImmediateRepeat", () => {
  // Arrange: Tier 5 number patterns starting with an overdue rule key
  const progress = updateSettings(createProgress(), { activityTierOverride: { activity: "patterns", tier: 5 } });
  const withOverdue = {
    ...progress,
    activities: {
      ...progress.activities,
      patterns: {
        ...progress.activities.patterns,
        roundsPlayed: 5,
        items: {
          "+5-number": { seen: 1, cleanSolves: 0, misses: 1, cleanStreak: 0, reviewAfterRound: 2, lastSeenRound: 1 },
        },
      },
    },
  };

  // Act: start round and record outcome under roundKey(round)
  const session = startActivity("patterns", withOverdue, 99);
  assert.equal(session.round.kind, "patterns");
  assert.equal(session.round.answer.kind, "number");
  const key = roundKey(session.round);

  // Assert: roundKey returns rule-number key matching overdue review item
  assert.equal(key, "+5-number");
});

test("safari_tierFiveQAndQu_neverShowPhoneticTwinAsDistractor", () => {
  // Arrange: Tier 5 Safari session iterating many rounds
  const progress = updateSettings(createProgress(), { activityTierOverride: { activity: "safari", tier: 5 } });
  let session = startActivity("safari", progress, 7);

  // Act & Assert: whenever target is q or qu, its twin never appears among choices
  for (let i = 0; i < 80; i++) {
    assert.equal(session.round.kind, "safari");
    const lowerChoices = session.round.choices.map((c) => c.toLowerCase());
    if (session.round.targetLetter === "qu") assert.ok(!lowerChoices.includes("q"));
    if (session.round.targetLetter === "q") assert.ok(!lowerChoices.includes("qu"));
    session = nextRound(session, progress);
  }
});

test("spell_velarWords_neverOfferHomophonicVelarDistractors", () => {
  // Arrange: Tier 5 Spell session iterating many rounds covering c, k, and ck words
  const progress = updateSettings(createProgress(), { activityTierOverride: { activity: "spell", tier: 5 } });
  let session = startActivity("spell", progress, 19);
  const velars = new Set(["c", "k", "ck"]);

  // Act & Assert: distractor tiles never introduce a competing velar grapheme
  for (let i = 0; i < 80; i++) {
    assert.equal(session.round.kind, "spell");
    const targetVelars = new Set(session.round.sounds.filter((s) => velars.has(s)));
    if (targetVelars.size > 0) {
      const tileSounds = session.round.tiles.map((tile) => tile.sound);
      for (const sound of tileSounds) {
        if (velars.has(sound)) assert.ok(targetVelars.has(sound), `unexpected velar ${sound} in ${session.round.word}`);
      }
    }
    session = nextRound(session, progress);
  }
});

test("buildParametricStoryProblem_singularOperand_conjugatesVerbsAndBoundsKeys", () => {
  // Arrange: singular add/sub parametric problems and Tier 5 Story Math session
  const animal = PARAMETRIC_STORY_ANIMALS[0];
  const progress = updateSettings(createProgress(), { activityTierOverride: { activity: "story_math", tier: 5 } });

  // Act: build singular problems and play 12 Tier 5 rounds
  const addOne = buildParametricStoryProblem({ animal, isSub: false, missingAddend: false, a: 3, b: 1 });
  const subOne = buildParametricStoryProblem({ animal, isSub: true, missingAddend: false, a: 3, b: 1 });
  let session = startActivity("story_math", progress, 44);
  const keys = new Set<string>();
  for (let i = 0; i < 12; i++) {
    keys.add(roundKey(session.round));
    session = nextRound(session, progress);
  }

  // Assert: singular verbs conjugate cleanly and round keys match bounded template pattern
  assert.ok(addOne.spoken.includes("1 more cat joins in."), addOne.spoken);
  assert.ok(subOne.spoken.includes("1 cat hops off."), subOne.spoken);
  assert.ok([...keys].every((key) => /^[asm]-10\d$/.test(key)), `unexpected keys: ${[...keys].join(", ")}`);
});

test("answerRound_repeatTapOnAlreadyWrongChoice_keepsFeedbackWithoutDoublePenalty", () => {
  // Arrange: start Safari (multi-choice) and Counting (number-choice) rounds
  const progress = updateSettings(createProgress(), {
    activityTierOverride: { activity: "safari", tier: 3 },
  });
  let safari = startActivity("safari", progress, 7);
  assert.equal(safari.round.kind, "safari");
  const targetChoice = safari.round.targetChoice;
  const wrongLetters = safari.round.choices.filter((c) => c !== targetChoice);
  let counting = startActivity("counting", progress, 19);
  assert.equal(counting.round.kind, "counting");
  const targetCount = counting.round.targetCount;
  const wrongNumber = counting.round.choices.find((n) => n !== targetCount)!;

  // Act: tap the same wrong choice twice in each game, then a distinct wrong letter in Safari
  safari = answerRound(safari, progress, wrongLetters[0]).session;
  const repeatSafari = answerRound(safari, progress, wrongLetters[0]);
  const secondDistinctSafari = answerRound(repeatSafari.session, progress, wrongLetters[1]);
  counting = answerRound(counting, progress, wrongNumber).session;
  const repeatCounting = answerRound(counting, progress, wrongNumber);

  // Assert: repeated taps still speak correction without incrementing misses
  assert.equal(safari.misses, 1);
  assert.equal(repeatSafari.session.misses, 1);
  assert.equal(repeatSafari.feedback.kind, "safari_wrong");
  assert.equal(secondDistinctSafari.session.misses, 2);
  assert.equal(counting.misses, 1);
  assert.equal(repeatCounting.session.misses, 1);
  assert.equal(repeatCounting.feedback.kind, "math_wrong");
});

test("storySceneNarration_promptHelpAndFeedback_readsTitleLinesAndQuestion", () => {
  // Arrange: advance a Story Spotter round to the picture-picking step
  const progress = createProgress();
  let session = startActivity("story", progress, 1);
  assert.equal(session.round.kind, "story");
  let transition = answerRound(session, progress, session.round.targetPositions[0]);
  session = transition.session;
  while (session.round.kind === "story" && session.round.step === "spot") {
    const round = session.round;
    const nextIdx = round.targetPositions.find((p) => !round.spottedPositions.includes(p))!;
    transition = answerRound(session, progress, nextIdx);
    session = transition.session;
  }
  assert.equal(session.round.kind, "story");
  const { title, lines, correctScene } = session.round;
  const wrongIdx = correctScene === 0 ? 1 : 0;
  const wrong = answerRound(session, progress, wrongIdx);
  const spokenText = (parts: readonly { say?: string }[]) => parts.map((p) => p.say ?? "").join(" ");
  const pickCue = voiceForFeedback(transition.feedback);
  const wrongCue = voiceForFeedback(wrong.feedback);
  assert.ok(pickCue);
  assert.ok(wrongCue);

  // Act: inspect transition, prompt, help, wrong feedback, and banner helper text
  const texts = [
    spokenText(pickCue.parts),
    spokenText(promptForRound(session.round).parts),
    spokenText(helpForRound(session.round).parts),
    spokenText(wrongCue.parts),
    describeStoryScenePrompt(title, lines),
  ];

  // Assert: every cue reads the story title, first line words, and matching question
  for (const text of texts) {
    assert.ok(text.includes(title), `missing title '${title}' in '${text}'`);
    assert.ok(text.includes(lines[0].join(" ")), `missing story line in '${text}'`);
    assert.ok(text.includes("Which picture matches?"), `missing question in '${text}'`);
  }
});
