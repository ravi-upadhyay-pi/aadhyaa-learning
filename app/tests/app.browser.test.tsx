import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { assert } from "@aadhyaa/core";
import { App } from "@aadhyaa/app";
import type { SpeechRequest, TheaterAudioPort } from "@aadhyaa/storytime_ui";

class ControlledUnifiedAudio implements TheaterAudioPort {
  private pending: SpeechRequest | null = null;
  autoComplete = true;

  setEnabled(_enabled: boolean): void {}
  loadManifest(): Promise<void> {
    return Promise.resolve();
  }
  stopSpeech(): void {
    this.pending = null;
  }
  speak(req: SpeechRequest): void {
    if (this.autoComplete) {
      req.onDone?.();
      return;
    }
    this.pending = req;
  }
  playFoley(): void {}
  finish(): void {
    const active = this.pending;
    this.pending = null;
    active?.onDone?.();
    flush();
  }
}

async function waitFor<T>(fn: () => T | null | undefined, label: string): Promise<T> {
  for (let i = 0; i < 80; i++) {
    const value = fn();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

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
  for (const img of images) {
    assert(img.naturalWidth > 0, `image failed to decode: ${img.getAttribute("src")}`);
  }
}

function createViewportHost(): HTMLDivElement {
  const host = document.createElement("div");
  host.style.width = "100vw";
  host.style.height = "100vh";
  document.body.appendChild(host);
  return host;
}

const errors: string[] = [];
const failedFetches: string[] = [];
const origFetch = window.fetch.bind(window);
const origConsoleError = console.error.bind(console);

addEventListener("error", (event) => errors.push(String(event.error ?? event.message)));
addEventListener("unhandledrejection", (event) => errors.push(String(event.reason)));
console.error = (...args: unknown[]) => {
  errors.push(args.map(String).join(" "));
  origConsoleError(...args);
};
window.fetch = async (input, init) => {
  const resp = await origFetch(input, init);
  if (!resp.ok) failedFetches.push(`${resp.status} ${String(input)}`);
  return resp;
};

const host = createViewportHost();
try {
  localStorage.clear();
  const audio = new ControlledUnifiedAudio();
  render(() => (
    <App
      theaterAudio={audio}
      timing={{ autoAdvanceMs: 30, mutedBeatDwellMs: 30 }}
      seed={2026}
    />
  ), { container: host });
  flush();

  // 1. Unified Home renders all 8 stories + 6 reading + 6 math with decoded artwork and zero horizontal overflow
  const miloCard = await waitFor(
    () => screen.queryByTestId("story-card-milo_tiger"),
    "milo_tiger story card on unified Home",
  );
  await waitForImages(host);
  const storyCards = host.querySelectorAll('[data-testid^="story-card-"]');
  const activityCards = host.querySelectorAll('[data-testid^="activity-"]');
  assert(storyCards.length === 8, `expected 8 story cards, got ${storyCards.length}`);
  assert(activityCards.length === 12, `expected 12 activity cards, got ${activityCards.length}`);
  assert(
    host.scrollWidth <= host.clientWidth + 1,
    `horizontal overflow on unified Home: ${host.scrollWidth} > ${host.clientWidth}`,
  );
  for (const [w, h] of [[1024, 768], [768, 1024], [1280, 800]] as const) {
    host.style.width = `${w}px`;
    host.style.height = `${h}px`;
    const sections = host.querySelector("main")!;
    assert(
      sections.scrollWidth <= sections.clientWidth + 1,
      `horizontal overflow at ${w}x${h}: ${sections.scrollWidth} > ${sections.clientWidth}`,
    );
  }
  host.style.width = "100vw";
  host.style.height = "100vh";

  // 2. Open Story -> play a beat -> return cleanly to unified Home
  fireEvent.click(miloCard);
  flush();
  await waitFor(() => screen.queryByTestId("theater-play"), "theater-play stage");
  const nextBtn = await waitFor(() => screen.queryByTestId("next-btn"), "beat 1 next-btn");
  await waitForImages(host);
  fireEvent.click(nextBtn);
  flush();
  await waitFor(
    () => (screen.queryByTestId("word-pop")?.textContent?.includes("MELONS!") ? true : null),
    "beat 2 MELONS! WordPop",
  );
  fireEvent.click(screen.getByTestId("home-btn"));
  flush();
  await waitFor(() => screen.queryByTestId("unified-home"), "return to unified Home from story");

  // 3. Open Letter Cove game -> verify decoded images & solve Dino Compare -> return to unified Home
  fireEvent.click(screen.getByTestId("activity-dino"));
  flush();
  await waitFor(() => screen.queryByTestId("board-dino"), "board-dino");
  await waitForImages(host);
  const winningTray = host.querySelector<HTMLButtonElement>('[data-testid^="dino-tray-"][data-correct="true"]');
  assert(winningTray !== null, "expected winning dino tray");
  fireEvent.click(winningTray);
  flush();
  assert(winningTray.getAttribute("data-state") === "solved", "expected dino tray solved");
  fireEvent.click(screen.getByTestId("cove-home-btn"));
  flush();
  await waitFor(() => screen.queryByTestId("unified-home"), "return to unified Home from game");

  // 4. Open unified Parent Settings -> verify Cove + Storytime stats & mastery grid -> close
  assert(screen.getByTestId("level-badge-dino").textContent?.includes("Lv"), "expected Lv badge on played dino card");
  fireEvent.click(screen.getByTestId("home-settings-btn"));
  flush();
  assert(screen.getByRole("dialog", { name: "Parent Settings" }) !== null, "missing Parent Settings dialog");
  assert(screen.getByTestId("stat-stars").textContent?.includes("1"), "expected 1 earned game star");
  assert(screen.getByTestId("stat-storytime-stars").textContent?.includes("0/8"), "expected 0/8 storybooks");
  assert(host.querySelectorAll('[data-testid^="mastery-row-"]').length === 12, "expected 12 mastery rows");
  fireEvent.click(screen.getByTestId("parent-close-btn"));
  flush();
  assert(screen.queryByRole("dialog", { name: "Parent Settings" }) === null, "Parent Settings failed to close");

  // 5. Verify all three namespaced asset mounts (./cove/, ./stories/, ./tts/) respond HTTP 200
  for (const assetUrl of [
    "./cove/audio/phonemes.json",
    "./stories/audio/manifest.json",
    "./tts/paradee.mjs",
  ]) {
    const resp = await fetch(assetUrl);
    assert(resp.ok, `expected ${assetUrl} HTTP 200, got ${resp.status}`);
  }

  assert(failedFetches.length === 0, `unexpected HTTP errors:\n${failedFetches.join("\n")}`);
  assert(errors.length === 0, `unexpected console/runtime errors:\n${errors.join("\n")}`);
} finally {
  window.fetch = origFetch;
  console.error = origConsoleError;
  cleanup();
  host.remove();
}
