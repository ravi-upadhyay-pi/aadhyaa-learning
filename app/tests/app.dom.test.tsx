import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { Mixer, assert, runTest as runCoreTest } from "@aadhyaa/core";
import { App } from "@aadhyaa/app";
import { parseUrlState, routeToRelativeUrl } from "@aadhyaa/app/router";
import { APP_STORAGE_KEY, createDefaultAppState, loadAppState } from "@aadhyaa/app/storage";
import {
  TheaterAudio,
  type CatalogStory,
  type SpeechRequest,
  type StoryCatalog,
  type StoryDef,
} from "@aadhyaa/storytime_ui";

class RecordingTheaterAudio extends TheaterAudio {
  readonly spoken: SpeechRequest[] = [];
  readonly startedTracks: string[] = [];
  stopMusicCalls = 0;

  constructor(mixer?: Mixer) {
    super(mixer ? { mixer } : undefined);
    if (!mixer) this.setEnabled(false);
  }

  override speak(req: SpeechRequest): void {
    this.spoken.push(req);
    req.onDone?.();
  }

  override startMusic(trackRelPath: string): Promise<void> {
    this.startedTracks.push(trackRelPath);
    return super.startMusic(trackRelPath);
  }

  override stopMusic(): void {
    this.stopMusicCalls++;
    super.stopMusic();
  }
}

const FLAGSHIP_IDS = [
  "ram_hanuman",
  "kind_doorbell",
  "good_friends",
  "tara_monsoon",
] as const;

const FIXTURE_STORIES: CatalogStory[] = FLAGSHIP_IDS.map((id, idx) => ({
  id,
  title: `Story ${idx + 1}`,
  art_style: idx === 0 ? "mithila_gold" : idx === 1 ? "home_gouache" : idx === 2 ? "park_gouache" : "gouache",
  art_style_label: `Style ${idx + 1}`,
  duration_label: "4 min",
  scene_count: 52,
  cover_image: `img/covers/${id}_800w.webp`,
  cover_base: `img/covers/${id}`,
  theme_accent: "#2e8b7a",
  ribbon_tint: "#0f2029",
}));

const FIXTURE_CATALOG: StoryCatalog = {
  schema_version: 4,
  host_welcome_key: "host/welcome",
  stories: FIXTURE_STORIES,
};

const FIXTURE_TARA_STORY: StoryDef = {
  schema_version: 4,
  id: "tara_monsoon",
  title: "Tara and the Paper Boat Monsoon",
  art_style: "gouache",
  art_style_label: "Gouache Watercolor",
  duration_label: "4 min",
  theme_accent: "#2e8b7a",
  ribbon_tint: "#0f2029",
  cover_image: "img/covers/tara_monsoon_800w.webp",
  cover_base: "img/covers/tara_monsoon",
  music_track: "audio/music/tara_monsoon.mp3",
  finale_line: "What a voyage!",
  finale_audio_key: "tara_monsoon/finale",
  scenes: [
    {
      id: "s1",
      title: "First Raindrop",
      bg: "img/bg/tara_veranda",
      alt: "Tara folding a boat",
      audio_key: "tara_monsoon/s1",
      duration_ms: 4000,
      narration: "Plink! Look at the rain!",
      camera: {
        startScale: 1,
        endScale: 1.06,
        startX: 0,
        startY: 0,
        endX: 0,
        endY: 0,
        focalX: 50,
        focalY: 50,
        durationMs: 6000,
      },
      atmosphere: "rain_ripples",
      words: [],
      hotspots: [
        { id: "h1", label: "Leaf", x: 27, y: 29, r: 8, reaction: "water_ripple", foley: "waterRipple" },
        { id: "h2", label: "Lamp", x: 76, y: 27, r: 8, reaction: "glow_pulse", foley: "chimeWarm" },
      ],
    },
  ],
};

const resetEnv = (): void => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
};

const runTest = (name: string, body: () => void | Promise<void>): Promise<void> =>
  runCoreTest(name, body, resetEnv);

await runTest("app_unifiedHome_rendersFourStoriesSixReadingSixMathAndWelcomeAudio", () => {
  // Arrange: render unified App on Home screen
  const audio = new RecordingTheaterAudio();
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialState={createDefaultAppState()}
      theaterAudio={audio}
      seed={2026}
    />
  ));

  // Act: tap Barnaby on Home screen
  fireEvent.click(screen.getByTestId("home-barnaby"));
  flush();

  // Assert: unified Home shows 4 stories, 6 reading, 6 math, no launcher button, and welcome audio key
  assert(screen.getByTestId("unified-home") !== null, "expected unified-home root");
  assert(document.querySelectorAll('[data-testid^="story-card-"]').length === 4, "expected 4 stories");
  assert(
    screen.getByTestId("home-section-reading").querySelectorAll('[data-testid^="activity-"]').length === 6,
    "expected 6 reading cards",
  );
  assert(
    screen.getByTestId("home-section-math").querySelectorAll('[data-testid^="activity-"]').length === 6,
    "expected 6 math cards",
  );
  assert(screen.queryByTestId("launcher-home-btn") === null, "unified root home must not show launcher link");
  assert(audio.spoken.some((req) => req.audioKey === "host/welcome"), "expected Barnaby host/welcome audio key");
});

await runTest("app_sharedMixerMuteAndVoiceToggle_keepMusicStateConsistent", () => {
  // Arrange: boot unified App inside tara_monsoon sharing a real Mixer with TheaterAudio
  const mixer = new Mixer();
  const audio = new RecordingTheaterAudio(mixer);
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialStories={{ tara_monsoon: FIXTURE_TARA_STORY }}
      initialRoute={{ view: "story", storyId: "tara_monsoon" }}
      initialState={createDefaultAppState()}
      mixer={mixer}
      theaterAudio={audio}
      seed={2026}
    />
  ));

  // Act: disable Voice inside Theater, confirm Music stays pressed, then mute and unmute via Home
  fireEvent.click(screen.getByTestId("voice-toggle"));
  flush();
  const musicWhileVoiceOff = mixer.switches.music;
  const voiceWhileOff = mixer.switches.voice;
  fireEvent.click(screen.getByTestId("voice-toggle"));
  flush();
  const startsBeforeMute = audio.startedTracks.length;
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();
  fireEvent.click(screen.getByTestId("home-sound-btn"));
  flush();
  const mutedMusicSwitch = mixer.switches.music;
  fireEvent.click(screen.getByTestId("home-sound-btn"));
  flush();
  fireEvent.click(screen.getByTestId("story-card-tara_monsoon"));
  flush();

  // Assert: disabling Voice kept music on and Mute->Unmute restored music cleanly
  assert(musicWhileVoiceOff === true && voiceWhileOff === false, "disabling Voice must not disable Music");
  assert(mutedMusicSwitch === true, "master mute must preserve music switch");
  assert(audio.startedTracks.length > startsBeforeMute, "expected music restarted after unmute and re-entry");
  assert(screen.getByTestId("music-toggle").getAttribute("aria-pressed") === "true", "expected Music pressed");
});

await runTest("app_theaterTogglesWhileMuted_unmutesAndRestoresMusicChannel", () => {
  // Arrange: boot unified App inside tara_monsoon with muted=true and music=false
  const mixer = new Mixer();
  const audio = new RecordingTheaterAudio(mixer);
  const state = createDefaultAppState();
  state.switches = { voice: true, sfx: true, music: false, muted: true };
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialStories={{ tara_monsoon: FIXTURE_TARA_STORY }}
      initialRoute={{ view: "story", storyId: "tara_monsoon" }}
      initialState={state}
      mixer={mixer}
      theaterAudio={audio}
      seed={2026}
    />
  ));

  // Act: tap Music toggle inside Theater while muted
  const startsBefore = audio.startedTracks.length;
  fireEvent.click(screen.getByTestId("music-toggle"));
  flush();

  // Assert: master mute cleared, music switch enabled, and music started
  assert(mixer.switches.muted === false && mixer.switches.music === true, "expected unmuted with music=true");
  assert(audio.startedTracks.length > startsBefore, "expected music started on unmute");
});

await runTest("app_storyAndGameLaunches_roundTripCleanlyAndStopMusicOnExit", () => {
  // Arrange: render unified App with preloaded tara_monsoon story
  const audio = new RecordingTheaterAudio();
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialStories={{ tara_monsoon: FIXTURE_TARA_STORY }}
      initialState={createDefaultAppState()}
      theaterAudio={audio}
      seed={2026}
    />
  ));

  // Act: open story, finish to finale, return Home, then round-trip a Letter Cove game
  fireEvent.click(screen.getByTestId("story-card-tara_monsoon"));
  flush();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  const sawFinale = screen.getByTestId("story-finale") !== null;
  const stopsBeforeHome = audio.stopMusicCalls;
  fireEvent.click(screen.getByTestId("finale-home-btn"));
  flush();
  const earnedStar = screen.getByTestId("story-card-tara_monsoon").querySelector('[data-earned="true"]') !== null;
  fireEvent.click(screen.getByTestId("activity-safari"));
  flush();
  const sawGame = screen.getByTestId("cove-play") !== null;
  fireEvent.click(screen.getByTestId("cove-home-btn"));
  flush();

  // Assert: earned star shown, music stopped, and both worlds return Home
  assert(sawFinale && earnedStar, "expected finale and earned star on tara_monsoon");
  assert(audio.stopMusicCalls > stopsBeforeHome, "expected stopMusic on exit");
  assert(sawGame && screen.getByTestId("unified-home") !== null, "expected clean return from game");
});

await runTest("app_unifiedParentModal_showsBothCoveAndStoryStarsAndResetsBoth", () => {
  // Arrange: state with both Letter Cove progress and Storytime stars
  const state = createDefaultAppState();
  state.coveProgress = {
    ...state.coveProgress,
    stars: 5,
    hatchedCritters: ["cat", "dog"],
    completedStories: [0],
  };
  state.storyStars = { tara_monsoon: true, bram_kite: true };
  state.wordLang = "both";
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialState={state}
      theaterAudio={new RecordingTheaterAudio()}
      seed={2026}
    />
  ));

  // Act: open Parent Settings, switch language to Kannada, and trigger two-tap reset
  fireEvent.click(screen.getByTestId("home-settings-btn"));
  flush();
  const beforeReset = {
    stars: screen.getByTestId("stat-stars").textContent,
    stories: screen.getByTestId("stat-storytime-stars").textContent,
  };
  fireEvent.click(screen.getByTestId("parent-lang-kn"));
  flush();
  fireEvent.click(screen.getByTestId("reset-progress-btn"));
  flush();
  fireEvent.click(screen.getByTestId("reset-confirm-btn"));
  flush();

  // Assert: both counters reset while Kannada preference stayed selected
  assert(beforeReset.stars?.includes("5") && beforeReset.stories?.includes("2/4"), "expected initial stats");
  assert(screen.getByTestId("stat-stars").textContent?.includes("0"), "expected game stars reset");
  assert(screen.getByTestId("stat-storytime-stars").textContent?.includes("0/4"), "expected 0/4 after reset");
  assert(screen.getByTestId("parent-lang-kn").getAttribute("aria-pressed") === "true", "expected Kannada preserved");
});

await runTest("loadAppState_legacyStorageKeys_migratesCrittersStarsSwitchesAndLangOnce", () => {
  // Arrange: populate legacy keys
  localStorage.setItem(
    "letter_cove_solid_progress_v1",
    JSON.stringify({ stars: 11, hatchedCritters: ["cat", "frog"], completedStories: [0, 2] }),
  );
  localStorage.setItem("lc_voice", "1");
  localStorage.setItem("lc_sfx", "0");
  localStorage.setItem("lc_music", "1");
  localStorage.setItem("lc_mute", "0");
  localStorage.setItem(
    "aadhyaa_storytime_theater_v1",
    JSON.stringify({ sound: true, wordLang: "kn", stars: { tara_monsoon: true } }),
  );

  // Act: load unified app state
  const migrated = loadAppState();

  // Assert: migrated cleanly to v2
  assert(migrated.coveProgress.stars === 11, "expected 11 migrated cove stars");
  assert(migrated.switches.sfx === false, "expected migrated sfx=false");
  assert(migrated.wordLang === "kn", "expected migrated Kannada wordLang");
  assert(migrated.storyStars.tara_monsoon === true, "expected migrated story star");
  assert(localStorage.getItem(APP_STORAGE_KEY) !== null, "expected v2 key persisted");
});

await runTest("router_urlQueryParams_deepLinksStoryActivityAndLangCleanly", () => {
  // Arrange: set counting activity URL
  window.history.replaceState(null, "", "/?activity=counting");

  // Act: parse query params and render deep-linked activity
  const storyParsed = parseUrlState("?story=tara_monsoon&lang=both");
  const actParsed = parseUrlState("?activity=dino&lang=kn");
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialState={createDefaultAppState()}
      theaterAudio={new RecordingTheaterAudio()}
      seed={99}
    />
  ));

  // Assert: all route parses and deep-linked board match expectations
  assert(storyParsed.route.view === "story" && storyParsed.route.storyId === "tara_monsoon", "expected story deep link");
  assert(storyParsed.lang === "both", "expected lang=both");
  assert(actParsed.route.view === "activity" && actParsed.route.activityId === "dino", "expected activity deep link");
  assert(parseUrlState("?activity=not_a_game").route.view === "home", "unknown activity falls back to home");
  assert(routeToRelativeUrl({ view: "story", storyId: "bram_kite" }, "/", "") === "/?story=bram_kite", "expected story URL");
  assert(routeToRelativeUrl({ view: "home" }, "/", "?story=bram_kite&lang=kn") === "/", "expected clean home URL");
  assert(screen.getByTestId("board-counting") !== null, "expected counting board");
});

await runTest("app_popstateAfterManualLangSwitch_preservesUserWordLang", () => {
  // Arrange: boot on ?story=tara_monsoon&lang=kn deep link
  window.history.replaceState(null, "", "/?story=tara_monsoon&lang=kn");
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialStories={{ tara_monsoon: FIXTURE_TARA_STORY }}
      initialState={createDefaultAppState()}
      theaterAudio={new RecordingTheaterAudio()}
      seed={2026}
    />
  ));

  // Act: exit via 2-tap guard, switch language to EN, simulate popstate back & exit again
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();
  const initialSearch = window.location.search;
  const initialLabel = screen.getByTestId("word-lang-toggle").textContent;
  fireEvent.click(screen.getByTestId("word-lang-toggle"));
  flush();
  window.history.replaceState(null, "", "/?story=tara_monsoon&lang=kn");
  window.dispatchEvent(new PopStateEvent("popstate"));
  flush();
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();

  // Assert: startup lang stripped and manual EN selection survived popstate
  assert(initialSearch === "", `expected startup lang stripped, got "${initialSearch}"`);
  assert(initialLabel === "Kannada", "expected kn initially");
  assert(screen.getByTestId("word-lang-toggle").textContent === "EN", "expected EN preserved");
});

await runTest("homeScreen_playedActivity_showsLevelBadgeWhileUnplayedStaysClean", () => {
  // Arrange: mark dino as played at Tier 3
  const state = createDefaultAppState();
  state.coveProgress = {
    ...state.coveProgress,
    activities: {
      ...state.coveProgress.activities,
      dino: { ...state.coveProgress.activities.dino, tier: 3, roundsPlayed: 4, cleanSolves: 3 },
    },
  };

  // Act: render unified Home screen
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialState={state}
      theaterAudio={new RecordingTheaterAudio()}
      seed={2026}
    />
  ));

  // Assert: played card shows Lv 3 badge while unplayed omits badge
  assert(screen.getByTestId("level-badge-dino").textContent === "Lv 3", "expected Lv 3 on dino");
  assert(screen.queryByTestId("level-badge-counting") === null, "expected no badge on counting");
});

await runTest("app_visibilityHiddenAndPageHide_stopSpeechAndMusicCleanly", () => {
  // Arrange: mount unified App with audio spy
  const audio = new RecordingTheaterAudio();
  const prevHidden = Object.getOwnPropertyDescriptor(document, "hidden");
  let isHidden = false;
  Object.defineProperty(document, "hidden", { configurable: true, get: () => isHidden });
  let stopSpeechCalls = 0;
  const origStopSpeech = audio.stopSpeech.bind(audio);
  audio.stopSpeech = () => {
    stopSpeechCalls++;
    origStopSpeech();
  };
  try {
    render(() => (
      <App
        initialCatalog={FIXTURE_CATALOG}
        initialState={createDefaultAppState()}
        theaterAudio={audio}
        seed={2026}
      />
    ));

    // Act: hide tab then fire pagehide
    isHidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    const stopsAfterHide = stopSpeechCalls;
    const musicBeforePageHide = audio.stopMusicCalls;
    window.dispatchEvent(new Event("pagehide"));

    // Assert: visibilitychange halted speech and pagehide halted music too
    assert(stopsAfterHide >= 1, "expected stopSpeech on visibilitychange hidden");
    assert(audio.stopMusicCalls > musicBeforePageHide, "expected stopMusic on pagehide");
  } finally {
    if (prevHidden) Object.defineProperty(document, "hidden", prevHidden);
    else delete (document as { hidden?: boolean }).hidden;
  }
});

await runTest("app_navigation_updatesDocumentTitleAcrossHomeStoryAndActivity", () => {
  // Arrange: render unified App with catalog fixture
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialStories={{ tara_monsoon: FIXTURE_TARA_STORY }}
      initialState={createDefaultAppState()}
      theaterAudio={new RecordingTheaterAudio()}
      seed={2026}
    />
  ));
  const homeTitle = document.title;

  // Act: navigate to a story, back Home, then into an activity
  fireEvent.click(screen.getByTestId("story-card-tara_monsoon"));
  flush();
  const storyTitle = document.title;
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();
  fireEvent.click(screen.getByTestId("exit-btn"));
  flush();
  fireEvent.click(screen.getByTestId("activity-dino"));
  flush();
  const activityTitle = document.title;
  fireEvent.click(screen.getByTestId("cove-home-btn"));
  flush();

  // Assert: document.title tracks active view and restores Home title on exit
  assert(homeTitle === "Aadhyaa's World", `expected home title, got '${homeTitle}'`);
  assert(storyTitle === "Story 4 · Aadhyaa's World", `got '${storyTitle}'`);
  assert(activityTitle === "Dino Compare · Aadhyaa's World", `got '${activityTitle}'`);
  assert(document.title === "Aadhyaa's World", `expected restored home title, got '${document.title}'`);
});

await runTest("homeScreen_earnedStoryStars_showsCompactPillOnlyWhenEarned", () => {
  // Arrange: render empty stars first, then with two valid catalog stars and one stale key
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialState={createDefaultAppState()}
      theaterAudio={new RecordingTheaterAudio()}
      seed={2026}
    />
  ));
  const hiddenInitially = screen.queryByTestId("home-story-stars") === null;
  cleanup();

  const earned = createDefaultAppState();
  earned.storyStars = { tara_monsoon: true, good_friends: true, retired_story: true };
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialState={earned}
      theaterAudio={new RecordingTheaterAudio()}
      seed={2026}
    />
  ));

  // Assert: pill hidden at 0 stars and counts only catalog stories once earned
  assert(hiddenInitially, "expected star pill hidden before earning a story star");
  assert(screen.getByTestId("home-story-stars").textContent?.trim() === "★ 2/4", "expected ★ 2/4 pill");
});
