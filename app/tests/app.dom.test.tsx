import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { assert, runTest as runCoreTest } from "@aadhyaa/core";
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

  constructor() {
    super();
    this.setEnabled(false);
  }

  override speak(req: SpeechRequest): void {
    this.spoken.push(req);
    req.onDone?.();
  }
}

const STORY_IDS = [
  "milo_tiger",
  "kiki_wagon",
  "piku_stones",
  "toto_painting",
  "kiki_brave_no",
  "piku_teacup",
  "toto_tower",
  "rocco_treasure_map",
] as const;

const FIXTURE_STORIES: CatalogStory[] = STORY_IDS.map((id, idx) => ({
  id,
  title: `Story ${idx + 1}`,
  theme_color: "#e67e22",
  backdrop: "bg_hillside",
  hero_puppet: "milo",
  co_puppet: "kiki",
  prop_icon: "prop_lantern",
  spoken_title: `Story ${idx + 1}!`,
}));

const FIXTURE_CATALOG: StoryCatalog = {
  schema_version: 1,
  host: "barnaby",
  puppet_reactions: { milo: "Hi Aadhyaa!" },
  prop_reactions: { prop_lantern: "Glow!" },
  stories: FIXTURE_STORIES,
};

const FIXTURE_MILO_STORY: StoryDef = {
  schema_version: 1,
  id: "milo_tiger",
  title: "Milo & the Lantern on Tiger Hill",
  entry: "b1",
  nodes: {
    b1: {
      kind: "beat",
      backdrop: "bg_hillside",
      time_of_day: "morning",
      atmosphere: "sunbeams",
      speaker: "milo",
      text: "Good morning!",
      stage: { puppets: [{ id: "milo", x: 35, y: 0, motion: "wave" }] },
      next: "end",
    },
    end: {
      kind: "curtain_call",
      takeaway_rhyme: "Hooray!",
    },
  },
};

const resetEnv = (): void => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
};

const runTest = (name: string, body: () => void | Promise<void>): Promise<void> =>
  runCoreTest(name, body, resetEnv);

await runTest("App_unifiedHome_rendersAllEightStoriesSixReadingSixMathAndNoLauncherLink", () => {
  // Arrange + Act: render unified App on Home screen
  const audio = new RecordingTheaterAudio();
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialState={createDefaultAppState()}
      theaterAudio={audio}
      seed={2026}
    />
  ));

  // Assert: unified Home has 8 stories, 6 reading, 6 math, Barnaby, Sound, Settings, no launcher back button
  assert(screen.getByTestId("unified-home") !== null, "expected unified-home root");
  assert(document.querySelectorAll('[data-testid^="story-card-"]').length === 8, "expected 8 stories");
  assert(
    screen.getByTestId("home-section-reading").querySelectorAll('[data-testid^="activity-"]').length === 6,
    "expected 6 reading cards",
  );
  assert(
    screen.getByTestId("home-section-math").querySelectorAll('[data-testid^="activity-"]').length === 6,
    "expected 6 math cards",
  );
  assert(screen.queryByTestId("launcher-home-btn") === null, "unified root home must not show launcher link");
  assert(screen.getByTestId("home-sound-btn") !== null, "missing Sound button");
  assert(screen.getByTestId("home-settings-btn") !== null, "missing Settings button");

  // Act: tap Barnaby on Home screen
  fireEvent.click(screen.getByTestId("home-barnaby"));
  flush();

  // Assert: Barnaby speaks the pre-baked unified welcome line
  assert(
    audio.spoken.some(
      (req) =>
        req.text === "Welcome to Aadhyaa's World! Tap a story or pick a fun reading or math game!",
    ),
    "expected Barnaby unified welcome line",
  );
});

await runTest("App_storyAndGameLaunches_roundTripCleanlyBackToUnifiedHome", () => {
  // Arrange: render unified App with preloaded milo_tiger story
  const audio = new RecordingTheaterAudio();
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialStories={{ milo_tiger: FIXTURE_MILO_STORY }}
      initialState={createDefaultAppState()}
      theaterAudio={audio}
      seed={2026}
    />
  ));

  // Act: open story -> finish beat -> earn star -> return to Home
  fireEvent.click(screen.getByTestId("story-card-milo_tiger"));
  flush();
  assert(screen.getByTestId("theater-play") !== null, "expected full-screen story player");
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  assert(screen.getByTestId("curtain-call") !== null, "expected curtain call");
  fireEvent.click(screen.getByTestId("back-to-shelf"));
  flush();

  // Assert: returned to unified Home with earned gold star on milo_tiger
  assert(screen.getByTestId("unified-home") !== null, "expected return to unified Home");
  const starBadge = screen
    .getByTestId("story-card-milo_tiger")
    .querySelector('[data-earned="true"]');
  assert(starBadge !== null, "expected earned gold star on completed story card");

  // Act: open a Letter Cove reading game and return to unified Home
  fireEvent.click(screen.getByTestId("activity-safari"));
  flush();
  assert(screen.getByTestId("cove-play") !== null, "expected Letter Cove gameplay stage");
  fireEvent.click(screen.getByTestId("cove-home-btn"));
  flush();

  // Assert: returned to unified Home cleanly
  assert(screen.getByTestId("unified-home") !== null, "expected return to unified Home from game");
});

await runTest("App_unifiedParentModal_showsBothCoveAndStoryStarsAndResetsBoth", () => {
  // Arrange: state with both Letter Cove progress and Storytime stars
  const state = createDefaultAppState();
  state.coveProgress = {
    ...state.coveProgress,
    stars: 5,
    hatchedCritters: ["cat", "dog"],
    completedStories: [0],
  };
  state.storyStars = { milo_tiger: true, kiki_wagon: true };
  state.wordLang = "both";
  const audio = new RecordingTheaterAudio();
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialState={state}
      theaterAudio={audio}
      seed={2026}
    />
  ));

  // Act: open Parent Settings
  fireEvent.click(screen.getByTestId("home-settings-btn"));
  flush();

  // Assert: displays Cove stats, Storytime stars, and Word-Pop language controls
  assert(screen.getByTestId("stat-stars").textContent?.includes("5"), "expected 5 game stars");
  assert(screen.getByTestId("stat-critters").textContent?.includes("2/18"), "expected 2/18 critters");
  assert(screen.getByTestId("stat-stories").textContent?.includes("1/8"), "expected 1/8 mini-stories");
  assert(
    screen.getByTestId("stat-storytime-stars").textContent?.includes("2/8"),
    "expected 2/8 storybooks",
  );
  assert(
    screen.getByTestId("parent-lang-both").getAttribute("aria-pressed") === "true",
    "expected EN + ಕ selected in Parent Settings",
  );

  // Act: switch Word-Pop language to Kannada and trigger two-tap progress reset
  fireEvent.click(screen.getByTestId("parent-lang-kn"));
  flush();
  fireEvent.click(screen.getByTestId("reset-progress-btn"));
  flush();
  fireEvent.click(screen.getByTestId("reset-confirm-btn"));
  flush();

  // Assert: both Cove stars and Storytime stars reset to 0 while language stays Kannada
  assert(screen.getByTestId("stat-stars").textContent?.includes("0"), "expected game stars reset to 0");
  assert(
    screen.getByTestId("stat-storytime-stars").textContent?.includes("0/8"),
    "expected storybooks reset to 0/8",
  );
  assert(
    screen.getByTestId("parent-lang-kn").getAttribute("aria-pressed") === "true",
    "expected Kannada language preserved after reset",
  );
});

await runTest("loadAppState_legacyStorageKeys_migratesCrittersStarsSwitchesAndLangOnce", () => {
  // Arrange: populate legacy keys with no v2 unified key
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
    JSON.stringify({ sound: true, wordLang: "kn", stars: { milo_tiger: true, piku_stones: true } }),
  );

  // Act: load unified app state
  const migrated = loadAppState();

  // Assert: all legacy progress, switches, language, and story stars preserved and written to v2
  assert(migrated.coveProgress.stars === 11, "expected 11 migrated cove stars");
  assert(migrated.coveProgress.hatchedCritters.length === 2, "expected 2 migrated critters");
  assert(migrated.coveProgress.completedStories.length === 2, "expected 2 migrated mini-stories");
  assert(migrated.switches.sfx === false, "expected migrated sfx=false");
  assert(migrated.switches.voice === true && migrated.switches.muted === false, "expected voice on");
  assert(migrated.wordLang === "kn", "expected migrated Kannada wordLang");
  assert(migrated.storyStars.milo_tiger === true && migrated.storyStars.piku_stones === true, "expected migrated story stars");
  assert(localStorage.getItem(APP_STORAGE_KEY) !== null, "expected migrated state persisted to v2 key");
});

await runTest("router_urlQueryParams_deepLinksStoryActivityAndLangCleanly", () => {
  // Arrange + Act + Assert: parse story, activity, invalid activity, and lang query strings
  const storyParsed = parseUrlState("?story=milo_tiger&lang=both");
  assert(storyParsed.route.view === "story" && storyParsed.route.storyId === "milo_tiger", "expected story deep link");
  assert(storyParsed.lang === "both", "expected lang=both");

  const actParsed = parseUrlState("?activity=dino&lang=kn");
  assert(actParsed.route.view === "activity" && actParsed.route.activityId === "dino", "expected activity deep link");
  assert(actParsed.lang === "kn", "expected lang=kn");

  const fallbackParsed = parseUrlState("?activity=not_a_game");
  assert(fallbackParsed.route.view === "home", "unknown activity must fall back to home");

  assert(routeToRelativeUrl({ view: "story", storyId: "kiki_wagon" }, "/", "") === "/?story=kiki_wagon", "expected story URL");
  assert(routeToRelativeUrl({ view: "home" }, "/", "?story=kiki_wagon&lang=kn") === "/", "expected clean home URL without startup lang");
  assert(
    routeToRelativeUrl({ view: "story", storyId: "kiki_wagon" }, "/", "?lang=kn&ref=home") === "/?ref=home&story=kiki_wagon",
    "expected lang stripped while unrelated params preserved",
  );

  // Deep-link mount verification for ?activity=counting
  window.history.replaceState(null, "", "/?activity=counting");
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialState={createDefaultAppState()}
      theaterAudio={new RecordingTheaterAudio()}
      seed={99}
    />
  ));
  assert(screen.getByTestId("board-counting") !== null, "expected counting board from ?activity=counting");
});

await runTest("App_popstateAfterManualLangSwitch_preservesUserWordLang", () => {
  // Arrange: boot app on a ?story=...&lang=kn deep link
  window.history.replaceState(null, "", "/?story=milo_tiger&lang=kn");
  const audio = new RecordingTheaterAudio();
  render(() => (
    <App
      initialCatalog={FIXTURE_CATALOG}
      initialStories={{ milo_tiger: FIXTURE_MILO_STORY }}
      initialState={createDefaultAppState()}
      theaterAudio={audio}
      seed={2026}
    />
  ));
  assert(screen.getByTestId("theater-play") !== null, "expected deep-linked story");

  // Act: return Home (stripping ?lang=kn), switch language manually to EN, then simulate browser Back to ?story=...&lang=kn
  fireEvent.click(screen.getByTestId("home-btn"));
  flush();
  assert(window.location.search === "", `expected startup lang stripped on Home, got "${window.location.search}"`);
  assert(
    screen.getByTestId("word-lang-toggle").textContent === "ಕನ್ನಡ",
    "expected startup lang=kn initially active",
  );
  fireEvent.click(screen.getByTestId("word-lang-toggle"));
  flush();
  assert(screen.getByTestId("word-lang-toggle").textContent === "EN", "expected manual switch to EN");
  window.history.replaceState(null, "", "/?story=milo_tiger&lang=kn");
  window.dispatchEvent(new PopStateEvent("popstate"));
  flush();
  assert(screen.getByTestId("theater-play") !== null, "expected popstate to restore story route");
  fireEvent.click(screen.getByTestId("home-btn"));
  flush();

  // Assert: manual EN selection survived popstate without reverting to kn
  assert(
    screen.getByTestId("word-lang-toggle").textContent === "EN",
    `expected EN preserved after popstate, got "${screen.getByTestId("word-lang-toggle").textContent}"`,
  );
});

await runTest("HomeScreen_playedActivity_showsLevelBadgeWhileUnplayedStaysClean", () => {
  // Arrange: mark dino as played at Tier 3 while counting stays unplayed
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

  // Assert: played card shows Lv 3 badge while unplayed card omits badge
  assert(screen.getByTestId("level-badge-dino").textContent === "Lv 3", "expected Lv 3 badge on dino");
  assert(screen.queryByTestId("level-badge-counting") === null, "expected no badge on unplayed counting");
});
