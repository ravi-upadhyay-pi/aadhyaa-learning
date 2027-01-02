import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { assert, runTest as runCoreTest } from "@aadhyaa/core";
import { LetterCoveApp, Sound } from "@aadhyaa/letter_cove_ui";
import { ACTIVITIES } from "../engine/curriculum";
import { createProgress, startActivity, updateSettings } from "../engine/session";

const runTest = (name: string, body: () => void | Promise<void>): Promise<void> =>
  runCoreTest(name, body, cleanup);

await runTest("LetterCoveApp_homeMenu_rendersShellAndControls", () => {
  // Arrange + Act: render Letter Cove home screen
  render(() => <LetterCoveApp initialProgress={createProgress()} seed={2026} />);

  // Assert: registered activities and home-only controls render
  const cards = document.querySelectorAll('[data-testid^="activity-"]');
  assert(cards.length === ACTIVITIES.length, `expected ${ACTIVITIES.length} home cards, got ${cards.length}`);
  assert(screen.getByTestId("launcher-home-btn").getAttribute("href") === "../", "missing launcher link");
  assert(screen.getByTestId("home-barnaby") !== null, "missing home Barnaby");
  assert(screen.getByTestId("home-sound-btn") !== null, "missing home sound button");
  assert(screen.getByLabelText("Parent settings") !== null, "missing parent settings button");
});

await runTest("LetterCoveApp_parentModal_opensUpdatesAndCloses", () => {
  // Arrange: render home screen with sample progress
  const initial = { ...createProgress(), stars: 7, hatchedCritters: ["cat", "dog"], completedStories: [0] };
  render(() => <LetterCoveApp initialProgress={initial} seed={2026} />);

  // Act: open Parent Settings dialog
  fireEvent.click(screen.getByLabelText("Parent settings"));
  flush();

  // Assert: stats and controls render cleanly
  const dialog = screen.getByRole("dialog", { name: "Parent Settings" });
  assert(dialog !== null, "expected Parent Settings dialog");
  assert(screen.getByTestId("stat-stars").textContent?.includes("7"), "expected 7 stars");
  assert(screen.getByTestId("stat-critters").textContent?.includes("2/18"), "expected 2/18 critters");
  assert(screen.getByTestId("stat-stories").textContent?.includes("1/8"), "expected 1/8 stories");

  // Act: update adaptive tier lock and trigger two-tap reset
  fireEvent.click(screen.getByTestId("tier-lock-3"));
  flush();
  assert(screen.getByTestId("tier-lock-3").getAttribute("aria-pressed") === "true", "tier lock did not update");

  fireEvent.click(screen.getByTestId("reset-progress-btn"));
  flush();
  fireEvent.click(screen.getByTestId("reset-confirm-btn"));
  flush();

  // Assert: progress reset to 0 stars and dialog closes cleanly
  assert(screen.getByTestId("stat-stars").textContent?.includes("0"), "expected stars reset to 0");
  fireEvent.click(screen.getByTestId("parent-close-btn"));
  flush();
  assert(screen.queryByRole("dialog", { name: "Parent Settings" }) === null, "modal did not close");
});

await runTest("LetterCoveApp_gameplayHud_showsOnlyHomeAndReplayWithoutClutter", () => {
  // Arrange: render home menu
  render(() => <LetterCoveApp initialProgress={createProgress()} seed={2026} />);

  // Act: enter Sound Safari gameplay
  fireEvent.click(screen.getByTestId("activity-safari"));
  flush();

  // Assert: minimal HUD has ONLY Home and Replay; zero settings or sound toggle
  const header = document.querySelector("header");
  assert(header !== null, "expected gameplay StageHud header");
  const hudButtons = header.querySelectorAll("button, a");
  assert(hudButtons.length === 2, `expected exactly 2 HUD controls, got ${hudButtons.length}`);
  assert(screen.getByTestId("hud-level-pill").textContent?.includes("Lv 1"), "missing non-interactive level pill");
  assert(screen.getByTestId("cove-home-btn") !== null, "missing gameplay Home button");
  assert(screen.getByTestId("cove-replay-btn") !== null, "missing gameplay Replay button");
  assert(screen.getByTestId("barnaby-helper") !== null, "missing Barnaby helper");
  assert(screen.queryByLabelText("Parent settings") === null, "settings gear must not appear in gameplay");
  assert(screen.queryByTestId("home-sound-btn") === null, "sound toggle must not appear in gameplay");
});

await runTest("SpellBoard_wrongTileTap_keepsAllTilesEnabledAndCompletesWord", () => {
  // Arrange: start Spell the Word directly
  render(() => <LetterCoveApp initialActivity="spell" initialProgress={createProgress()} seed={42} />);
  const initialTiles = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-testid^="spell-tile-"]'));
  assert(initialTiles.length >= 4, `expected at least 4 spell tiles, got ${initialTiles.length}`);

  // Act: tap wrong tile three times
  const wrongTile = initialTiles.find((el) => el.getAttribute("data-correct") !== "true");
  assert(wrongTile !== undefined, "expected a wrong distractor tile");
  for (let i = 0; i < 3; i++) {
    fireEvent.click(wrongTile);
    flush();
  }

  // Assert: zero tiles removed or disabled after wrong taps
  const tilesAfterWrong = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-testid^="spell-tile-"]'));
  assert(tilesAfterWrong.length === initialTiles.length, "wrong tap must never remove spell tiles");
  assert(tilesAfterWrong.every((el) => !el.disabled), "wrong tap must never disable untapped tiles");

  // Act: tap each next correct tile until solved, confirming tiles never remount on placement
  const slots = document.querySelectorAll('[data-testid^="spell-slot-"]');
  for (let step = 0; step < slots.length; step++) {
    const nextCorrect = document.querySelector<HTMLButtonElement>('[data-testid^="spell-tile-"][data-correct="true"]');
    assert(nextCorrect !== null, `expected correct tile at step ${step}`);
    const tileTestId = nextCorrect.getAttribute("data-testid")!;
    fireEvent.click(nextCorrect);
    flush();
    assert(
      screen.getByTestId(tileTestId) === nextCorrect,
      "placing a spell tile must keep the existing button DOM node without remounting",
    );
    assert(nextCorrect.getAttribute("data-state") === "placed", "placed spell tile missing data-state=placed");
  }

  // Assert: every letter slot reports semantic data-slot-state="solved"
  const solvedSlots = document.querySelectorAll('[data-testid^="spell-slot-"][data-slot-state="solved"]');
  assert(solvedSlots.length === slots.length, `expected ${slots.length} solved slots, got ${solvedSlots.length}`);
});

await runTest("StoryBoard_spotStep_rendersParchmentAndTargetChipsAndAdvancesToScene", () => {
  // Arrange: start Story Spotter at Tier 3 so multiple target words populate clearly
  const progress = updateSettings(createProgress(), { activityTierOverride: { activity: "story", tier: 3 } });
  render(() => <LetterCoveApp initialActivity="story" initialProgress={progress} seed={99} />);

  // Assert: warm parchment and golden target word chips render
  assert(screen.getByTestId("story-parchment") !== null, "missing story parchment");
  const targetChips = document.querySelectorAll('[data-testid^="story-target-"]');
  assert(targetChips.length >= 1, "expected at least one golden target chip");

  // Act: tap every target word in the story
  const targets = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-testid^="story-word-"][data-target="true"]'));
  assert(targets.length >= 1, "expected target story word buttons");
  for (const btn of targets) {
    fireEvent.click(btn);
    flush();
  }

  // Assert: advances to scene step with clickable read-aloud banner and 3 scene cards, then solves on right pick
  assert(screen.getByTestId("story-scene-stage") !== null, "expected scene selection stage");
  assert(screen.getByTestId("story-scene-banner").tagName === "BUTTON", "expected clickable story read-aloud banner");
  const scenes = document.querySelectorAll('button[data-testid^="story-scene-"]:not([data-testid="story-scene-banner"])');
  assert(scenes.length === 3, `expected 3 scene choices, got ${scenes.length}`);
  const rightScene = document.querySelector<HTMLButtonElement>('[data-testid^="story-scene-"][data-correct="true"]');
  assert(rightScene !== null, "expected correct scene card");
  fireEvent.click(rightScene);
  flush();
  assert(rightScene.getAttribute("data-state") === "solved", "expected solved state on right scene");
});

await runTest("DinoBoard_correctTrayTap_marksTraySolved", () => {
  // Arrange: start Dino Compare
  render(() => <LetterCoveApp initialActivity="dino" initialProgress={createProgress()} seed={777} />);
  assert(screen.getByTestId("dino-prompt") !== null, "missing MORE/FEWER prompt");
  const rightTray = document.querySelector<HTMLButtonElement>('[data-testid^="dino-tray-"][data-correct="true"]');
  assert(rightTray !== null, "expected a winning dino tray");

  // Act: select winning tray
  fireEvent.click(rightTray);
  flush();

  // Assert: winning tray enters solved state
  assert(rightTray.getAttribute("data-state") === "solved", "expected dino tray data-state=solved");
});

await runTest("LetterCoveApp_registeredActivities_renderInteractiveBoards", () => {
  // Assert: every ActivityId mounts its board cleanly
  const progress = createProgress();
  for (const meta of ACTIVITIES) {
    render(() => <LetterCoveApp initialActivity={meta.id} initialProgress={progress} seed={31415} />);
    const boardId = `board-${meta.id.replace("_", "-")}`;
    assert(screen.getByTestId(boardId) !== null, `expected board ${boardId} for ${meta.id}`);
    cleanup();
  }
});

await runTest("LetterCoveApp_injectedSound_stopsWithoutDisposingSharedSoundOnUnmount", () => {
  // Arrange: spy on dispose/stop methods of an injected shared Sound instance
  const sharedSound = new Sound({ assetBase: "." });
  let disposed = 0;
  let voiceStops = 0;
  let ambienceStops = 0;
  sharedSound.dispose = () => { disposed++; };
  sharedSound.voice.stop = () => { voiceStops++; };
  sharedSound.ambience.stop = () => { ambienceStops++; };

  // Act: mount and unmount LetterCoveApp with injected sound
  render(() => <LetterCoveApp initialActivity="safari" sound={sharedSound} seed={12} />);
  flush();
  cleanup();

  // Assert: stops voice & ambience without calling dispose() on shared sound
  assert(disposed === 0, `expected 0 dispose calls on shared sound, got ${disposed}`);
  assert(voiceStops >= 1, "expected voice.stop() on unmount");
  assert(ambienceStops >= 1, "expected ambience.stop() on unmount");
});

await runTest("LetterCoveApp_levelUpAndStepDown_celebratesPromotionAndSilencesDemotion", async () => {
  // Arrange: start Dino Compare with instant celebration pacing
  render(() => (
    <LetterCoveApp
      initialActivity="dino"
      initialProgress={createProgress(1)}
      celebrationTiming={{ minMs: 0, maxWaitMs: 0, levelUpMinMs: 0, levelUpMaxWaitMs: 0 }}
      seed={777}
    />
  ));
  const waitTick = async (): Promise<void> => {
    await new Promise((resolve) => setTimeout(resolve, 10));
    flush();
  };

  // Act: win three clean rounds to promote to Level 2
  for (let i = 0; i < 3; i++) {
    const win = document.querySelector<HTMLButtonElement>('[data-testid^="dino-tray-"][data-correct="true"]')!;
    fireEvent.click(win);
    flush();
    if (i === 2) {
      assert(screen.getByTestId("level-up-toast").textContent?.includes("Level 2"), "expected level-up toast");
      assert(
        screen.getByTestId("confetti-burst").getAttribute("data-shape") === "stars",
        "expected star confetti on level-up",
      );
    }
    await waitTick();
  }

  // Assert: HUD updated to Lv 2, then two struggle rounds drop silently back to Lv 1
  assert(screen.getByTestId("hud-level-pill").getAttribute("data-level") === "2", "expected HUD level 2");
  for (let i = 0; i < 2; i++) {
    const wrong = document.querySelector<HTMLButtonElement>('[data-testid^="dino-tray-"]:not([data-correct="true"])')!;
    fireEvent.click(wrong);
    flush();
    fireEvent.click(wrong);
    flush();
    const win = document.querySelector<HTMLButtonElement>('[data-testid^="dino-tray-"][data-correct="true"]')!;
    fireEvent.click(win);
    flush();
    assert(screen.queryByTestId("level-up-toast") === null, "step-down must remain silent without toast");
    await waitTick();
  }
  assert(screen.getByTestId("hud-level-pill").getAttribute("data-level") === "1", "expected silent step-down to Lv 1");
});

await runTest("ParentModal_masteryGrid_rendersTwelveActivitiesAndStepsOverrides", () => {
  // Arrange: seed progress with weak item and accuracy data on safari
  const base = createProgress(1);
  const seeded = {
    ...base,
    activities: {
      ...base.activities,
      safari: {
        ...base.activities.safari,
        roundsPlayed: 2,
        cleanSolves: 1,
        totalMisses: 1,
        items: {
          b: { seen: 1, cleanSolves: 0, misses: 1, cleanStreak: 0, reviewAfterRound: 4, lastSeenRound: 1 },
        },
      },
    },
  };
  render(() => <LetterCoveApp initialProgress={seeded} seed={2026} />);

  // Act: open Parent Settings, inspect weak item, step Safari up, then return it to Auto
  fireEvent.click(screen.getByLabelText("Parent settings"));
  flush();
  assert(document.querySelectorAll('[data-testid^="mastery-row-"]').length === 12, "expected 12 mastery rows");
  assert(screen.getByTestId("mastery-weak-safari").textContent?.includes("b"), "expected weak item b");
  fireEvent.click(screen.getByTestId("mastery-inc-safari"));
  flush();
  assert(screen.getByTestId("mastery-row-safari").textContent?.includes("Lv 2"), "expected Safari bumped to Lv 2");
  assert(screen.getByTestId("mastery-row-safari").textContent?.includes("Locked"), "expected Locked indicator");
  fireEvent.click(screen.getByTestId("mastery-auto-safari"));
  flush();

  // Assert: Auto clears per-activity lock
  assert(!screen.getByTestId("mastery-row-safari").textContent?.includes("Locked"), "expected Auto unlock");
});

await runTest("HeartBoard_tierFourCloze_hidesWordUntilBannerTap", () => {
  // Arrange: start Heart Words at Tier 4 cloze mode
  const heartT4 = updateSettings(createProgress(), { activityTierOverride: { activity: "heart", tier: 4 } });
  render(() => <LetterCoveApp initialActivity="heart" initialProgress={heartT4} seed={11} />);
  assert(screen.getByTestId("heart-banner").getAttribute("data-banner-mode") === "cloze", "expected cloze banner");

  // Act: tap banner to reveal the target heart word
  fireEvent.click(screen.getByTestId("heart-banner"));
  flush();

  // Assert: banner transitions cleanly to revealed mode
  assert(screen.getByTestId("heart-banner").getAttribute("data-banner-mode") === "revealed", "expected tap reveal");
});

await runTest("HeartBoard_multipleClozeMatches_blanksEveryOccurrence", () => {
  // Arrange: seed 1457683801 selects heart word "a" ("See a bug on a cap.") at Tier 4
  const heartT4 = updateSettings(createProgress(), { activityTierOverride: { activity: "heart", tier: 4 } });
  render(() => <LetterCoveApp initialActivity="heart" initialProgress={heartT4} seed={1457683801} />);
  assert(screen.getByTestId("heart-choice-a").getAttribute("data-correct") === "true", "expected heart word 'a'");

  // Act: inspect cloze sentence blanks
  const cloze = screen.getByTestId("heart-cloze");
  const blanks = cloze.querySelectorAll('[aria-hidden="true"]');

  // Assert: both occurrences of "a" are blanked with zero leftover standalone "a"
  assert(blanks.length === 2, `expected 2 cloze blanks for 'a', got ${blanks.length}`);
  assert(!/\ba\b/i.test(cloze.textContent ?? ""), `leaked 'a' in cloze: ${cloze.textContent}`);
});

await runTest("HeartBoard_tierThreePeek_hidesAfterTimerAndClearsOnUnmount", async () => {
  // Arrange: start Heart Words at Tier 3 peek mode and spy on clearTimeout
  const heartT3 = updateSettings(createProgress(), { activityTierOverride: { activity: "heart", tier: 3 } });
  const origClear = window.clearTimeout;
  let clearedCount = 0;
  window.clearTimeout = ((id?: number) => {
    clearedCount++;
    origClear(id);
  }) as typeof window.clearTimeout;
  try {
    render(() => <LetterCoveApp initialActivity="heart" initialProgress={heartT3} seed={11} />);
    assert(screen.getByTestId("heart-banner").getAttribute("data-banner-mode") === "show", "expected initial show during peek");

    // Act: unmount before peek timer fires to verify cleanup clears pending timer
    cleanup();
    const clearedOnUnmount = clearedCount;

    // Assert: remount and wait past peek duration (2200ms) so banner auto-hides
    assert(clearedOnUnmount >= 1, "expected peek timer cleared on unmount");
    render(() => <LetterCoveApp initialActivity="heart" initialProgress={heartT3} seed={11} />);
    await new Promise((resolve) => setTimeout(resolve, 2300));
    flush();
    assert(screen.getByTestId("heart-banner").getAttribute("data-banner-mode") === "hidden", "expected banner hidden after peek timer");
  } finally {
    window.clearTimeout = origClear;
  }
});

await runTest("DecodeBoard_tierFiveCompactChipTap_expandsWithoutSpeakingWord", () => {
  // Arrange: inject Sound spy and start Decode at Tier 5 compact print mode
  const sound = new Sound({ assetBase: "." });
  let spokenCount = 0;
  sound.voice.say = () => {
    spokenCount++;
  };
  const decodeT5 = updateSettings(createProgress(), { activityTierOverride: { activity: "decode", tier: 5 } });
  render(() => <LetterCoveApp initialActivity="decode" initialProgress={decodeT5} sound={sound} seed={13} />);
  spokenCount = 0;

  // Act: tap compact word chip
  fireEvent.click(screen.getByTestId("decode-compact-word"));
  flush();

  // Assert: expands into individual phoneme chips without speaking the full answer word
  assert(spokenCount === 0, `expected 0 speech calls on compact chip tap, got ${spokenCount}`);
  assert(screen.queryByTestId("decode-compact-word") === null, "expected compact chip replaced by phonemes");
  assert(screen.getByTestId("decode-sound-0") !== null, "expected expanded phoneme chip");
});

await runTest("DecodeBoard_tierFiveCompact_expandsOnMiss", () => {
  // Arrange: start Decode at Tier 5 compact print mode
  const decodeT5 = updateSettings(createProgress(), { activityTierOverride: { activity: "decode", tier: 5 } });
  render(() => <LetterCoveApp initialActivity="decode" initialProgress={decodeT5} seed={13} />);
  assert(screen.getByTestId("decode-compact-word") !== null, "expected compact-print chip at T5");

  // Act: pick a wrong picture choice
  const wrongPic = document.querySelector<HTMLButtonElement>('[data-testid^="decode-choice-"]:not([data-correct="true"])')!;
  fireEvent.click(wrongPic);
  flush();

  // Assert: compact chip expands into individual phoneme chips
  assert(screen.queryByTestId("decode-compact-word") === null, "expected compact chip expanded on Miss 1");
});

await runTest("DinoBoard_tierThree_startsLevelAndTiltsAfterMiss", () => {
  // Arrange: start Dino Compare at Tier 3
  const dinoT3 = updateSettings(createProgress(), { activityTierOverride: { activity: "dino", tier: 3 } });
  render(() => <LetterCoveApp initialActivity="dino" initialProgress={dinoT3} seed={17} />);
  assert(screen.getByTestId("dino-seesaw").getAttribute("data-tilt") === "0", "expected level seesaw at T3");

  // Act: pick wrong tray
  const wrongTray = document.querySelector<HTMLButtonElement>('[data-testid^="dino-tray-"]:not([data-correct="true"])')!;
  fireEvent.click(wrongTray);
  flush();

  // Assert: seesaw tilts and tray count badges appear after Miss 1
  assert(screen.getByTestId("dino-seesaw").getAttribute("data-tilt") !== "0", "expected tilt after Miss 1");
  assert(screen.getByTestId("dino-count-left") !== null, "expected left count badge after Miss 1");
  assert(screen.getByTestId("dino-count-right") !== null, "expected right count badge after Miss 1");
});

await runTest("SubtractionBoard_tierTwoZeroCase_showsEmptyRaft", () => {
  // Arrange: pick a Tier 2 zero-remaining round via the engine before rendering
  const subT2 = updateSettings(createProgress(), { activityTierOverride: { activity: "subtraction", tier: 2 } });
  let zeroSeed = 0;
  for (let seed = 1; seed < 80; seed++) {
    const r = startActivity("subtraction", subT2, seed).round;
    if (r.kind === "subtraction" && r.remaining === 0) {
      zeroSeed = seed;
      break;
    }
  }
  assert(zeroSeed > 0, "expected a zero-remaining subtraction round within 80 seeds");

  // Act: render and advance past the splash animation so all fish leave the raft
  withFakeTimers(({ advanceTo }) => {
    render(() => <LetterCoveApp initialActivity="subtraction" initialProgress={subT2} seed={zeroSeed} />);
    flush();
    assert(screen.queryByTestId("raft-empty") === null, "empty badge should stay hidden while fish are still on raft");
    advanceTo(10000);

    // Assert: empty raft badge appears once all fish have splashed away
    const empty = screen.queryByTestId("raft-empty");
    assert(empty !== null && empty.textContent?.includes("Empty raft!"), `expected 'Empty raft!', got '${empty?.textContent}'`);
  });
});

await runTest("StoryBoard_barnabyHelp_pulsesUnspottedTargets", () => {
  // Arrange: start Story Spotter
  render(() => <LetterCoveApp initialActivity="story" initialProgress={createProgress(1)} seed={23} />);
  assert(document.querySelector('[data-hint="true"]') === null, "unexpected hint before help");

  // Act: tap Barnaby helper
  fireEvent.click(screen.getByTestId("barnaby-helper"));
  flush();

  // Assert: golden hint pulse highlights unspotted targets
  assert(document.querySelector('[data-hint="true"]') !== null, "expected golden hint pulse after help");
});

await runTest("useCoveController_whenIdleAndGoHome_cancelsPendingAdvanceAndIgnoresHelpWhileCelebrating", async () => {
  // Arrange: inject Sound with manually controlled whenIdle promise
  const sound = new Sound({ assetBase: "." });
  let resolveIdle!: () => void;
  let spokenCount = 0;
  let boings = 0;
  sound.voice.say = () => {
    spokenCount++;
  };
  sound.voice.whenIdle = () =>
    new Promise<void>((resolve) => {
      resolveIdle = resolve;
    });
  sound.effects.boing = () => {
    boings++;
  };
  render(() => (
    <LetterCoveApp
      initialActivity="dino"
      initialProgress={createProgress(1)}
      sound={sound}
      celebrationTiming={{ minMs: 0, maxWaitMs: 5000 }}
      seed={777}
    />
  ));
  const win = document.querySelector<HTMLButtonElement>('[data-testid^="dino-tray-"][data-correct="true"]')!;

  // Act: win round, attempt replay/help during celebration, return Home, then resolve voice idle
  fireEvent.click(win);
  flush();
  const afterWinSpoken = spokenCount;
  fireEvent.click(screen.getByTestId("cove-replay-btn"));
  fireEvent.click(screen.getByTestId("barnaby-helper"));
  flush();
  fireEvent.click(screen.getByTestId("cove-home-btn"));
  flush();
  resolveIdle();
  await new Promise((resolve) => setTimeout(resolve, 20));
  flush();

  // Assert: replay/help were ignored during celebration and goHome cancelled next-round advance
  assert(spokenCount === afterWinSpoken, `expected replay/help silenced during celebration, delta=${spokenCount - afterWinSpoken}`);
  assert(boings === 0, `expected 0 boings during celebration, got ${boings}`);
  assert(screen.getByTestId("cove-home") !== null, "expected Home view after cancelling celebration advance");
});

await runTest("useCoveController_levelUp_playsLevelUpInsteadOfFanfare", () => {
  // Arrange: spy on fanfare and levelUp with 2 clean solves already banked at Tier 1
  const sound = new Sound({ assetBase: "." });
  let fanfareCalls = 0;
  let levelUpCalls = 0;
  sound.effects.fanfare = () => {
    fanfareCalls++;
  };
  sound.effects.levelUp = () => {
    levelUpCalls++;
  };
  const base = createProgress(1);
  const ready = {
    ...base,
    activities: {
      ...base.activities,
      dino: { ...base.activities.dino, cleanStreak: 2, recentClean: [true, true], roundsPlayed: 2, cleanSolves: 2 },
    },
  };
  render(() => <LetterCoveApp initialActivity="dino" initialProgress={ready} sound={sound} seed={777} />);

  // Act: win the 3rd clean round to trigger promotion
  fireEvent.click(document.querySelector<HTMLButtonElement>('[data-testid^="dino-tray-"][data-correct="true"]')!);
  flush();

  // Assert: levelUp plays without overlapping fanfare
  assert(levelUpCalls === 1, `expected 1 levelUp call, got ${levelUpCalls}`);
  assert(fanfareCalls === 0, `expected 0 fanfare calls on promotion, got ${fanfareCalls}`);
});

await runTest("RocketBoard_emptySlotTapAndFadeDots_countsSlotsAndRevealsOnMiss", () => {
  // Arrange: start Rocket Bonds at Tier 4 where fadeDots is enabled
  const sound = new Sound({ assetBase: "." });
  const spoken: unknown[] = [];
  sound.voice.say = (line) => {
    spoken.push(line.parts[0]);
  };
  const rocketT4 = updateSettings(createProgress(), { activityTierOverride: { activity: "rocket", tier: 4 } });
  render(() => <LetterCoveApp initialActivity="rocket" initialProgress={rocketT4} sound={sound} seed={5} />);
  const tray = document.querySelector<HTMLElement>('[data-dots-visible]')!;
  assert(tray.getAttribute("data-dots-visible") === "false", "expected dots hidden initially at T4");

  // Act: tap first empty slot, then tap a wrong choice
  const emptySlot = document.querySelector<HTMLButtonElement>('[data-testid^="rocket-empty-"]')!;
  fireEvent.click(emptySlot);
  flush();
  const wrongChoice = document.querySelector<HTMLButtonElement>('[data-testid^="rocket-choice-"]:not([data-correct="true"])')!;
  fireEvent.click(wrongChoice);
  flush();

  // Assert: empty slot numbered and spoken as 1, and dots revealed after Miss 1
  assert(emptySlot.textContent?.trim() === "1", `expected empty slot count '1', got '${emptySlot.textContent}'`);
  assert(spoken.some((part) => (part as { number?: number }).number === 1), "expected spoken count 1");
  assert(tray.getAttribute("data-dots-visible") === "true", "expected dots revealed after Miss 1");
});

await runTest("PatternBoard_trainCarTap_speaksCarItem", () => {
  // Arrange: start Pattern Train with Sound spy
  const sound = new Sound({ assetBase: "." });
  let spokenLines = 0;
  sound.voice.say = () => {
    spokenLines++;
  };
  render(() => <LetterCoveApp initialActivity="patterns" initialProgress={createProgress(1)} sound={sound} seed={3} />);
  spokenLines = 0;

  // Act: tap the first train car
  fireEvent.click(screen.getByTestId("pattern-car-0"));
  flush();

  // Assert: tapping a car speaks its emblem/number
  assert(spokenLines === 1, `expected 1 speech call on car tap, got ${spokenLines}`);
});

await runTest("SubtractionBoard_fishTap_countsRemainingFish", () => {
  // Arrange: start Fish Splash at Tier 1 (guaranteed at least 1 fish remaining)
  const sound = new Sound({ assetBase: "." });
  const spoken: unknown[] = [];
  sound.voice.say = (line) => {
    spoken.push(line.parts[0]);
  };
  render(() => <LetterCoveApp initialActivity="subtraction" initialProgress={createProgress(1)} sound={sound} seed={12} />);

  // Act: tap the first remaining fish on the raft
  const fish = screen.getByTestId("raft-fish-0");
  fireEvent.click(fish);
  flush();

  // Assert: fish displays tap badge 1 and speaks count 1
  assert(fish.getAttribute("data-tapped") === "true", "expected fish marked tapped");
  assert(fish.textContent?.trim() === "1", `expected badge '1', got '${fish.textContent}'`);
  assert(spoken.some((part) => (part as { number?: number }).number === 1), "expected spoken count 1");
});

await runTest("StoryMathBoard_missingAddend_rendersEquationAndSolves", () => {
  // Arrange: seed 1549107668 selects a Tier 5 missing-addend Story Math problem
  const storyMathT5 = updateSettings(createProgress(), { activityTierOverride: { activity: "story_math", tier: 5 } });
  render(() => <LetterCoveApp initialActivity="story_math" initialProgress={storyMathT5} seed={1549107668} />);
  assert(screen.getByTestId("story-math-missing") !== null, "expected missing-addend mystery box");
  assert(screen.getByTestId("story-math-equation").textContent?.includes("+ ? ="), "expected missing-addend equation");

  // Act: select the correct answer choice
  const rightChoice = document.querySelector<HTMLButtonElement>('[data-testid^="num-choice-"][data-correct="true"]')!;
  fireEvent.click(rightChoice);
  flush();

  // Assert: mystery box fills in with solved value
  assert(screen.getByTestId("story-math-missing").textContent?.trim() !== "?", "expected solved value in mystery box");
});

await runTest("LetterCoveApp_lockedAndLowAccuracy_showsLockAndCapsStreakDots", () => {
  // Arrange: locked Tier 2 activity first, then unlocked low-accuracy Tier 1 activity with streak 3
  const locked = updateSettings(createProgress(1), { activityTierOverride: { activity: "dino", tier: 2 } });
  render(() => <LetterCoveApp initialActivity="dino" initialProgress={locked} seed={7} />);
  assert(screen.getByTestId("hud-lock-indicator") !== null, "expected lock icon when locked");
  assert(screen.getByTestId("hud-level-pill").getAttribute("aria-label")?.includes("locked"), "expected locked aria-label");
  cleanup();

  const base = createProgress(1);
  const lowAcc = {
    ...base,
    activities: {
      ...base.activities,
      dino: {
        ...base.activities.dino,
        roundsPlayed: 5,
        cleanSolves: 3,
        cleanStreak: 3,
        recentClean: [false, false, true, true, true],
      },
    },
  };

  // Act: render unlocked HUD with 60% recent accuracy
  render(() => <LetterCoveApp initialActivity="dino" initialProgress={lowAcc} seed={7} />);
  const pill = screen.getByTestId("hud-level-pill");

  // Assert: caps filled dots below full target (2 of 3) until 75% accuracy gate is met
  assert(screen.queryByTestId("hud-lock-indicator") === null, "unexpected lock icon when unlocked");
  const allDots = Array.from(pill.querySelectorAll('[aria-hidden="true"] span'));
  assert(allDots.length === 3, `expected 3 streak dots, got ${allDots.length}`);
  const filledCount = allDots.filter((dot) => dot.className.includes("streakFilled")).length;
  assert(filledCount === 2, `expected 2 filled dots when accuracy < 75%, got ${filledCount}`);
});

await runTest("ParentModal_globalLockAndFormattedWeakKeys_displaysLockedAndReadableLabels", () => {
  // Arrange: globally locked progress with raw weak keys across rocket, patterns, and story_math
  const base = updateSettings(createProgress(1), { tierOverride: 3 });
  const seeded = {
    ...base,
    activities: {
      ...base.activities,
      rocket: {
        ...base.activities.rocket,
        items: { "10-4": { seen: 1, cleanSolves: 0, misses: 1, cleanStreak: 0, reviewAfterRound: 4, lastSeenRound: 1 } },
      },
      patterns: {
        ...base.activities.patterns,
        items: { "+5-number": { seen: 1, cleanSolves: 0, misses: 1, cleanStreak: 0, reviewAfterRound: 4, lastSeenRound: 1 } },
      },
      story_math: {
        ...base.activities.story_math,
        items: { "m-102": { seen: 1, cleanSolves: 0, misses: 1, cleanStreak: 0, reviewAfterRound: 4, lastSeenRound: 1 } },
      },
    },
  };
  render(() => <LetterCoveApp initialProgress={seeded} seed={2026} />);

  // Act: open Parent Settings
  fireEvent.click(screen.getByLabelText("Parent settings"));
  flush();

  // Assert: global lock shows Locked on rows and weak keys render as friendly human-readable labels
  assert(screen.getByTestId("mastery-row-safari").textContent?.includes("Locked"), "expected global Locked indicator");
  assert(screen.getByTestId("mastery-auto-safari").textContent?.trim() === "Global", "expected Global label when globally locked");
  assert((screen.getByTestId("mastery-auto-safari") as HTMLButtonElement).disabled, "expected Auto disabled under global lock");
  assert(screen.getByTestId("mastery-weak-rocket").textContent?.includes("4+?=10"), "expected formatted rocket label");
  assert(screen.getByTestId("mastery-weak-patterns").textContent?.includes("+5 #"), "expected formatted pattern label");
  assert(screen.getByTestId("mastery-weak-story_math").textContent?.includes("bug (+?)"), "expected formatted story_math label");
});

await runTest("ParentModal_whenMuted_showsMuteBannerAndRestoresFocusOnClose", () => {
  // Arrange: render home with settings button and sound muted
  const sound = new Sound({ assetBase: "." });
  sound.setSwitch("muted", true);
  render(() => <LetterCoveApp initialProgress={createProgress(1)} sound={sound} seed={5} />);
  const settingsBtn = screen.getByLabelText("Parent settings");
  settingsBtn.focus();

  // Act: open Parent Settings, unmute via All Sound chip, then close
  fireEvent.click(settingsBtn);
  flush();
  const sawMuteNote = screen.queryByTestId("parent-mute-note") !== null;
  const focusedDialog = document.activeElement === screen.getByTestId("parent-modal");
  fireEvent.click(screen.getByTestId("channel-muted"));
  flush();
  const noteCleared = screen.queryByTestId("parent-mute-note") === null;
  fireEvent.click(screen.getByTestId("parent-close-btn"));
  flush();

  // Assert: mute note reflected state, dialog took focus, and close restored opener focus
  assert(sawMuteNote && noteCleared, "expected mute note to show while muted and clear on unmute");
  assert(focusedDialog, "expected focus moved into ParentModal on open");
  assert(document.activeElement === settingsBtn, "expected focus restored to settings button on close");
});

await runTest("CountingBoard_retapCountedStar_speaksOriginalOrdinal", () => {
  // Arrange: start Counting at Tier 2 (guaranteed >= 4 stars) with Sound spy
  const sound = new Sound({ assetBase: "." });
  const spoken: number[] = [];
  sound.voice.say = (line) => {
    const part = line.parts[0] as { number?: number } | undefined;
    if (typeof part?.number === "number") spoken.push(part.number);
  };
  const countingT2 = updateSettings(createProgress(), { activityTierOverride: { activity: "counting", tier: 2 } });
  render(() => <LetterCoveApp initialActivity="counting" initialProgress={countingT2} sound={sound} seed={9} />);

  // Act: tap star 0, star 1, then re-tap star 0
  const stars = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-testid^="count-star-"]'));
  fireEvent.click(stars[0]);
  flush();
  fireEvent.click(stars[1]);
  flush();
  fireEvent.click(stars[0]);
  flush();

  // Assert: speaks 1, 2, then 1 (matching badge on re-tapped star)
  assert(stars[0].textContent?.trim() === "1", `expected badge 1, got '${stars[0].textContent}'`);
  assert(stars[1].textContent?.trim() === "2", `expected badge 2, got '${stars[1].textContent}'`);
  assert(spoken.join(",") === "1,2,1", `expected spoken 1,2,1, got ${spoken.join(",")}`);
});

await runTest("StoryMathBoard_animalTapsAndReplay_countsAcrossGroupsWithoutNestingButtons", () => {
  // Arrange: seed 1 at Tier 1 gives an addition story math problem with two tappable groups
  const sound = new Sound({ assetBase: "." });
  const spoken: number[] = [];
  let replayCalls = 0;
  sound.voice.say = (line) => {
    const part = line.parts[0] as { number?: number } | undefined;
    if (typeof part?.number === "number") spoken.push(part.number);
    else if (line.kind === "prompt") replayCalls++;
  };
  render(() => <LetterCoveApp initialActivity="story_math" initialProgress={createProgress(1)} sound={sound} seed={1} />);
  replayCalls = 0;

  // Act: tap every animal in group A and group B rapidly (without flushing between taps), then replay
  const groupA = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-testid^="story-math-a-"]'));
  const groupB = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-testid^="story-math-b-"]'));
  for (const btn of [...groupA, ...groupB]) {
    fireEvent.click(btn);
  }
  flush();
  fireEvent.click(screen.getByTestId("story-math-replay"));
  flush();

  // Assert: counts sequentially across both groups with reactive badges, no nested buttons, and replays prompt on text tap
  const total = groupA.length + groupB.length;
  assert(screen.getByTestId("story-math-card").tagName === "SECTION", "outer card must not be a button");
  assert(groupA[0].textContent?.trim() === "1", `expected badge 1, got '${groupA[0].textContent}'`);
  assert(groupB[0].textContent?.trim() === String(groupA.length + 1), `expected badge ${groupA.length + 1}, got '${groupB[0].textContent}'`);
  assert(spoken.join(",") === Array.from({ length: total }, (_, i) => i + 1).join(","), `got ${spoken.join(",")}`);
  assert(replayCalls === 1, `expected 1 replay call, got ${replayCalls}`);
});

await runTest("SpellBoard_tappingCurrentEmptySlot_speaksExpectedSound", () => {
  // Arrange: start Spell the Word with Sound spy
  const sound = new Sound({ assetBase: "." });
  const spokenSounds: string[] = [];
  sound.voice.say = (line) => {
    const part = line.parts[0] as { sound?: string } | undefined;
    if (typeof part?.sound === "string") spokenSounds.push(part.sound);
  };
  render(() => <LetterCoveApp initialActivity="spell" initialProgress={createProgress(1)} sound={sound} seed={42} />);
  spokenSounds.length = 0;

  // Act: tap active empty slot 0, then inactive future slot 1
  fireEvent.click(screen.getByTestId("spell-slot-0"));
  flush();
  fireEvent.click(screen.getByTestId("spell-slot-1"));
  flush();

  // Assert: only active slot speaks its sound nudge
  assert(spokenSounds.length === 1, `expected 1 sound nudge, got ${spokenSounds.length}`);
});

await runTest("ParentModal_tabAndEscape_trapsFocusAndClosesCleanly", () => {
  // Arrange: open standalone Parent Settings modal
  render(() => <LetterCoveApp initialProgress={createProgress(1)} seed={5} />);
  const settingsBtn = screen.getByLabelText("Parent settings");
  settingsBtn.focus();
  fireEvent.click(settingsBtn);
  flush();
  const dialog = screen.getByTestId("parent-modal");
  const focusables = Array.from(dialog.querySelectorAll<HTMLElement>("button:not(:disabled)"));
  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  // Act: wrap backward from dialog root, wrap forward from last button, then press Escape
  fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
  const wrappedBack = document.activeElement === last;
  fireEvent.keyDown(last, { key: "Tab" });
  const wrappedForward = document.activeElement === first;
  fireEvent.keyDown(first, { key: "Escape" });
  flush();

  // Assert: focus cycled within dialog and Escape closed modal restoring opener focus
  assert(wrappedBack && wrappedForward, "expected Tab and Shift+Tab to wrap within ParentModal");
  assert(screen.queryByTestId("parent-modal") === null, "expected Escape to close ParentModal");
  assert(document.activeElement === settingsBtn, "expected focus restored on Escape");
});

await runTest("StoryBoard_lineReadButton_speaksWholeLine", () => {
  // Arrange: start Story Spotter with Sound spy
  const sound = new Sound({ assetBase: "." });
  const spokenLines: string[] = [];
  sound.voice.say = (line) => {
    const part = line.parts[0] as { say?: string } | undefined;
    if (typeof part?.say === "string") spokenLines.push(part.say);
  };
  render(() => <LetterCoveApp initialActivity="story" initialProgress={createProgress(1)} sound={sound} seed={23} />);
  spokenLines.length = 0;

  // Act: tap the "Hear line 1" speaker button
  fireEvent.click(screen.getByTestId("story-line-play-0"));
  flush();

  // Assert: speaks the full first sentence joined with spaces
  assert(spokenLines.length === 1 && spokenLines[0].includes(" "), `expected whole line spoken, got ${JSON.stringify(spokenLines)}`);
});

function withFakeTimers(fn: (controls: { advanceTo: (ms: number) => void }) => void): void {
  const origSet = window.setTimeout;
  const origClear = window.clearTimeout;
  const pending = new Map<number, { at: number; cb: () => void }>();
  let now = 0;
  let nextId = 1;
  window.setTimeout = ((cb: TimerHandler, delay = 0) => {
    const id = nextId++;
    if (typeof cb === "function") pending.set(id, { at: now + Number(delay), cb: () => cb() });
    return id;
  }) as typeof window.setTimeout;
  window.clearTimeout = ((id?: number) => {
    if (id !== undefined) pending.delete(id);
  }) as typeof window.clearTimeout;
  try {
    fn({
      advanceTo: (ms: number) => {
        now = ms;
        const due = Array.from(pending.entries())
          .filter(([, entry]) => entry.at <= now)
          .sort((a, b) => a[1].at - b[1].at);
        for (const [id, entry] of due) {
          if (!pending.delete(id)) continue;
          entry.cb();
        }
        flush();
      },
    });
  } finally {
    window.setTimeout = origSet;
    window.clearTimeout = origClear;
  }
}

await runTest("SubtractionBoard_phases_showsAllFishThenLeapsToRemaining", () => {
  // Arrange: pick a Tier 1 subtraction round with at least one fish leaving
  const progress = createProgress(1);
  let seed = 1;
  let round = startActivity("subtraction", progress, seed).round;
  while (round.kind !== "subtraction" || round.takeAway === 0) {
    round = startActivity("subtraction", progress, ++seed).round;
  }
  const sound = new Sound({ assetBase: "." });
  let replays = 0;
  sound.voice.say = (line) => {
    if (line.kind === "prompt") replays++;
  };
  withFakeTimers(({ advanceTo }) => {
    render(() => <LetterCoveApp initialActivity="subtraction" initialProgress={progress} sound={sound} seed={seed} />);
    flush();
    replays = 0;
    const board = screen.getByTestId("board-subtraction");
    assert(board.getAttribute("data-phase") === "gather", "expected initial gather phase");
    const initialTotal =
      document.querySelectorAll('[data-testid^="raft-fish-"]').length +
      document.querySelectorAll('[data-testid^="raft-leaving-fish-"]').length;
    assert(initialTotal === round.startCount, `expected ${round.startCount} fish on raft, got ${initialTotal}`);
    assert(document.querySelectorAll('[data-testid^="splash-fish-"]').length === 0, "no splash duplicates before leap");

    // Act: step into leave, then ask, then trigger replay
    advanceTo(1850);
    assert(board.getAttribute("data-phase") === "leave", "expected leave phase during splash");
    advanceTo(5000);
    assert(board.getAttribute("data-phase") === "ask", "expected ask phase after leap");
    assert(document.querySelectorAll('[data-testid^="raft-fish-"]').length === round.remaining, "expected only remaining fish on raft");
    assert(document.querySelectorAll('[data-testid^="raft-leaving-fish-"]').length === 0, "expected leaving fish removed from raft");
    assert(document.querySelectorAll('[data-testid^="splash-fish-"]').length === round.takeAway, "expected departed fish in splash area");
    fireEvent.click(screen.getByTestId("subtraction-replay"));
    flush();

    // Assert: replay restarts gather phase and replays narration
    assert(board.getAttribute("data-phase") === "gather", "expected replay to restart gather phase");
    assert(replays === 1, `expected 1 replay call, got ${replays}`);
  });
});

await runTest("StoryMathBoard_additionAndSubtraction_animatesAndShowsMiniStrip", () => {
  // Arrange: locate deterministic addition (Tier 1) and subtraction (Tier 2+) story math seeds
  const findSeed = (wantSub: boolean) => {
    for (const tier of wantSub ? [2, 3, 4, 1] : [1, 2, 3]) {
      const progress = updateSettings(createProgress(), { activityTierOverride: { activity: "story_math", tier: tier as 1 | 2 | 3 | 4 | 5 } });
      for (let s = 1; s < 200; s++) {
        const r = startActivity("story_math", progress, s).round;
        if (r.kind === "story_math" && r.isSub === wantSub && !r.missingAddend && r.b > 0) return { seed: s, progress, round: r };
      }
    }
    throw new Error(`missing story_math seed for isSub=${wantSub}`);
  };
  const addCase = findSeed(false);
  const subCase = findSeed(true);

  withFakeTimers(({ advanceTo }) => {
    // Act + Assert (addition): first -> action -> merged with visible compact split strip
    render(() => <LetterCoveApp initialActivity="story_math" initialProgress={addCase.progress} seed={addCase.seed} />);
    flush();
    const addBoard = screen.getByTestId("board-story-math");
    assert(addBoard.getAttribute("data-phase") === "first", "expected initial first phase for addition");
    assert(screen.getByTestId("story-math-mini").getAttribute("data-visible") === null, "mini strip hidden before merge");
    advanceTo(1750);
    assert(addBoard.getAttribute("data-phase") === "action", "expected action phase for hopping-in group");
    advanceTo(6000);
    assert(addBoard.getAttribute("data-phase") === "merged", "expected merged phase for addition");
    assert(screen.getByTestId("story-math-mini").getAttribute("data-visible") === "true", "mini strip visible after merge");
    assert(document.querySelectorAll('[data-testid^="story-math-a-"]').length === addCase.round.a, "expected group A count");
    assert(document.querySelectorAll('[data-testid^="story-math-b-"]').length === addCase.round.b, "expected group B count");
    cleanup();

    // Act + Assert (subtraction): renders only `a` animals initially (not `a + b`), then `a - b` remaining
    render(() => <LetterCoveApp initialActivity="story_math" initialProgress={subCase.progress} seed={subCase.seed} />);
    flush();
    const subBoard = screen.getByTestId("board-story-math");
    const subStart =
      document.querySelectorAll('[data-testid^="story-math-a-"]').length +
      document.querySelectorAll('[data-testid^="story-math-leaving-"]').length;
    assert(subStart === subCase.round.a, `expected ${subCase.round.a} initial animals, got ${subStart}`);
    advanceTo(12000);
    assert(subBoard.getAttribute("data-phase") === "merged", "expected settled phase for subtraction");
    assert(document.querySelectorAll('[data-testid^="story-math-a-"]').length === subCase.round.answer, "expected remaining count");
    assert(document.querySelectorAll('[data-testid^="story-math-leaving-"]').length === 0, "expected leaving actors gone");
    assert(screen.getByTestId("story-math-mini").getAttribute("data-visible") === "true", "mini strip visible after subtraction");
  });
});
