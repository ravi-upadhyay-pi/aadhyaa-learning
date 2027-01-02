import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { assert, runTest as runCoreTest } from "@aadhyaa/core";
import {
  TheaterApp,
  type FoleyKind,
  type SpeechRequest,
  type StoryCatalog,
  type StoryDef,
  type TheaterAudioPort,
} from "@aadhyaa/storytime_ui";

class FakeTheaterAudio implements TheaterAudioPort {
  spoken: SpeechRequest[] = [];
  oneShots: SpeechRequest[] = [];
  foley: FoleyKind[] = [];
  musicTracks: string[] = [];
  stopMusicCalls = 0;
  stopSpeechCalls = 0;
  playbackMs = 0;
  paused = false;
  private pending: SpeechRequest | null = null;

  setEnabled(): void {}
  setMusicEnabled(): void {}
  loadManifest(): Promise<void> { return Promise.resolve(); }
  stopSpeech(): void {
    this.stopSpeechCalls++;
    this.pending = null;
  }
  pauseSpeech(): boolean {
    this.paused = true;
    return true;
  }
  resumeSpeech(): boolean {
    if (!this.paused) return false;
    this.paused = false;
    return true;
  }
  getPlaybackTimeMs(): number { return this.playbackMs; }
  startMusic(track: string): Promise<void> {
    this.musicTracks.push(track);
    return Promise.resolve();
  }
  stopMusic(): void { this.stopMusicCalls++; }
  speak(req: SpeechRequest): void {
    this.spoken.push(req);
    this.pending = req;
  }
  playOneShotClip(req: SpeechRequest): void {
    this.oneShots.push(req);
    req.onDone?.();
  }
  playFoley(kind: FoleyKind): void { this.foley.push(kind); }
  finish(): void {
    const active = this.pending;
    this.pending = null;
    active?.onDone?.();
    flush();
  }
}

const CATALOG: StoryCatalog = {
  schema_version: 4,
  host_welcome_key: "host/welcome",
  stories: [
    {
      id: "ram_hanuman",
      title: "Ram & Hanuman",
      art_style: "mithila_gold",
      art_style_label: "Mithila Gold",
      duration_label: "4 min",
      scene_count: 52,
      cover_image: "img/covers/ram_hanuman_800w.webp",
      cover_base: "img/covers/ram_hanuman",
      theme_accent: "#d97706",
      ribbon_tint: "#1b140d",
    },
    {
      id: "kind_doorbell",
      title: "Kind Manners",
      art_style: "home_gouache",
      art_style_label: "Home Gouache",
      duration_label: "4 min",
      scene_count: 52,
      cover_image: "img/covers/kind_doorbell_800w.webp",
      cover_base: "img/covers/kind_doorbell",
      theme_accent: "#0d9488",
      ribbon_tint: "#102026",
    },
  ],
};

function makeStory(): StoryDef {
  return {
    schema_version: 4,
    id: "ram_hanuman",
    title: "Ram & Hanuman",
    art_style: "mithila_gold",
    art_style_label: "Mithila Gold",
    duration_label: "4 min",
    theme_accent: "#d97706",
    ribbon_tint: "#1b140d",
    cover_image: "img/covers/ram_hanuman_800w.webp",
    cover_base: "img/covers/ram_hanuman",
    music_track: "audio/music/ram_hanuman.mp3",
    finale_line: "Well done!",
    finale_audio_key: "ram_hanuman/finale",
    scenes: [
      {
        id: "s1",
        title: "Morning Sun",
        bg: "img/bg/ram_forest",
        alt: "Forest clearing",
        audio_key: "ram_hanuman/s1",
        duration_ms: 4000,
        audio_kn: "ram_hanuman/s1_kn",
        duration_ms_kn: 5000,
        narration_kn: "Ba, Hanuman! Ba means come!",
        narration: "Look! The sun is warm and good.",
        camera: { startScale: 1, endScale: 1.06, startX: 0, startY: 0, endX: 0, endY: 0, focalX: 50, focalY: 50, durationMs: 4000 },
        atmosphere: "sunbreak_motes",
        words: [
          { word: "sun", startMs: 500, endMs: 1600, mode: "cvc", phonemes: ["s", "u", "n"], anchor: { kind: "sky" } },
          { word: "good", startMs: 1600, endMs: 2600, mode: "sight", anchor: { kind: "sky" } },
          { word: "BA!", meaning: 'means "come"', phrase: "Ba, Hanuman!", startMs: 2700, endMs: 4200, mode: "kannada", anchor: { kind: "speaker", actorId: "ram" } },
        ],
        hotspots: [
          { id: "h1", label: "Sparkle", x: 30, y: 40, r: 8, reaction: "star_chime", foley: "starBell" },
        ],
      },
      {
        id: "s2",
        title: "A Big Choice",
        bg: "img/bg/ram_sage",
        alt: "Mango grove",
        audio_key: "ram_hanuman/s2",
        duration_ms: 3500,
        narration: "What should we do?",
        camera: { startScale: 1, endScale: 1.04, startX: 0, startY: 0, endX: 0, endY: 0, focalX: 50, focalY: 50, durationMs: 3500 },
        atmosphere: "gold_fireflies",
        words: [],
        hotspots: [],
        choice_prompt: "What should Hanuman do?",
        choices: [
          { id: "risk", label: "Take and hide", emoji: "🙈", tone: "risk", nextSceneId: "s3_bad" },
          { id: "kind", label: "Ask politely", emoji: "🙏", tone: "kind", nextSceneId: "s4_good" },
        ],
      },
      {
        id: "s3_bad",
        title: "Oops!",
        bg: "img/bg/ram_sage",
        alt: "Gloom grove",
        audio_key: "ram_hanuman/s3",
        duration_ms: 3000,
        narration: "Hiding feels sad and wrong.",
        camera: { startScale: 1, endScale: 1.02, startX: 0, startY: 0, endX: 0, endY: 0, focalX: 50, focalY: 50, durationMs: 3000 },
        atmosphere: "gold_fireflies",
        words: [],
        hotspots: [],
        is_consequence: true,
        next_scene_id: "s2",
      },
      {
        id: "s4_good",
        title: "Kind Heart",
        bg: "img/bg/ram_palace",
        alt: "Happy palace",
        audio_key: "ram_hanuman/s4",
        duration_ms: 3000,
        narration: "Everyone smiles!",
        camera: { startScale: 1, endScale: 1.05, startX: 0, startY: 0, endX: 0, endY: 0, focalX: 50, focalY: 50, durationMs: 3000 },
        atmosphere: "sunset_petals",
        words: [],
        hotspots: [],
      },
    ],
  };
}

const origRaf = globalThis.requestAnimationFrame;
const origCancelRaf = globalThis.cancelAnimationFrame;
let rafQueue: FrameRequestCallback[] = [];

function resetEnv(): void {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  rafQueue = [];
  globalThis.requestAnimationFrame = (cb: FrameRequestCallback): number => {
    rafQueue.push(cb);
    return rafQueue.length;
  };
  globalThis.cancelAnimationFrame = (): void => { rafQueue = []; };
}

function flushRaf(): void {
  const cbs = rafQueue.splice(0);
  for (const cb of cbs) cb(performance.now());
  flush();
}

const runTest = (name: string, body: () => void | Promise<void>): Promise<void> =>
  runCoreTest(name, body, resetEnv);

try {
  await runTest("player_activeScene_rendersNoBottomSubtitleRibbonAndUsesResponsiveSrcSet", () => {
    const audio = new FakeTheaterAudio();
    render(() => <TheaterApp initialCatalog={CATALOG} initialStory={makeStory()} audio={audio} />);
    flush();

    assert(screen.queryByTestId("story-ribbon") === null, "expected NO bottom subtitle ribbon");
    assert(screen.queryByTestId("captions-toggle") === null, "expected NO captions toggle");
    const plate = screen.getByTestId("cinema-stage").querySelector("img");
    assert(plate !== null, "expected background plate img");
    assert(plate!.getAttribute("srcset")?.includes("2400w"), "expected responsive srcset with 2400w");
  });

  await runTest("wordPopModes_cvcSightKannadaAndOff_syncToPlaybackWindow", () => {
    const audio = new FakeTheaterAudio();
    render(() => <TheaterApp initialCatalog={CATALOG} initialStory={makeStory()} audio={audio} />);
    flush();

    // Sight mode active by default: outside window -> hidden; inside window -> shown
    audio.playbackMs = 100;
    flushRaf();
    assert(screen.queryByTestId("word-pop-card") === null, "expected no word before startMs");
    audio.playbackMs = 1900;
    flushRaf();
    const sightCard = screen.getByTestId("word-pop-card");
    assert(sightCard.getAttribute("data-word-variant") === "sticker", "expected Sight sticker variant");
    assert(sightCard.getAttribute("aria-label") === "Word: good", "expected sight word 'good'");

    // Switch to CVC -> replaces sight word with held 3D sound tiles, then clears past minimum hold
    fireEvent.click(screen.getByTestId("word-mode-cvc"));
    flush();
    const heldCvc = screen.getByTestId("word-pop-card");
    assert(heldCvc.getAttribute("data-word-variant") === "tiles", "expected CVC tiles variant instead of sight word");
    assert(heldCvc.textContent?.includes("s") && heldCvc.textContent?.includes("n"), "expected CVC letters");
    audio.playbackMs = 3900;
    flushRaf();
    assert(screen.queryByTestId("word-pop-card") === null, "expected CVC word hidden after minimum hold");

    // Switch to Kannada -> swaps to audio_kn and renders Latin-only comic bubble with meaning
    fireEvent.click(screen.getByTestId("word-mode-kannada"));
    flush();
    assert(audio.spoken[audio.spoken.length - 1]?.audioKey === "ram_hanuman/s1_kn", "expected audio_kn on Kannada toggle");
    audio.playbackMs = 3000;
    flushRaf();
    const knCard = screen.getByTestId("word-pop-card");
    assert(knCard.getAttribute("data-word-variant") === "bubble", "expected Kannada bubble variant");
    const knText = knCard.textContent ?? "";
    assert(knText.includes("BA!") && knText.includes('means "come"'), `expected Latin Kannada + meaning, got: ${knText}`);
    assert(!/[\u0C80-\u0CFF]/.test(knText), "expected zero written Kannada script");

    // Tap popped word -> replays one-shot without stopping narration
    const stopsBefore = audio.stopSpeechCalls;
    fireEvent.click(screen.getByTestId("word-pop-card"));
    flush();
    assert(audio.stopSpeechCalls === stopsBefore, "tapping word pop must not stop narration");
    assert(audio.oneShots.length === 1, "expected one-shot replay clip");

    // Switch to Off -> hidden
    fireEvent.click(screen.getByTestId("word-mode-off"));
    flush();
    assert(screen.queryByTestId("word-pop-card") === null, "expected word hidden in Off mode");
  });

  await runTest("interactiveChoice_riskBranchShowsConsequenceAndReturnsToChoice", () => {
    const audio = new FakeTheaterAudio();
    render(() => <TheaterApp initialCatalog={CATALOG} initialStory={makeStory()} audio={audio} timing={{ autoAdvanceMs: 9999 }} />);
    flush();

    fireEvent.click(screen.getByTestId("next-btn"));
    flush();
    assert(screen.getByTestId("cinema-stage").getAttribute("data-scene-id") === "s2", "expected choice scene s2");

    audio.finish();
    assert(screen.getByTestId("choice-overlay") !== null, "expected choice overlay after narration finishes");

    fireEvent.click(screen.getByTestId("choice-btn-risk"));
    flush();
    assert(screen.getByTestId("cinema-stage").getAttribute("data-scene-id") === "s3_bad", "expected consequence scene s3_bad");

    fireEvent.click(screen.getByTestId("next-btn"));
    flush();
    assert(screen.getByTestId("cinema-stage").getAttribute("data-scene-id") === "s2", "expected return to choice scene s2");

    audio.finish();
    fireEvent.click(screen.getByTestId("choice-btn-kind"));
    flush();
    assert(screen.getByTestId("cinema-stage").getAttribute("data-scene-id") === "s4_good", "expected kind branch s4_good");
  });

  await runTest("actorFrames_midScenePlayback_switchesPostureSpriteAtTimestamp", () => {
    const story = makeStory();
    story.scenes[0].actors = [
      {
        id: "ram",
        sprite: "img/sprites/ram_hero.webp",
        x: 50,
        y: 90,
        scale: 0.9,
        motion: "idle-bob",
        frames: [{ atMs: 1200, sprite: "img/sprites/ram_bow_aim.webp", motion: "glow-pulse" }],
      },
    ];
    const audio = new FakeTheaterAudio();
    render(() => <TheaterApp initialCatalog={CATALOG} initialStory={story} audio={audio} />);
    flush();

    const actorEl = document.querySelector('[data-actor-id="ram"]')!;
    assert(actorEl.getAttribute("data-actor-sprite")?.includes("ram_hero"), "expected initial base pose");
    audio.playbackMs = 1500;
    flushRaf();
    assert(actorEl.getAttribute("data-actor-sprite")?.includes("ram_bow_aim"), "expected switched bow-aim pose");
  });

  await runTest("keyboardShortcuts_muteAndSliderScrubAndInputGuard_behaveCleanly", () => {
    // Arrange: mount story with sound enabled
    const audio = new FakeTheaterAudio();
    render(() => <TheaterApp initialCatalog={CATALOG} initialStory={makeStory()} audio={audio} timing={{ autoAdvanceMs: 9999 }} />);
    flush();

    // Act: press M to mute, scrub progress slider with End & Home, and fire R inside an input
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "m" }));
    flush();
    const mutedState = screen.getByTestId("voice-toggle").getAttribute("aria-pressed");
    const slider = screen.getByTestId("scene-progress-track");
    fireEvent.keyDown(slider, { key: "End" });
    flush();
    const endCounter = screen.getByTestId("scene-counter").textContent;
    fireEvent.keyDown(slider, { key: "Home" });
    flush();
    const homeCounter = screen.getByTestId("scene-counter").textContent;
    const input = document.createElement("input");
    document.body.appendChild(input);
    const spokenBefore = audio.spoken.length;
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "r", bubbles: true }));
    flush();
    input.remove();

    // Assert: M toggled voice off, slider scrubbed cleanly, and input swallowed shortcut
    assert(mutedState === "false", `expected voice muted after M, got ${mutedState}`);
    assert(endCounter === "4/4", `expected 4/4 after End, got ${endCounter}`);
    assert(homeCounter === "1/4", `expected 1/4 after Home, got ${homeCounter}`);
    assert(audio.spoken.length === spokenBefore, "expected shortcut ignored inside input");
  });

  await runTest("visibilityChange_hiddenThenVisible_pausesNarrationAndRestartsMusic", () => {
    // Arrange: mount playing story with controllable document.hidden
    const audio = new FakeTheaterAudio();
    const prevHidden = Object.getOwnPropertyDescriptor(document, "hidden");
    let isHidden = false;
    Object.defineProperty(document, "hidden", { configurable: true, get: () => isHidden });
    try {
      render(() => <TheaterApp initialCatalog={CATALOG} initialStory={makeStory()} audio={audio} />);
      flush();
      const musicBefore = audio.musicTracks.length;
      const stopsBefore = audio.stopMusicCalls;

      // Act: background tab then bring it back to foreground
      isHidden = true;
      document.dispatchEvent(new Event("visibilitychange"));
      flush();
      const pausedOnHide = audio.paused;
      const musicStopped = audio.stopMusicCalls > stopsBefore;
      isHidden = false;
      document.dispatchEvent(new Event("visibilitychange"));
      flush();

      // Assert: narration paused in place, music stopped while hidden and resumed when visible
      assert(pausedOnHide, "expected speech paused when hidden");
      assert(musicStopped, "expected music stopped when hidden");
      assert(audio.musicTracks.length > musicBefore, "expected music restarted when visible");
    } finally {
      if (prevHidden) Object.defineProperty(document, "hidden", prevHidden);
      else delete (document as { hidden?: boolean }).hidden;
    }
  });
} finally {
  globalThis.requestAnimationFrame = origRaf;
  globalThis.cancelAnimationFrame = origCancelRaf;
  cleanup();
}
