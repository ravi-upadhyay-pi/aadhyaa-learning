import { createSignal, flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { assert, runTest as runCoreTest } from "@aadhyaa/core";
import {
  TheaterApp,
  type CatalogStory,
  type FoleyKind,
  type SpeechRequest,
  type StoryCatalog,
  type StoryDef,
  type TheaterAudioPort,
} from "@aadhyaa/storytime_ui";

class FakeTheaterAudio implements TheaterAudioPort {
  spoken: SpeechRequest[] = [];
  oneShots: SpeechRequest[] = [];
  foley: Array<{ kind: FoleyKind; step: number }> = [];
  musicTrack: string | null = null;
  stopSpeechCalls = 0;
  pauseCalls = 0;
  resumeCalls = 0;
  stopMusicCalls = 0;
  startMusicCalls: string[] = [];
  setEnabledCalls = 0;
  setMusicEnabledCalls = 0;
  playbackMs = 0;

  setEnabled(_enabled: boolean): void {
    this.setEnabledCalls++;
  }
  setMusicEnabled(_enabled: boolean): void {
    this.setMusicEnabledCalls++;
  }
  loadManifest(): Promise<void> {
    return Promise.resolve();
  }
  stopSpeech(): void {
    this.stopSpeechCalls++;
  }
  pauseSpeech(): boolean {
    this.pauseCalls++;
    return true;
  }
  resumeSpeech(): boolean {
    this.resumeCalls++;
    return true;
  }
  getPlaybackTimeMs(): number {
    return this.playbackMs;
  }
  startMusic(trackRelPath: string): Promise<void> {
    this.musicTrack = trackRelPath;
    this.startMusicCalls.push(trackRelPath);
    return Promise.resolve();
  }
  stopMusic(): void {
    this.stopMusicCalls++;
    this.musicTrack = null;
  }
  speak(req: SpeechRequest): void {
    this.spoken.push(req);
  }
  playOneShotClip(req: SpeechRequest): void {
    this.oneShots.push(req);
  }
  playFoley(kind: FoleyKind, pitchStep = 0): void {
    this.foley.push({ kind, step: pitchStep });
  }
}

function makeCatalog(): StoryCatalog {
  const items: CatalogStory[] = [
    {
      id: "story_a",
      title: "Story A",
      art_style: "gouache",
      art_style_label: "Gouache Watercolor",
      duration_label: "2 min",
      scene_count: 6,
      cover_image: "img/tara_monsoon/cover.webp",
      theme_accent: "#2e8b7a",
      ribbon_tint: "#0f2029",
    },
    {
      id: "story_b",
      title: "Story B",
      art_style: "cut_paper",
      art_style_label: "Cut-Paper Diorama",
      duration_label: "2 min",
      scene_count: 6,
      cover_image: "img/bram_kite/cover.webp",
      theme_accent: "#e06d44",
      ribbon_tint: "#1b2230",
    },
  ];
  return { schema_version: 3, host_welcome_key: "host/welcome", stories: items };
}

function makeStory(id = "story_a"): StoryDef {
  return {
    schema_version: 3,
    id,
    title: id === "story_a" ? "Tara and the Paper Boat" : "Bram and the Kite",
    art_style: "gouache",
    art_style_label: "Gouache Watercolor",
    duration_label: "2 min",
    theme_accent: "#2e8b7a",
    ribbon_tint: "#0f2029",
    cover_image: "img/tara_monsoon/cover.webp",
    music_track: "audio/music/tara_monsoon.mp3",
    finale_line: "What a voyage!",
    finale_audio_key: `${id}/finale`,
    scenes: Array.from({ length: 6 }, (_, i) => ({
      id: `s${i + 1}`,
      title: `Scene ${i + 1}`,
      image: `img/tara_monsoon/s${i + 1}.webp`,
      alt: `Illustration ${i + 1}`,
      audio_key: `${id}/s${i + 1}`,
      duration_ms: 9000,
      camera: {
        startScale: 1,
        endScale: 1.06,
        startX: 0,
        startY: 0,
        endX: 0,
        endY: 0,
        focalX: 50,
        focalY: 50,
        durationMs: 11000,
      },
      atmosphere: "rain_ripples",
      phrases: [
        { id: "p1", speaker: "Narrator", text: `First line of scene ${i + 1}.`, startMs: 0, endMs: 4000 },
        { id: "p2", speaker: "Tara", text: "Look at the boat!", startMs: 4200, endMs: 8800 },
      ],
      hotspots: [
        {
          id: "h1",
          label: "Boat",
          x: 35,
          y: 50,
          r: 8,
          reaction: "water_ripple",
          foley: "waterRipple",
          ...(i === 0 ? { countGroup: "pair" } : {}),
        },
        {
          id: "h2",
          label: "Leaf",
          x: 65,
          y: 35,
          r: 8,
          reaction: "petal_burst",
          foley: "paperRustle",
          ...(i === 0 ? { countGroup: "pair" } : {}),
        },
      ],
      ...(i === 0 ? { word_sparkle: { en: "Boat", kn: "ದೋಣಿ", audio_en: "word/boat_en" } } : {}),
    })),
  };
}

const origRaf = globalThis.requestAnimationFrame;
const origCaf = globalThis.cancelAnimationFrame;
let rafQueue: FrameRequestCallback[] = [];

const installRaf = (): void => {
  rafQueue = [];
  globalThis.requestAnimationFrame = (cb) => {
    rafQueue.push(cb);
    return rafQueue.length;
  };
  globalThis.cancelAnimationFrame = () => {
    rafQueue = [];
  };
};

const flushRaf = (): void => {
  const pending = [...rafQueue];
  rafQueue = [];
  for (const cb of pending) cb(performance.now());
  flush();
};

const resetEnv = (): void => {
  cleanup();
  localStorage.clear();
  globalThis.requestAnimationFrame = origRaf;
  globalThis.cancelAnimationFrame = origCaf;
};

const runTest = (name: string, body: () => void | Promise<void>): Promise<void> =>
  runCoreTest(name, body, resetEnv);

await runTest("storyRibbon_asPlaybackTimeAdvances_updatesActivePhraseAndQuotesSpeech", () => {
  // Arrange: mount story with fake audio clock and controlled rAF
  installRaf();
  const audio = new FakeTheaterAudio();
  render(() => <TheaterApp initialCatalog={makeCatalog()} initialStory={makeStory()} audio={audio} />);

  // Act: advance playback clock into phrase 2 and run animation frame
  audio.playbackMs = 5000;
  flushRaf();

  // Assert: phrase 2 activates and character dialogue is wrapped in curly quotes
  assert(screen.getByTestId("phrase-p1").getAttribute("data-active") === "false", "p1 should deactivate");
  assert(screen.getByTestId("phrase-p2").getAttribute("data-active") === "true", "p2 should activate");
  assert(screen.getByTestId("phrase-p2").textContent?.includes("“Look at the boat!”"), "expected curly quotes");
});

await runTest("hotspotTap_whileNarrationPlaying_triggersReactionWithoutStoppingSpeech", () => {
  // Arrange: render playing story and snapshot stopSpeech count
  const audio = new FakeTheaterAudio();
  render(() => <TheaterApp initialCatalog={makeCatalog()} initialStory={makeStory()} audio={audio} />);
  const stopsBeforeTap = audio.stopSpeechCalls;

  // Act: tap hotspot h1 during active narration
  fireEvent.click(screen.getByTestId("hotspot-h1"));
  flush();

  // Assert: foley fires, hotspot marks discovered, and stopSpeech is never called
  assert(audio.stopSpeechCalls === stopsBeforeTap, "hotspot tap must never stop narration");
  assert(audio.foley.some((entry) => entry.kind === "waterRipple"), "expected waterRipple foley");
  assert(screen.getByTestId("hotspot-h1").getAttribute("data-discovered") === "true", "expected discovered");
});

await runTest("countGroup_whenAllTargetsDiscovered_playsStarCollect", () => {
  // Arrange: render scene 1 containing countGroup "pair" (h1 and h2)
  const audio = new FakeTheaterAudio();
  render(() => <TheaterApp initialCatalog={makeCatalog()} initialStory={makeStory()} audio={audio} />);

  // Act: tap both hotspots in the count group
  fireEvent.click(screen.getByTestId("hotspot-h1"));
  flush();
  fireEvent.click(screen.getByTestId("hotspot-h2"));
  flush();

  // Assert: starCollect plays once upon completion and pill displays 2 / 2
  assert(audio.foley.filter((entry) => entry.kind === "starCollect").length === 1, "expected starCollect once");
  assert(screen.getByTestId("count-group-pill").textContent?.includes("2 / 2"), "expected 2 / 2 pill");
});

await runTest("playPauseButton_whenToggled_pausesResumesAndHasNoAriaPressed", () => {
  // Arrange: render playing story
  const audio = new FakeTheaterAudio();
  render(() => <TheaterApp initialCatalog={makeCatalog()} initialStory={makeStory()} audio={audio} />);
  const button = screen.getByTestId("play-pause-btn");

  // Act: pause then resume via Play/Pause button
  fireEvent.click(button);
  flush();
  const pausedStage = screen.getByTestId("cinema-stage").getAttribute("data-paused");
  fireEvent.click(button);
  flush();

  // Assert: static aria-pressed omitted on Play/Pause and speech paused/resumed
  assert(button.getAttribute("aria-pressed") === null, "play-pause must not set aria-pressed");
  assert(screen.getByTestId("music-toggle").getAttribute("aria-label") === "Music", "expected static Music label");
  assert(screen.getByTestId("voice-toggle").getAttribute("aria-label") === "Voice", "expected static Voice label");
  assert(screen.getByTestId("captions-toggle").getAttribute("aria-label") === "Captions", "expected static Captions label");
  assert(screen.getByTestId("auto-toggle").getAttribute("aria-label") === "Auto-advance", "expected static Auto label");
  assert(pausedStage === "true" && audio.pauseCalls === 1, "expected pauseSpeech call");
  assert(screen.getByTestId("cinema-stage").getAttribute("data-paused") === "false", "expected playing stage");
  assert(audio.resumeCalls === 1, "expected resumeSpeech call");
});

await runTest("tapWordSparkle_whileNarrationPaused_callsPlayOneShotWithoutStoppingNarration", () => {
  // Arrange: render playing story, pause narration, and snapshot stopSpeech calls
  const audio = new FakeTheaterAudio();
  render(() => <TheaterApp initialCatalog={makeCatalog()} initialStory={makeStory()} audio={audio} />);
  fireEvent.click(screen.getByTestId("play-pause-btn"));
  flush();
  const stopsBefore = audio.stopSpeechCalls;

  // Act: tap the bilingual word sparkle chip while paused
  fireEvent.click(screen.getByTestId("word-sparkle"));
  flush();

  // Assert: one-shot clip plays without clearing paused narration
  assert(audio.stopSpeechCalls === stopsBefore, "word sparkle must not call stopSpeech");
  assert(audio.oneShots.length === 1 && audio.oneShots[0].audioKey === "word/boat_en", "expected one-shot clip");
});

await runTest("soundToggle_whenMutedMidScene_preservesElapsedTimeAndContinuesDwell", async () => {
  // Arrange: controlled voice signal on a scene with 240ms muted dwell
  installRaf();
  const [sound, setSound] = createSignal(true);
  const [music] = createSignal(true);
  const audio = new FakeTheaterAudio();
  render(() => (
    <TheaterApp
      initialCatalog={makeCatalog()}
      initialStory={makeStory()}
      audio={audio}
      timing={{ mutedBeatDwellMs: 5000, autoAdvanceMs: 40 }}
      soundEnabled={sound}
      musicEnabled={music}
    />
  ));
  audio.playbackMs = 4920;

  // Act: mute voice mid-scene and wait past the remaining 80ms dwell
  setSound(false);
  flush();
  await new Promise((resolve) => setTimeout(resolve, 180));
  flush();

  // Assert: remaining elapsed dwell finished and auto-advanced to s2 without calling mixer mutators
  assert(screen.getByTestId("cinema-stage").getAttribute("data-scene-id") === "s2", "expected dwell completion into s2");
  assert(audio.setEnabledCalls === 0 && audio.setMusicEnabledCalls === 0, "controlled mode must not mutate audio switches");
});

await runTest("musicToggle_whenOffThenOnWhileVoiceOff_restartsMusic", () => {
  // Arrange: controlled mode with voice disabled and music enabled
  const [music, setMusic] = createSignal(true);
  const audio = new FakeTheaterAudio();
  render(() => (
    <TheaterApp
      initialCatalog={makeCatalog()}
      initialStory={makeStory()}
      audio={audio}
      soundEnabled={() => false}
      musicEnabled={music}
    />
  ));

  // Act: toggle music OFF then back ON while voice stays OFF
  const startsBefore = audio.startMusicCalls.length;
  setMusic(false);
  flush();
  const trackWhileOff = audio.musicTrack;
  setMusic(true);
  flush();

  // Assert: music started on mount, stopped on false, and restarted on true even with voice off
  assert(startsBefore === 1, "expected music started initially even when voice is off");
  assert(trackWhileOff === null, "expected music stopped when false");
  assert(audio.startMusicCalls.length === 2, "expected music restarted when toggled back on");
});

await runTest("keyboardShortcuts_metaKeyButtonSpaceSceneOneAndFinale_areGuarded", () => {
  // Arrange: render playing story on Scene 1
  const audio = new FakeTheaterAudio();
  render(() => <TheaterApp initialCatalog={makeCatalog()} initialStory={makeStory()} audio={audio} />);

  // Act: dispatch guarded shortcuts on Scene 1 (Meta+R, Space from button, ArrowLeft)
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "r", metaKey: true }));
  screen.getByTestId("captions-toggle").dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
  flush();
  const afterSceneOneGuards = {
    paused: screen.getByTestId("cinema-stage").getAttribute("data-paused"),
    scene: screen.getByTestId("cinema-stage").getAttribute("data-scene-id"),
  };

  // Act: advance to finale and press ArrowRight, ArrowLeft, and Space
  fireEvent.click(screen.getByTestId("scene-dot-5"));
  flush();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
  window.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
  flush();

  // Assert: all guarded shortcuts are ignored and finale hides top chrome
  assert(afterSceneOneGuards.paused === "false", "Space on focused button must not toggle play");
  assert(afterSceneOneGuards.scene === "s1", "ArrowLeft on Scene 1 must stay on s1");
  assert(screen.queryByTestId("story-finale") !== null, "expected finale unaffected by nav keys");
  assert(screen.queryByTestId("top-chrome") === null, "expected top chrome hidden on finale");
});

await runTest("exitButton_singleTap_promptsConfirmationAndResetsOnSceneChange", () => {
  // Arrange: render story with exit spy
  let exited = 0;
  const audio = new FakeTheaterAudio();
  render(() => (
    <TheaterApp
      initialCatalog={makeCatalog()}
      initialStory={makeStory()}
      audio={audio}
      onExitStory={() => exited++}
    />
  ));

  // Act: tap exit once, jump scene, verify reset, then tap twice to exit
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();
  const prompted = screen.getByTestId("exit-btn").textContent?.includes("Tap again to leave");
  fireEvent.click(screen.getByTestId("scene-dot-2"));
  flush();
  const resetAfterSeek = !screen.getByTestId("exit-btn").textContent?.includes("Tap again to leave");
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();

  // Assert: confirmation resets on scene change and second tap exits
  assert(prompted && resetAfterSeek, "expected confirmation prompt and reset on seek");
  assert(audio.stopMusicCalls >= 1 && exited === 1, "expected second tap to exit and stop music");
});

await runTest("captionToggle_andWordLangCycle_updateRibbonAndKannadaSparkle", () => {
  // Arrange: mount story with bilingual wordLang="both"
  const audio = new FakeTheaterAudio();
  render(() => (
    <TheaterApp
      initialCatalog={makeCatalog()}
      initialStory={makeStory()}
      audio={audio}
      wordLang={() => "both"}
    />
  ));

  // Act: hide captions via Aa button, then show again
  const sparkleText = screen.getByTestId("word-sparkle").textContent;
  fireEvent.click(screen.getByTestId("captions-toggle"));
  flush();
  const hiddenRibbon = screen.queryByTestId("story-ribbon");
  fireEvent.click(screen.getByTestId("captions-toggle"));
  flush();

  // Assert: bilingual sparkle renders and ribbon hides then restores
  assert(sparkleText?.includes("Boat · ದೋಣಿ"), "expected bilingual word sparkle");
  assert(hiddenRibbon === null, "expected ribbon hidden");
  assert(screen.getByTestId("story-ribbon") !== null, "expected ribbon restored");
});

await runTest("storyFinale_displaysDiscoveredWondersAndAdvancesToNextStory", () => {
  // Arrange: render story with onSelectStory spy
  let selectedNext: string | null = null;
  const audio = new FakeTheaterAudio();
  render(() => (
    <TheaterApp
      initialCatalog={makeCatalog()}
      initialStory={makeStory("story_a")}
      audio={audio}
      onSelectStory={(id) => (selectedNext = id)}
    />
  ));

  // Act: discover one hotspot, jump to last scene, advance to finale, then click Next Story
  fireEvent.click(screen.getByTestId("hotspot-h1"));
  flush();
  fireEvent.click(screen.getByTestId("scene-dot-5"));
  flush();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  const wonders = screen.getByTestId("finale-wonders").textContent;
  fireEvent.click(screen.getByTestId("finale-next-story-btn"));
  flush();

  // Assert: finale shows discovered wonders (1 / 12) and advances to story_b
  assert(wonders?.includes("1 / 12"), `expected 1 / 12 wonders, got ${wonders}`);
  assert(selectedNext === "story_b", `expected story_b, got ${selectedNext}`);
});
