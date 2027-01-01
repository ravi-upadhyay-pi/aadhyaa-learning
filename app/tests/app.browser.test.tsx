import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { assert } from "@aadhyaa/core";
import { App } from "@aadhyaa/app";
import type { SpeechRequest, TheaterAudioPort } from "@aadhyaa/storytime_ui";

class ControlledUnifiedAudio implements TheaterAudioPort {
  private pending: SpeechRequest | null = null;
  autoComplete = true;

  setEnabled(_enabled: boolean): void {}
  setMusicEnabled(_enabled: boolean): void {}
  loadManifest(): Promise<void> {
    return Promise.resolve();
  }
  stopSpeech(): void {
    this.pending = null;
  }
  pauseSpeech(): boolean {
    return true;
  }
  resumeSpeech(): boolean {
    return true;
  }
  getPlaybackTimeMs(): number {
    return 0;
  }
  startMusic(_trackRelPath: string): Promise<void> {
    return Promise.resolve();
  }
  stopMusic(): void {}
  speak(req: SpeechRequest): void {
    if (this.autoComplete) {
      req.onDone?.();
      return;
    }
    this.pending = req;
  }
  playOneShotClip(req: SpeechRequest): void {
    req.onDone?.();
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

const host = document.createElement("div");
host.style.width = "100vw";
host.style.height = "100vh";
document.body.appendChild(host);

try {
  localStorage.clear();
  const audio = new ControlledUnifiedAudio();
  render(
    () => (
      <App
        theaterAudio={audio}
        timing={{ autoAdvanceMs: 30, mutedBeatDwellMs: 30 }}
        seed={2026}
      />
    ),
    { container: host },
  );
  flush();

  // 1. Unified Home renders 4 flagship stories + 6 reading + 6 math with decoded artwork and zero overflow
  const taraCard = await waitFor(
    () => screen.queryByTestId("story-card-tara_monsoon"),
    "tara_monsoon card on unified Home",
  );
  await waitForImages(host);
  assert(host.querySelectorAll('[data-testid^="story-card-"]').length === 4, "expected 4 story cards");
  assert(host.querySelectorAll('[data-testid^="activity-"]').length === 12, "expected 12 activity cards");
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

  // 2. Open Tara story -> advance to next scene -> exit via toddler-safe 2-tap guard
  fireEvent.click(taraCard);
  flush();
  await waitFor(() => screen.queryByTestId("theater-play"), "theater-play stage");
  await waitForImages(host);
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  await waitFor(
    () => (screen.getByTestId("cinema-stage").getAttribute("data-scene-id") === "s2" ? true : null),
    "scene s2",
  );
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();
  await waitFor(() => screen.queryByTestId("unified-home"), "return to unified Home from story");

  // 3. Open Letter Cove game -> verify decoded images & solve Dino Compare -> return Home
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

  // 4. Open Parent Settings -> verify Cove + Storytime stats -> close
  fireEvent.click(screen.getByTestId("home-settings-btn"));
  flush();
  assert(screen.getByRole("dialog", { name: "Parent Settings" }) !== null, "missing Parent Settings dialog");
  assert(screen.getByTestId("stat-storytime-stars").textContent?.includes("0/4"), "expected 0/4 storybooks");
  fireEvent.click(screen.getByTestId("parent-close-btn"));
  flush();
  assert(screen.queryByRole("dialog", { name: "Parent Settings" }) === null, "Parent Settings failed to close");

  // 5. Verify all three namespaced asset mounts respond HTTP 200
  for (const assetUrl of ["./cove/audio/phonemes.json", "./stories/audio/manifest.json", "./tts/paradee.mjs"]) {
    assert((await fetch(assetUrl)).ok, `expected ${assetUrl} HTTP 200`);
  }
  assert(failedFetches.length === 0, `unexpected HTTP errors:\n${failedFetches.join("\n")}`);
  assert(errors.length === 0, `unexpected console/runtime errors:\n${errors.join("\n")}`);
} finally {
  window.fetch = origFetch;
  console.error = origConsoleError;
  cleanup();
  host.remove();
}
