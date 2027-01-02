import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { assert } from "@aadhyaa/core";
import {
  MIN_SCENE_COUNT,
  RESPONSIVE_WIDTHS,
  TheaterApp,
  responsiveImageRel,
  type FoleyKind,
  type SpeechRequest,
  type StoryCatalog,
  type StoryDef,
  type TheaterAudioPort,
} from "@aadhyaa/storytime_ui";

class ControlledBrowserAudio implements TheaterAudioPort {
  private pending: SpeechRequest | null = null;
  stopSpeechCalls = 0;
  foley: FoleyKind[] = [];
  musicTrack: string | null = null;

  setEnabled(): void {}
  setMusicEnabled(): void {}
  loadManifest(): Promise<void> { return Promise.resolve(); }
  stopSpeech(): void {
    this.stopSpeechCalls++;
    this.pending = null;
  }
  pauseSpeech(): boolean { return true; }
  resumeSpeech(): boolean { return true; }
  getPlaybackTimeMs(): number { return 0; }
  startMusic(trackRelPath: string): Promise<void> {
    this.musicTrack = trackRelPath;
    return Promise.resolve();
  }
  stopMusic(): void { this.musicTrack = null; }
  speak(req: SpeechRequest): void { this.pending = req; }
  playOneShotClip(req: SpeechRequest): void { req.onDone?.(); }
  playFoley(kind: FoleyKind): void { this.foley.push(kind); }
  finishSpeaking(): void {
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
          if (img.complete) { resolve(); return; }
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
  const catalog = (await (await fetch("./stories/catalog.json")).json()) as StoryCatalog;
  assert(catalog.stories.length === 4, `expected 4 stories, got ${catalog.stories.length}`);
  assert((await fetch("./audio/manifest.json")).ok, "audio/manifest.json failed");
  const checked = new Set<string>();
  const checkOk = async (rel: string): Promise<void> => {
    if (checked.has(rel)) return;
    checked.add(rel);
    assert((await fetch(`./${rel}`)).ok, `missing asset ${rel}`);
  };
  for (const item of catalog.stories) {
    for (const w of RESPONSIVE_WIDTHS) await checkOk(responsiveImageRel(item.cover_base, w));
    const story = (await (await fetch(`./stories/${item.id}.json`)).json()) as StoryDef;
    assert(story.scenes.length >= MIN_SCENE_COUNT, `${item.id}: < ${MIN_SCENE_COUNT} scenes`);
    await checkOk(story.music_track);
    for (const scene of story.scenes) {
      for (const w of RESPONSIVE_WIDTHS) await checkOk(responsiveImageRel(scene.bg, w));
      for (const actor of scene.actors ?? []) {
        await checkOk(actor.sprite);
        for (const frame of actor.frames ?? []) await checkOk(frame.sprite);
      }
    }
  }

  const audio = new ControlledBrowserAudio();
  render(() => <TheaterApp audio={audio} assetBase="." timing={{ autoAdvanceMs: 60 }} />, { container: host });
  const ramCard = await waitFor(() => screen.queryByTestId("story-card-ram_hanuman"), "ram_hanuman card");
  await waitForImages(host);
  assert(host.querySelectorAll('[data-testid^="story-card-"]').length === 4, "expected 4 shelf cards");

  fireEvent.click(ramCard);
  flush();
  await waitFor(() => screen.queryByTestId("cinema-stage"), "cinema stage");
  await waitForImages(screen.getByTestId("cinema-stage"));
  assert(screen.queryByTestId("story-ribbon") === null, "expected NO bottom subtitle bar");
  assert(screen.getByTestId("scene-progress") !== null, "expected scene progress bar");

  // Play/pause & word mode toggle
  fireEvent.click(screen.getByTestId("play-pause-btn"));
  flush();
  assert(screen.getByTestId("cinema-stage").getAttribute("data-paused") === "true", "expected paused");
  fireEvent.click(screen.getByTestId("play-pause-btn"));
  flush();
  fireEvent.click(screen.getByTestId("word-mode-toggle"));
  flush();

  // Next scene
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  await waitFor(
    () => (screen.getByTestId("cinema-stage").getAttribute("data-scene-id") === "s2" ? true : null),
    "scene s2",
  );

  assert(failedFetches.length === 0, `unexpected HTTP errors:\n${failedFetches.join("\n")}`);
  assert(errors.length === 0, `unexpected console errors:\n${errors.join("\n")}`);
} finally {
  window.fetch = origFetch;
  console.error = origConsoleError;
  cleanup();
  host.remove();
}
