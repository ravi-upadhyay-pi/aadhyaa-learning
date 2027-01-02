import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { assert } from "@aadhyaa/core";
import { LetterCoveApp, ACTIVITIES, createProgress, updateSettings } from "@aadhyaa/letter_cove_ui";

async function waitForImages(root: ParentNode): Promise<void> {
  const images = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
        }),
    ),
  );
}

function createViewportHost(): HTMLDivElement {
  const host = document.createElement("div");
  host.style.width = "100vw";
  host.style.height = "100vh";
  document.body.appendChild(host);
  return host;
}

const host = createViewportHost();
try {
  // Arrange: render full LetterCoveApp in real browser viewport
  render(() => <LetterCoveApp assetBase="." seed={2026} />, { container: host });
  flush();
  await waitForImages(host);

  // Assert: Home artwork decodes and registered activity cards have generous boxes and high artwork fill
  for (const img of Array.from(host.querySelectorAll("img"))) {
    assert(img.naturalWidth > 0, `home image failed to decode: ${img.getAttribute("src")}`);
  }
  const cards = Array.from(host.querySelectorAll<HTMLButtonElement>('[data-testid^="activity-"]'));
  assert(cards.length === ACTIVITIES.length, `expected ${ACTIVITIES.length} home cards, got ${cards.length}`);
  for (const card of cards) {
    const rect = card.getBoundingClientRect();
    assert(rect.width >= 60 && rect.height >= 60, `card ${card.dataset.testid} too small: ${rect.width}x${rect.height}`);
    const img = card.querySelector("img");
    assert(img !== null && img.naturalWidth > 0, `card ${card.dataset.testid} image failed to decode`);
    const frameRect = img.parentElement!.getBoundingClientRect();
    const imgRect = img.getBoundingClientRect();
    const fillRatio = Math.max(imgRect.width / frameRect.width, imgRect.height / frameRect.height);
    assert(fillRatio >= 0.85, `card ${card.dataset.testid} image fill ${fillRatio.toFixed(2)} < 0.85`);
  }

  // Act + Assert: Parent Modal opens and closes cleanly on Home
  fireEvent.click(screen.getByLabelText("Parent settings"));
  flush();
  assert(screen.getByRole("dialog", { name: "Parent Settings" }) !== null, "Parent Settings dialog missing");
  fireEvent.click(screen.getByTestId("parent-close-btn"));
  flush();
  assert(screen.queryByRole("dialog", { name: "Parent Settings" }) === null, "Parent Settings failed to close");

  // Act + Assert: Spell the Word retains tiles on wrong taps and solves cleanly
  fireEvent.click(screen.getByTestId("activity-spell"));
  flush();
  await waitForImages(host);
  assert(screen.queryByLabelText("Parent settings") === null, "settings gear visible during gameplay");
  const spellHeaderBtns = host.querySelector("header")!.querySelectorAll("button, a");
  assert(spellHeaderBtns.length === 2, `expected 2 gameplay HUD buttons, got ${spellHeaderBtns.length}`);
  const initialSpellTiles = Array.from(host.querySelectorAll<HTMLButtonElement>('[data-testid^="spell-tile-"]'));
  const wrongTile = initialSpellTiles.find((el) => el.getAttribute("data-correct") !== "true");
  assert(wrongTile !== undefined, "missing wrong distractor tile");
  fireEvent.click(wrongTile);
  flush();
  const afterWrongTiles = Array.from(host.querySelectorAll<HTMLButtonElement>('[data-testid^="spell-tile-"]'));
  assert(afterWrongTiles.length === initialSpellTiles.length, "wrong tap hid a spell tile");
  assert(afterWrongTiles.every((el) => !el.disabled), "wrong tap disabled an untapped spell tile");
  const slotCount = host.querySelectorAll('[data-testid^="spell-slot-"]').length;
  for (let i = 0; i < slotCount; i++) {
    const rightTile = host.querySelector<HTMLButtonElement>('[data-testid^="spell-tile-"][data-correct="true"]');
    assert(rightTile !== null, `missing correct spell tile at step ${i}`);
    fireEvent.click(rightTile);
    flush();
  }
  const solvedSlots = host.querySelectorAll('[data-testid^="spell-slot-"][data-slot-state="solved"]');
  assert(solvedSlots.length === slotCount, `expected ${slotCount} solved slots, got ${solvedSlots.length}`);

  // Act + Assert: Return home and play Story Spotter through scene selection
  fireEvent.click(screen.getByTestId("cove-home-btn"));
  flush();
  fireEvent.click(screen.getByTestId("activity-story"));
  flush();
  assert(screen.getByTestId("story-parchment") !== null, "missing story parchment");
  assert(host.querySelectorAll('[data-testid^="story-target-"]').length >= 1, "missing golden target chips");
  const storyTargets = Array.from(host.querySelectorAll<HTMLButtonElement>('[data-testid^="story-word-"][data-target="true"]'));
  for (const btn of storyTargets) {
    fireEvent.click(btn);
    flush();
  }
  await waitForImages(host);
  assert(screen.getByTestId("story-scene-stage") !== null, "story did not advance to scene step");
  const rightScene = host.querySelector<HTMLButtonElement>('[data-testid^="story-scene-"][data-correct="true"]');
  assert(rightScene !== null, "missing right story scene");
  fireEvent.click(rightScene);
  flush();
  assert(rightScene.getAttribute("data-state") === "solved", "story scene did not mark solved");

  // Act + Assert: Return home and verify generous Dino Compare trays and solve state
  fireEvent.click(screen.getByTestId("cove-home-btn"));
  flush();
  fireEvent.click(screen.getByTestId("activity-dino"));
  flush();
  await waitForImages(host);
  const leftTray = screen.getByTestId("dino-tray-left");
  const rightTray = screen.getByTestId("dino-tray-right");
  assert(leftTray.getBoundingClientRect().height >= 150, `left dino tray too short: ${leftTray.getBoundingClientRect().height}`);
  assert(rightTray.getBoundingClientRect().height >= 150, `right dino tray too short: ${rightTray.getBoundingClientRect().height}`);
  const winningTray = host.querySelector<HTMLButtonElement>('[data-testid^="dino-tray-"][data-correct="true"]');
  assert(winningTray !== null, "missing winning dino tray");
  fireEvent.click(winningTray);
  flush();
  assert(winningTray.getAttribute("data-state") === "solved", "dino tray did not enter solved state");

  // Act + Assert: Tier 5 boards fit cleanly in viewport without horizontal or vertical overflow
  for (const activityMeta of ACTIVITIES) {
    const activityId = activityMeta.id;
    cleanup();
    const tierHost = createViewportHost();
    try {
      const progress = updateSettings(createProgress(), {
        activityTierOverride: { activity: activityId, tier: 5 },
      });
      const seed = activityId === "story_math" ? 3633418778 : 4242;
      render(() => <LetterCoveApp initialActivity={activityId} initialProgress={progress} seed={seed} assetBase="." />, {
        container: tierHost,
      });
      flush();
      await waitForImages(tierHost);
      assert(screen.getByTestId("hud-level-pill").getAttribute("data-level") === "5", `expected T5 pill on ${activityId}`);
      for (const [w, h] of [[1024, 768], [768, 1024], [1280, 800]] as const) {
        tierHost.style.width = `${w}px`;
        tierHost.style.height = `${h}px`;
        const stage = screen.getByTestId("cove-play");
        assert(
          stage.scrollWidth <= stage.clientWidth + 1,
          `horizontal overflow on T5 ${activityId} at ${w}x${h}: ${stage.scrollWidth} > ${stage.clientWidth}`,
        );
        assert(
          stage.scrollHeight <= stage.clientHeight + 1,
          `vertical overflow on T5 ${activityId} at ${w}x${h}: ${stage.scrollHeight} > ${stage.clientHeight}`,
        );
        const choices = Array.from(
          tierHost.querySelectorAll<HTMLElement>(
            '[data-testid*="choice-"], [data-testid^="dino-tray-"], [data-testid^="spell-tile-"], [data-testid^="story-word-"]',
          ),
        );
        for (const choice of choices) {
          const rect = choice.getBoundingClientRect();
          assert(
            rect.left >= -1 && rect.right <= w + 1 && rect.top >= -1 && rect.bottom <= h + 1,
            `choice ${choice.dataset.testid} clipped on T5 ${activityId} at ${w}x${h}: (${rect.left.toFixed(0)},${rect.top.toFixed(0)},${rect.right.toFixed(0)},${rect.bottom.toFixed(0)})`,
          );
        }
      }
    } finally {
      cleanup();
      tierHost.remove();
    }
  }
} finally {
  cleanup();
  host.remove();
}
