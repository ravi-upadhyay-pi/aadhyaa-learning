import { flush } from "solid-js";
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
  foley: Array<{ kind: FoleyKind; step: number }> = [];
  musicTrack: string | null = null;
  stopSpeechCalls = 0;
  pauseCalls = 0;
  resumeCalls = 0;
  stopMusicCalls = 0;
  playbackMs = 0;

  setEnabled(_enabled: boolean): void {}
  setMusicEnabled(_enabled: boolean): void {}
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
    return Promise.resolve();
  }
  stopMusic(): void {
    this.stopMusicCalls++;
    this.musicTrack = null;
  }
  speak(req: SpeechRequest): void {
    this.spoken.push(req);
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
      subtitle: "First",
      art_style: "gouache",
      art_style_label: "Gouache Watercolor",
      duration_label: "2 min",
      scene_count: 6,
      cover_image: "img/tara_monsoon/cover.webp",
      theme_accent: "#2e8b7a",
      ribbon_tint: "#0f2029",
      spoken_title: "Story A.",
      title_audio_key: "story_a/title",
    },
    {
      id: "story_b",
      title: "Story B",
      subtitle: "Second",
      art_style: "cut_paper",
      art_style_label: "Cut-Paper Diorama",
      duration_label: "2 min",
      scene_count: 6,
      cover_image: "img/bram_kite/cover.webp",
      theme_accent: "#e06d44",
      ribbon_tint: "#1b2230",
      spoken_title: "Story B.",
      title_audio_key: "story_b/title",
    },
  ];
  return { schema_version: 3, host: "barnaby", host_welcome_key: "host/welcome", stories: items };
}

function makeStory(id = "story_a"): StoryDef {
  return {
    schema_version: 3,
    id,
    title: id === "story_a" ? "Tara and the Paper Boat" : "Bram and the Kite",
    subtitle: "Picture book test",
    art_style: "gouache",
    art_style_label: "Gouache Watercolor",
    age_range: "Ages 3–7",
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
      ribbon_tint: "#0f2029",
      phrases: [
        { id: "p1", speaker: "Narrator", text: `First line of scene ${i + 1}.`, startMs: 0, endMs: 4000 },
        { id: "p2", speaker: "Tara", text: "Look at the boat!", startMs: 4200, endMs: 8800 },
      ],
      hotspots: [
        { id: "h1", label: "Boat", x: 35, y: 50, r: 8, reaction: "water_ripple", foley: "waterRipple" },
        { id: "h2", label: "Leaf", x: 65, y: 35, r: 8, reaction: "petal_burst", foley: "paperRustle" },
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

await runTest("storyRibbon_asPlaybackTimeAdvances_updatesActivePhraseHighlight", () => {
  // Arrange: mount story with fake audio clock and controlled rAF
  installRaf();
  const audio = new FakeTheaterAudio();
  render(() => <TheaterApp initialCatalog={makeCatalog()} initialStory={makeStory()} audio={audio} />);

  // Act: advance playback clock into phrase 2 and run animation frame
  assert(screen.getByTestId("phrase-p1").getAttribute("data-active") === "true", "p1 should start active");
  audio.playbackMs = 5000;
  flushRaf();

  // Assert: phrase 2 becomes active without flickering phrase 1
  assert(screen.getByTestId("phrase-p1").getAttribute("data-active") === "false", "p1 should deactivate");
  assert(screen.getByTestId("phrase-p2").getAttribute("data-active") === "true", "p2 should activate");
});

await runTest("hotspotTap_whileNarrationPlaying_triggersReactionWithoutStoppingSpeech", () => {
  // Arrange: render playing story and snapshot stopSpeech count after mount
  const audio = new FakeTheaterAudio();
  render(() => <TheaterApp initialCatalog={makeCatalog()} initialStory={makeStory()} audio={audio} />);
  const stopsBeforeTap = audio.stopSpeechCalls;

  // Act: tap hotspot h1 during active narration
  fireEvent.click(screen.getByTestId("hotspot-h1"));
  flush();

  // Assert: foley fires, hotspot marks discovered, and stopSpeech is NEVER called
  assert(audio.stopSpeechCalls === stopsBeforeTap, "hotspot tap must never stop narration");
  assert(audio.foley.some((entry) => entry.kind === "waterRipple"), "expected waterRipple foley");
  assert(
    screen.getByTestId("hotspot-h1").getAttribute("data-discovered") === "true",
    "expected hotspot marked discovered",
  );
});

await runTest("playPauseButton_whenToggled_pausesAndResumesSpeechAndCamera", () => {
  // Arrange: render playing story
  const audio = new FakeTheaterAudio();
  render(() => <TheaterApp initialCatalog={makeCatalog()} initialStory={makeStory()} audio={audio} />);

  // Act: pause then resume via Play/Pause button
  fireEvent.click(screen.getByTestId("play-pause-btn"));
  flush();

  // Assert: stage pauses and audio.pauseSpeech called
  assert(screen.getByTestId("cinema-stage").getAttribute("data-paused") === "true", "expected paused stage");
  assert(audio.pauseCalls === 1, "expected pauseSpeech call");

  // Act: resume playback
  fireEvent.click(screen.getByTestId("play-pause-btn"));
  flush();

  // Assert: stage resumes and audio.resumeSpeech called
  assert(screen.getByTestId("cinema-stage").getAttribute("data-paused") === "false", "expected playing stage");
  assert(audio.resumeCalls === 1, "expected resumeSpeech call");
});

await runTest("exitButton_singleTap_promptsConfirmationAndSecondTapExits", () => {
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

  // Act: first tap prompts amber confirmation without exiting
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();

  // Assert: still playing with confirmation text visible
  assert(exited === 0, "single tap must not exit immediately");
  assert(
    screen.getByTestId("exit-btn").textContent?.includes("Tap again to leave"),
    "expected confirmation pill copy",
  );

  // Act: second tap exits cleanly and stops music
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();

  // Assert: exit fired and music stopped
  assert(audio.stopMusicCalls >= 1, "expected stopMusic on exit");
  assert(Number(exited) === 1, "second tap must exit");
});

await runTest("sceneDots_whenTapped_jumpsDirectlyToSelectedScene", () => {
  // Arrange: render story on Scene 1
  const audio = new FakeTheaterAudio();
  render(() => <TheaterApp initialCatalog={makeCatalog()} initialStory={makeStory()} audio={audio} />);

  // Act: click Scene 5 dot (index 4)
  fireEvent.click(screen.getAllByTestId("scene-dot-4")[0]);
  flush();

  // Assert: stage and ribbon jump directly to s5
  assert(screen.getByTestId("cinema-stage").getAttribute("data-scene-id") === "s5", "expected jump to s5");
  assert(screen.getByTestId("story-ribbon").textContent?.includes("Scene 5"), "expected Scene 5 ribbon");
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

  // Assert: bilingual sparkle renders English and Kannada together
  assert(
    screen.getByTestId("word-sparkle").textContent?.includes("Boat · ದೋಣಿ"),
    "expected bilingual word sparkle",
  );

  // Act: hide captions via Aa button, then show again
  fireEvent.click(screen.getByTestId("captions-toggle"));
  flush();

  // Assert: ribbon hidden
  assert(screen.queryByTestId("story-ribbon") === null, "expected ribbon hidden");

  // Act: restore captions
  fireEvent.click(screen.getByTestId("captions-toggle"));
  flush();

  // Assert: ribbon visible again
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
  fireEvent.click(screen.getAllByTestId("scene-dot-5")[0]);
  flush();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();

  // Assert: finale shows discovered wonders count (1 / 12)
  assert(screen.getByTestId("story-finale") !== null, "expected finale overlay");
  assert(
    screen.getByTestId("finale-wonders").textContent?.includes("1 / 12"),
    `expected 1 / 12 wonders, got ${screen.getByTestId("finale-wonders").textContent}`,
  );

  // Act: tap Next Story
  fireEvent.click(screen.getByTestId("finale-next-story-btn"));
  flush();

  // Assert: advances to story_b
  assert(selectedNext === "story_b", `expected story_b, got ${selectedNext}`);
});
