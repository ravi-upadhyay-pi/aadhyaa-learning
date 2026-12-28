import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { assert, runTest as runCoreTest } from "@aadhyaa/core";
import { LetterCoveApp, Sound } from "@aadhyaa/letter_cove_ui";
import { ACTIVITIES } from "../engine/curriculum";
import { createProgress } from "../engine/session";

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

  // Act: update difficulty and trigger two-tap reset
  fireEvent.click(screen.getByTestId("diff-2"));
  flush();
  assert(screen.getByTestId("diff-2").getAttribute("aria-pressed") === "true", "difficulty did not update");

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
  render(() => <LetterCoveApp sound={sharedSound} seed={12} />);
  flush();
  cleanup();

  // Assert: stops voice & ambience without calling dispose() on shared sound
  assert(disposed === 0, `expected 0 dispose calls on shared sound, got ${disposed}`);
  assert(voiceStops >= 1, "expected voice.stop() on unmount");
  assert(ambienceStops >= 1, "expected ambience.stop() on unmount");
});
