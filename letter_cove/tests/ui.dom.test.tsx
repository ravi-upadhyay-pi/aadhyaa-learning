import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { assert, runTest as runCoreTest } from "@aadhyaa/core";
import { LetterCoveApp, Sound } from "@aadhyaa/letter_cove_ui";
import { ACTIVITIES } from "../engine/curriculum";
import { createProgress, updateSettings } from "../engine/session";

const runTest = (name: string, body: () => void): Promise<void> => runCoreTest(name, body, cleanup);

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

  // Assert: advances to scene step with 3 scene cards and solves on right pick
  assert(screen.getByTestId("story-scene-stage") !== null, "expected scene selection stage");
  const scenes = document.querySelectorAll('button[data-testid^="story-scene-"]');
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

await runTest("AdaptiveBoards_scaffoldingModes_renderWithoutSpoilers", () => {
  // Heart T4 cloze hides answer until banner tap
  const heartT4 = updateSettings(createProgress(), { activityTierOverride: { activity: "heart", tier: 4 } });
  render(() => <LetterCoveApp initialActivity="heart" initialProgress={heartT4} seed={11} />);
  assert(screen.getByTestId("heart-banner").getAttribute("data-banner-mode") === "cloze", "expected cloze banner");
  fireEvent.click(screen.getByTestId("heart-banner"));
  flush();
  assert(screen.getByTestId("heart-banner").getAttribute("data-banner-mode") === "revealed", "expected tap reveal");
  cleanup();

  // Decode T5 starts compact and expands on Miss 1
  const decodeT5 = updateSettings(createProgress(), { activityTierOverride: { activity: "decode", tier: 5 } });
  render(() => <LetterCoveApp initialActivity="decode" initialProgress={decodeT5} seed={13} />);
  assert(screen.getByTestId("decode-compact-word") !== null, "expected compact-print chip at T5");
  const wrongPic = document.querySelector<HTMLButtonElement>('[data-testid^="decode-choice-"]:not([data-correct="true"])')!;
  fireEvent.click(wrongPic);
  flush();
  assert(screen.queryByTestId("decode-compact-word") === null, "expected compact chip expanded on Miss 1");
  cleanup();

  // Dino T3 starts level (0 deg) until Miss 1
  const dinoT3 = updateSettings(createProgress(), { activityTierOverride: { activity: "dino", tier: 3 } });
  render(() => <LetterCoveApp initialActivity="dino" initialProgress={dinoT3} seed={17} />);
  assert(screen.getByTestId("dino-seesaw").getAttribute("data-tilt") === "0", "expected level seesaw at T3");
  const wrongTray = document.querySelector<HTMLButtonElement>('[data-testid^="dino-tray-"]:not([data-correct="true"])')!;
  fireEvent.click(wrongTray);
  flush();
  assert(screen.getByTestId("dino-seesaw").getAttribute("data-tilt") !== "0", "expected tilt after Miss 1");
  cleanup();

  // Subtraction T2 zero case shows "Empty raft!" instead of "0 left!"
  const subT2 = updateSettings(createProgress(), { activityTierOverride: { activity: "subtraction", tier: 2 } });
  for (let seed = 1; seed < 40; seed++) {
    render(() => <LetterCoveApp initialActivity="subtraction" initialProgress={subT2} seed={seed} />);
    const empty = screen.queryByTestId("raft-empty");
    if (empty) {
      assert(empty.textContent?.includes("Empty raft!"), `expected 'Empty raft!', got '${empty.textContent}'`);
      cleanup();
      break;
    }
    cleanup();
  }

  // Story golden hint pulses unspotted targets after tapping Barnaby Help
  render(() => <LetterCoveApp initialActivity="story" initialProgress={createProgress(1)} seed={23} />);
  assert(document.querySelector('[data-hint="true"]') === null, "unexpected hint before help");
  fireEvent.click(screen.getByTestId("barnaby-helper"));
  flush();
  assert(document.querySelector('[data-hint="true"]') !== null, "expected golden hint pulse after help");
});
