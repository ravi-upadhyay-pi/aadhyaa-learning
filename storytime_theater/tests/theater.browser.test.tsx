import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { assert } from "@aadhyaa/core";
import {
  TheaterApp,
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
  autoComplete = false;

  setEnabled(_enabled: boolean): void {}
  setMusicEnabled(_enabled: boolean): void {}
  loadManifest(): Promise<void> {
    return Promise.resolve();
  }
  stopSpeech(): void {
    this.stopSpeechCalls++;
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
  startMusic(trackRelPath: string): Promise<void> {
    this.musicTrack = trackRelPath;
    return Promise.resolve();
  }
  stopMusic(): void {
    this.musicTrack = null;
  }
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
  playFoley(kind: FoleyKind): void {
    this.foley.push(kind);
  }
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

async function waitForDecodedImages(root: ParentNode, minWidth = 1280): Promise<void> {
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
    if (!img.getAttribute("src")?.includes("barnaby")) {
      assert(
        img.naturalWidth >= minWidth,
        `expected ${img.getAttribute("src")} naturalWidth >= ${minWidth}, got ${img.naturalWidth}`,
      );
    }
  }
}

function assertVisibleButtonTargets(root: HTMLElement, width: number, height: number, label: string): void {
  const rootRect = root.getBoundingClientRect();
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>("button"));
  for (const btn of buttons) {
    const style = window.getComputedStyle(btn);
    if (style.display === "none" || style.visibility === "hidden") continue;
    const rect = btn.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    assert(
      rect.width >= 44 && rect.height >= 44,
      `${label}: button ${btn.dataset.testid ?? btn.getAttribute("aria-label")} too small (${Math.round(rect.width)}x${Math.round(rect.height)})`,
    );
    const left = rect.left - rootRect.left;
    const right = rect.right - rootRect.left;
    const top = rect.top - rootRect.top;
    const bottom = rect.bottom - rootRect.top;
    assert(
      left >= -1 && right <= width + 1 && top >= -1 && bottom <= height + 1,
      `${label}: button ${btn.dataset.testid ?? btn.getAttribute("aria-label")} clipped (${left},${top},${right},${bottom})`,
    );
  }
}

function assertLayoutAtSize(root: HTMLElement, width: number, height: number): void {
  const prevPos = root.style.position;
  const prevW = root.style.width;
  const prevH = root.style.height;
  root.style.position = "relative";
  root.style.width = `${width}px`;
  root.style.height = `${height}px`;
  try {
    const rootRect = root.getBoundingClientRect();
    assert(
      root.scrollWidth <= width + 1 && root.scrollHeight <= height + 1,
      `overflow at ${width}x${height}: ${root.scrollWidth}x${root.scrollHeight}`,
    );
    const topHud = screen.getByTestId("top-chrome").getBoundingClientRect();
    const ribbon = screen.getByTestId("story-ribbon").getBoundingClientRect();
    const dock = screen.getByTestId("bottom-dock").getBoundingClientRect();
    assert(
      dock.height <= 195,
      `bottom dock too tall at ${width}x${height}: ${Math.round(dock.height)}px > 195px`,
    );
    assert(
      ribbon.top > topHud.bottom + 40,
      `ribbon overlaps topHud at ${width}x${height}: ribbon.top=${ribbon.top}, topHud.bottom=${topHud.bottom}`,
    );
    const hotspots = Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-testid^="hotspot-"]'));
    for (const hs of hotspots) {
      const rect = hs.getBoundingClientRect();
      assert(
        rect.bottom <= ribbon.top + 4,
        `hotspot ${hs.dataset.testid} overlaps ribbon at ${width}x${height}: ${rect.bottom - rootRect.top} > ${ribbon.top - rootRect.top}`,
      );
    }
    assertVisibleButtonTargets(root, width, height, `${width}x${height}`);
  } finally {
    root.style.position = prevPos;
    root.style.width = prevW;
    root.style.height = prevH;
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
  // 1. Verify HTTP 200 for catalog, manifest, all 4 covers, all 24 scenes, and all 4 music tracks
  const catalogResp = await fetch("./stories/catalog.json");
  assert(catalogResp.ok, "catalog.json failed");
  const catalog = (await catalogResp.json()) as StoryCatalog;
  assert(catalog.stories.length === 4, `expected 4 flagship stories, got ${catalog.stories.length}`);
  const manifestResp = await fetch("./audio/manifest.json");
  assert(manifestResp.ok, "audio/manifest.json failed");
  for (const item of catalog.stories) {
    assert((await fetch(`./${item.cover_image}`)).ok, `missing cover ${item.cover_image}`);
    const story = (await (await fetch(`./stories/${item.id}.json`)).json()) as StoryDef;
    assert((await fetch(`./${story.music_track}`)).ok, `missing music ${story.music_track}`);
    for (const scene of story.scenes) {
      assert((await fetch(`./${scene.image}`)).ok, `missing scene ${scene.image}`);
    }
  }

  // 2. Render shelf, verify all 4 covers decode >= 1280px wide
  const audio = new ControlledBrowserAudio();
  render(
    () => <TheaterApp audio={audio} assetBase="." timing={{ autoAdvanceMs: 60 }} />,
    { container: host },
  );
  const taraCard = await waitFor(() => screen.queryByTestId("story-card-tara_monsoon"), "tara card");
  await waitForDecodedImages(host, 1280);
  assert(host.querySelectorAll('[data-testid^="story-card-"]').length === 4, "expected 4 shelf cards");

  // 3. Open Tara story, verify stage decode, non-blocking hotspot tap, play/pause, scene dot, and collisions
  fireEvent.click(taraCard);
  flush();
  await waitFor(() => screen.queryByTestId("cinema-stage"), "cinema stage");
  await waitForDecodedImages(host.querySelector('[data-testid="cinema-stage"]')!, 1280);
  assert(audio.musicTrack === "audio/music/tara_monsoon.mp3", "expected tara music started");
  const stopsBefore = audio.stopSpeechCalls;
  fireEvent.click(screen.getByTestId("hotspot-mango_leaf"));
  flush();
  assert(audio.stopSpeechCalls === stopsBefore, "hotspot tap stopped narration");
  assert(audio.foley.includes("waterRipple"), "expected waterRipple foley");

  // 4. Programmatic layout check at desktop and tablet dimensions (with root temporarily sized)
  const playRoot = screen.getByTestId("theater-play");
  for (const [w, h] of [[1280, 800], [1024, 768]] as const) {
    await new Promise((r) => setTimeout(r, 30));
    assertLayoutAtSize(playRoot, w, h);
  }

  // 5. Exercise Play/Pause, Scene Dots seek, auto-advance to Finale, and Next Story transition
  assert(screen.getAllByTestId("scene-dot-0").length === 1, "expected exactly one scene-dot-0 node");
  fireEvent.click(screen.getByTestId("play-pause-btn"));
  flush();
  assert(screen.getByTestId("cinema-stage").getAttribute("data-paused") === "true", "expected paused");
  fireEvent.click(screen.getByTestId("play-pause-btn"));
  flush();
  fireEvent.click(screen.getByTestId("scene-dot-5"));
  flush();
  await waitFor(
    () => (screen.getByTestId("cinema-stage").getAttribute("data-scene-id") === "s6" ? true : null),
    "scene s6",
  );
  audio.finishSpeaking();
  await waitFor(() => screen.queryByTestId("story-finale"), "story finale via auto-advance");
  assert(screen.getByTestId("finale-wonders").textContent?.includes("1 / 18"), "expected 1 / 18 wonders");
  fireEvent.click(screen.getByTestId("finale-next-story-btn"));
  flush();
  await waitFor(
    () => (audio.musicTrack === "audio/music/bram_kite.mp3" ? true : null),
    "transition to bram_kite music",
  );

  assert(failedFetches.length === 0, `unexpected HTTP errors:\n${failedFetches.join("\n")}`);
  assert(errors.length === 0, `unexpected console errors:\n${errors.join("\n")}`);
} finally {
  window.fetch = origFetch;
  console.error = origConsoleError;
  cleanup();
  host.remove();
}
