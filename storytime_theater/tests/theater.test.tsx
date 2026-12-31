import { createSignal, flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { assert, runTest as runCoreTest } from "@aadhyaa/core";
import { TheaterApp } from "@aadhyaa/storytime_ui";
import { TheaterAudio, type SpeechRequest } from "../audio/sound";
import { savePrefs } from "../model/storage";
import type { StoryCatalog, StoryDef } from "../model/types";

class RecordingAudio extends TheaterAudio {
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

class ManualSpeechAudio extends TheaterAudio {
  readonly spoken: SpeechRequest[] = [];
  private pending: SpeechRequest | null = null;

  constructor() {
    super();
    this.setEnabled(false);
  }

  override stopSpeech(): void {
    this.pending = null;
  }

  override speak(req: SpeechRequest): void {
    this.spoken.push(req);
    this.pending = req;
  }

  finishCurrent(): void {
    const active = this.pending;
    this.pending = null;
    active?.onDone?.();
    flush();
  }
}

const FIXTURE_CATALOG: StoryCatalog = {
  schema_version: 1,
  host: "barnaby",
  puppet_reactions: { milo: "Baa-haa! Hi Aadhyaa!" },
  prop_reactions: { prop_lantern: "Flicker-glow! A warm golden lantern!" },
  stories: [
    {
      id: "demo",
      title: "Demo Story",
      theme_color: "#e67e22",
      backdrop: "bg_twilight_hill",
      hero_puppet: "milo",
      co_puppet: "stripes",
      prop_icon: "prop_lantern",
      spoken_title: "Demo!",
    },
  ],
};

const FIXTURE_STORY: StoryDef = {
  schema_version: 1,
  id: "demo",
  title: "Demo Story",
  entry: "b1",
  nodes: {
    b1: {
      kind: "beat",
      backdrop: "bg_hillside",
      time_of_day: "morning",
      atmosphere: "sunbeams",
      speaker: "milo",
      text: "Good morning!",
      word_pop: { text: "TIGER!", kn: "ಹುಲಿ!", style: "burst", slot: 1 },
      stage: {
        props: [{ id: "prop_lantern", x: 64, y: 0, motion: "glow" }],
        puppets: [
          { id: "milo", x: 28, y: 0, motion: "wave", enter: "pop" },
          { id: "babu", x: 76, y: 0, motion: "idle_breathe", enter: "pop", exit: "walk_right" },
        ],
      },
      next: "b2",
    },
    b2: {
      kind: "beat",
      backdrop: "bg_twilight_hill",
      time_of_day: "sunset",
      atmosphere: "fireflies",
      speaker: "milo",
      text: "Watch the glowing sunset!",
      stage: {
        props: [{ id: "prop_lantern", x: 52, y: 0, motion: "glow" }],
        puppets: [{ id: "milo", x: 62, y: 0, facing: "left", travel: "hop", motion: "hop_happy" }],
      },
      next: "p1",
    },
    p1: {
      kind: "pause",
      pause_kind: "decide",
      prompt: "What should Milo do?",
      choices: [
        {
          id: "tricky",
          outcome: "tricky_rewind",
          spoken: "Hide!",
          art: { badge: "badge_not_good", puppet: "milo_worried" },
          uhoh_node: "s1_uhoh_1",
        },
        {
          id: "wise",
          outcome: "wise",
          spoken: "Tell truth!",
          art: { badge: "badge_good", puppet: "milo" },
          reply: "Bravo!",
          next: "b3_night",
        },
      ],
    },
    s1_uhoh_1: {
      kind: "beat",
      branch: "uhoh",
      backdrop: "bg_twilight_hill",
      time_of_day: "twilight",
      atmosphere: "fireflies",
      speaker: "narrator",
      text: "Oops one!",
      stage: { puppets: [{ id: "milo", x: 40, expr: "worried", motion: "wobble_uhoh" }] },
      next: "s1_uhoh_2",
    },
    s1_uhoh_2: {
      kind: "beat",
      branch: "uhoh",
      backdrop: "bg_rainy_garden",
      atmosphere: "raindrops",
      speaker: "narrator",
      text: "Oops two!",
      stage: { puppets: [{ id: "milo", x: 40, expr: "worried", motion: "droop_sad" }] },
      rewind_to: "p1",
      rewind_prompt: "Custom rewind line!",
    },
    b3_night: {
      kind: "beat",
      backdrop: "bg_starry_camp",
      time_of_day: "night",
      atmosphere: "stars",
      speaker: "milo",
      text: "Good night stars!",
      stage: { puppets: [{ id: "milo", x: 50, motion: "spin_joy" }] },
      next: "end",
    },
    end: {
      kind: "curtain_call",
      takeaway_rhyme: "Great job!",
    },
  },
};

const runTest = (name: string, body: () => void | Promise<void>): Promise<void> =>
  runCoreTest(name, body, cleanup);

await runTest("TheaterApp_beatSpeaking_hidesNextButtonUntilSpeechFinishesAndHasZeroSticks", () => {
  // Arrange: mount TheaterApp with controllable speech so beat 1 stays mid-speech
  const audio = new ManualSpeechAudio();
  const { container } = render(() => (
    <TheaterApp initialCatalog={FIXTURE_CATALOG} initialStory={FIXTURE_STORY} audio={audio} />
  ));

  // Assert: zero popsicle sticks on stage, sky layer renders morning, next button hidden while speaking
  assert(
    container.querySelectorAll('[class*="stick"]').length === 0,
    "expected zero popsicle stick elements on stage",
  );
  assert(
    screen.getByTestId("sky-layer").getAttribute("data-time-of-day") === "morning",
    "expected morning time-of-day on beat 1",
  );
  assert(
    screen.queryByTestId("next-btn") === null,
    "next button must stay hidden while beat is speaking",
  );

  // Act: complete beat 1 speech
  audio.finishCurrent();

  // Assert: next button appears once onDone fires
  assert(screen.getByTestId("next-btn") !== null, "expected next button after speech finishes");

  // Act: replay voice on beat 1
  fireEvent.click(screen.getByTestId("replay-voice-btn"));
  flush();

  // Assert: next button hides again during replay until speech completes
  assert(screen.queryByTestId("next-btn") === null, "expected next button hidden during replay");
  audio.finishCurrent();
  assert(screen.getByTestId("next-btn") !== null, "expected next button after replay finishes");
});

await runTest("TheaterApp_midNarrationPuppetTap_unlocksNextButtonWithoutSoftLock", () => {
  // Arrange: mount TheaterApp mid-speech on beat 1
  const audio = new ManualSpeechAudio();
  const { container } = render(() => (
    <TheaterApp initialCatalog={FIXTURE_CATALOG} initialStory={FIXTURE_STORY} audio={audio} />
  ));
  assert(screen.queryByTestId("next-btn") === null, "next button must start hidden during speech");

  // Act: tap Milo mid-narration, then finish Milo's reaction speech
  const milo = container.querySelector('[data-puppet="milo"]') as HTMLButtonElement | null;
  assert(milo !== null, "expected milo puppet");
  fireEvent.click(milo);
  flush();
  assert(screen.queryByTestId("next-btn") === null, "next button waits for puppet reaction");
  audio.finishCurrent();

  // Assert: next button appears instead of soft-locking
  assert(screen.getByTestId("next-btn") !== null, "expected next button unlocked after mid-beat tap");
});

await runTest("TheaterApp_midUhOhPropTap_advancesToNextUhOhAndRewindWithoutSoftLock", async () => {
  // Arrange: advance to pause node with manual speech control and fast autoAdvanceMs
  const audio = new ManualSpeechAudio();
  const { container } = render(() => (
    <TheaterApp
      initialCatalog={FIXTURE_CATALOG}
      initialStory={FIXTURE_STORY}
      audio={audio}
      timing={{ autoAdvanceMs: 20, mutedBeatDwellMs: 20 }}
    />
  ));
  audio.finishCurrent();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  audio.finishCurrent();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  fireEvent.click(screen.getByTestId("choice-tricky"));
  flush();

  // Act: tap lantern prop while uhoh beat 1 is still speaking, then finish reaction
  const propBtn = container.querySelector('[data-prop="prop_lantern"]') as HTMLButtonElement | null;
  assert(propBtn !== null, "expected lantern prop during uhoh beat 1");
  fireEvent.click(propBtn);
  flush();
  audio.finishCurrent();
  await new Promise((resolve) => setTimeout(resolve, 45));
  flush();

  // Assert: advanced cleanly to uhoh beat 2 (raindrops) and then to rewind crank
  assert(
    screen.getByTestId("atmosphere-layer").getAttribute("data-atmosphere") === "raindrops",
    "expected advance to uhoh beat 2 after mid-uhoh prop tap",
  );
  audio.finishCurrent();
  await new Promise((resolve) => setTimeout(resolve, 45));
  flush();
  assert(screen.getByTestId("rewind-crank") !== null, "expected rewind crank after uhoh beat 2");
});

await runTest("TheaterApp_muteDuringReply_schedulesReadableDwellAndAdvances", async () => {
  // Arrange: controlled soundEnabled signal starting enabled, advance to reply phase mid-speech
  const audio = new ManualSpeechAudio();
  const [soundOn, setSoundOn] = createSignal(true);
  render(() => (
    <TheaterApp
      initialCatalog={FIXTURE_CATALOG}
      initialStory={FIXTURE_STORY}
      audio={audio}
      soundEnabled={soundOn}
      timing={{ autoAdvanceMs: 25, mutedBeatDwellMs: 25 }}
    />
  ));
  audio.finishCurrent();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  audio.finishCurrent();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  fireEvent.click(screen.getByTestId("choice-wise"));
  flush();

  // Act: mute while reply narration is still in progress
  setSoundOn(false);
  flush();
  await new Promise((resolve) => setTimeout(resolve, 55));
  flush();

  // Assert: reply auto-advanced to b3_night instead of stranding the user
  assert(
    screen.getByTestId("sky-layer").getAttribute("data-time-of-day") === "night",
    "expected night beat after muting mid-reply",
  );
});

await runTest("TheaterApp_beatTransition_preservesActorDomNodeMovesSmoothlyAndExitsDeparting", () => {
  // Arrange: mount TheaterApp on beat 1 where milo (28%) and babu (76%) are on stage
  const audio = new RecordingAudio();
  const { container } = render(() => (
    <TheaterApp initialCatalog={FIXTURE_CATALOG} initialStory={FIXTURE_STORY} audio={audio} />
  ));
  const miloBefore = container.querySelector('[data-puppet="milo"]') as HTMLButtonElement | null;
  const babuBefore = container.querySelector('[data-puppet="babu"]') as HTMLButtonElement | null;
  assert(miloBefore !== null && babuBefore !== null, "expected milo and babu on beat 1");

  // Act: advance to beat 2 (milo moves to 62%, babu exits, sky shifts to sunset)
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();

  // Assert: milo is the exact same DOM node at 62%, babu transitions to exiting, sky shifts to sunset
  const miloAfter = container.querySelector('[data-puppet="milo"]') as HTMLButtonElement | null;
  const babuAfter = container.querySelector('[data-puppet="babu"]') as HTMLButtonElement | null;
  assert(miloBefore === miloAfter, "expected milo DOM element to persist without remounting");
  assert(miloAfter?.style.left === "62%", `expected milo at 62%, got ${miloAfter?.style.left}`);
  assert(miloAfter?.getAttribute("data-moving") === "true", "expected milo moving state during travel");
  assert(babuBefore === babuAfter, "expected departing babu to stay mounted during exit walk");
  assert(
    babuAfter?.getAttribute("data-lifecycle") === "exiting",
    `expected babu data-lifecycle=exiting, got ${babuAfter?.getAttribute("data-lifecycle")}`,
  );
  assert(
    screen.getByTestId("sky-layer").getAttribute("data-time-of-day") === "sunset",
    "expected sunset time-of-day on beat 2",
  );
});

await runTest("TheaterApp_beatOne_rendersAtmosphereTappablePropWordPopAndNextButton", () => {
  // Arrange: mount TheaterApp on beat 1
  const audio = new RecordingAudio();
  const { container } = render(() => (
    <TheaterApp initialCatalog={FIXTURE_CATALOG} initialStory={FIXTURE_STORY} audio={audio} />
  ));

  // Act: tap the interactive lantern prop on stage
  const propBtn = container.querySelector('[data-prop="prop_lantern"]') as HTMLButtonElement | null;
  assert(propBtn !== null, "expected lantern prop button");
  fireEvent.click(propBtn);
  flush();

  // Assert: WordPop, sunbeams atmosphere, Next button, and prop reaction all work
  assert(screen.getByTestId("word-pop").textContent === "TIGER!", "expected TIGER! WordPop");
  assert(
    screen.getByTestId("atmosphere-layer").getAttribute("data-atmosphere") === "sunbeams",
    "expected sunbeams atmosphere",
  );
  assert(screen.getByTestId("next-btn") !== null, "expected next button");
  assert(propBtn.getAttribute("data-bounced") === "true", "expected prop bounce on tap");
  assert(
    audio.spoken.some((req) => req.text === FIXTURE_CATALOG.prop_reactions?.prop_lantern),
    "expected prop reaction speech",
  );
});

await runTest("TheaterApp_pauseNode_rendersCaptionFreeChoiceDockWithoutNextButton", () => {
  // Arrange: mount TheaterApp and advance through beats 1 and 2 to pause
  const audio = new RecordingAudio();
  render(() => (
    <TheaterApp initialCatalog={FIXTURE_CATALOG} initialStory={FIXTURE_STORY} audio={audio} />
  ));

  // Act: advance to pause node
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();

  // Assert: choice dock is caption-free and next button is hidden during pause
  const tray = screen.getByRole("group", { name: "Story choices" });
  assert(tray.textContent?.trim() === "", "choice dock must stay 100% caption-free");
  assert(screen.queryByTestId("next-btn") === null, "next button must stay hidden during pause");
});

await runTest("TheaterApp_trickyChoiceMultiBeatChain_autoAdvancesToRewindAndRestoresStage", async () => {
  // Arrange: advance to pause node with fast test autoAdvanceMs
  const audio = new RecordingAudio();
  render(() => (
    <TheaterApp
      initialCatalog={FIXTURE_CATALOG}
      initialStory={FIXTURE_STORY}
      audio={audio}
      timing={{ autoAdvanceMs: 20, mutedBeatDwellMs: 20 }}
    />
  ));
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();

  // Act: pick tricky -> uhoh beat 1 (twilight) auto-advances -> uhoh beat 2 (raindrops) -> rewind
  fireEvent.click(screen.getByTestId("choice-tricky"));
  flush();
  assert(screen.queryByTestId("next-btn") === null, "next button must stay hidden during uhoh");
  assert(
    screen.getByTestId("sky-layer").getAttribute("data-time-of-day") === "twilight",
    "expected twilight on uhoh beat 1",
  );
  await new Promise((resolve) => setTimeout(resolve, 45));
  flush();
  assert(
    screen.getByTestId("atmosphere-layer").getAttribute("data-atmosphere") === "raindrops",
    "expected raindrops on uhoh beat 2",
  );
  await new Promise((resolve) => setTimeout(resolve, 45));
  flush();
  const crank = screen.getByTestId("rewind-crank");
  const rewindSpeech = audio.spoken[audio.spoken.length - 1];
  assert(rewindSpeech.text === "Custom rewind line!", "expected story-specific rewind prompt");
  assert(
    rewindSpeech.audioKey === undefined,
    "story-specific rewind prompt must leave audioKey undefined to match textClips",
  );
  fireEvent.click(crank);
  flush();
  await new Promise((resolve) => setTimeout(resolve, 700));
  flush();

  // Assert: returned to pause with pre-pause sunset/fireflies restored
  assert(screen.getByTestId("choice-tray") !== null, "expected return to pause choice tray");
  assert(
    screen.getByTestId("atmosphere-layer").getAttribute("data-atmosphere") === "fireflies",
    "expected pre-pause fireflies atmosphere restored after rewind",
  );
  assert(
    screen.getByTestId("sky-layer").getAttribute("data-time-of-day") === "sunset",
    "expected pre-pause sunset time-of-day restored after rewind",
  );
});

await runTest("TheaterApp_wiseChoice_autoAdvancesReplyThroughNightBeatToCurtainCall", async () => {
  // Arrange: advance to pause node with fast autoAdvanceMs
  const audio = new RecordingAudio();
  render(() => (
    <TheaterApp
      initialCatalog={FIXTURE_CATALOG}
      initialStory={FIXTURE_STORY}
      audio={audio}
      timing={{ autoAdvanceMs: 20, mutedBeatDwellMs: 20 }}
    />
  ));
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();

  // Act: pick wise -> reply auto-advances to night beat -> advance to curtain call -> back to shelf
  fireEvent.click(screen.getByTestId("choice-wise"));
  flush();
  assert(screen.queryByTestId("next-btn") === null, "next button must stay hidden during reply");
  await new Promise((resolve) => setTimeout(resolve, 45));
  flush();
  assert(
    screen.getByTestId("sky-layer").getAttribute("data-time-of-day") === "night",
    "expected night time-of-day on b3_night",
  );
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  assert(screen.getByTestId("curtain-call") !== null, "expected curtain call overlay");
  fireEvent.click(screen.getByTestId("back-to-shelf"));
  flush();

  // Assert: story shelf renders after curtain call exit
  assert(screen.getByTestId("story-shelf") !== null, "expected story shelf");
});

await runTest("TheaterApp_mutedMode_dwellsBeforeShowingNextButtonWithoutInstantFlash", async () => {
  // Arrange: persist muted preference via savePrefs before mounting TheaterApp
  const audio = new RecordingAudio();
  savePrefs({ sound: false, wordLang: "en", stars: {} });
  try {
    render(() => (
      <TheaterApp
        initialCatalog={FIXTURE_CATALOG}
        initialStory={FIXTURE_STORY}
        audio={audio}
        timing={{ mutedBeatDwellMs: 45, autoAdvanceMs: 45 }}
      />
    ));

    // Assert: next button does not flash immediately in 0ms while muted
    assert(screen.queryByTestId("next-btn") === null, "muted beat must dwell before showing next");

    // Act: wait past mutedBeatDwellMs
    await new Promise((resolve) => setTimeout(resolve, 75));
    flush();

    // Assert: next button appears cleanly after dwell without speaking audio
    assert(screen.getByTestId("next-btn") !== null, "expected next button after muted beat dwell");
    assert(audio.spoken.length === 0, "expected zero audio speech calls while muted");
  } finally {
    savePrefs({ sound: true, wordLang: "en", stars: {} });
  }
});

await runTest("TheaterApp_defaultRewindAndShelfBarnaby_useFriendlyMagicWheelAndWelcomeLines", async () => {
  // Arrange: story whose rewind beat omits rewind_prompt so default shared fallback runs
  const defaultRewindStory: StoryDef = {
    ...FIXTURE_STORY,
    nodes: {
      ...FIXTURE_STORY.nodes,
      s1_uhoh_2: {
        kind: "beat",
        branch: "uhoh",
        backdrop: "bg_rainy_garden",
        atmosphere: "raindrops",
        speaker: "narrator",
        text: "Oops two!",
        stage: { puppets: [{ id: "milo", x: 40, expr: "worried", motion: "droop_sad" }] },
        rewind_to: "p1",
      },
    },
  };
  const audio = new RecordingAudio();
  render(() => (
    <TheaterApp
      initialCatalog={FIXTURE_CATALOG}
      initialStory={defaultRewindStory}
      audio={audio}
      timing={{ autoAdvanceMs: 20, mutedBeatDwellMs: 20 }}
    />
  ));

  // Act: advance to pause, trigger tricky rewind, then return to shelf and tap Barnaby
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  fireEvent.click(screen.getByTestId("choice-tricky"));
  flush();
  await new Promise((resolve) => setTimeout(resolve, 90));
  flush();
  const rewindSpeech = audio.spoken[audio.spoken.length - 1];
  fireEvent.click(screen.getByTestId("home-btn"));
  flush();
  fireEvent.click(screen.getByTestId("shelf-barnaby"));
  flush();
  const welcomeSpeech = audio.spoken[audio.spoken.length - 1];

  // Assert: default rewind hits shared/crank_prompt and shelf Barnaby uses friendly welcome text
  assert(rewindSpeech.audioKey === "shared/crank_prompt", "expected shared/crank_prompt audioKey");
  assert(
    rewindSpeech.text ===
      "Hmm, did that help? Spin our magic time wheel to go back and try another way!",
    `unexpected rewind fallback text: ${rewindSpeech.text}`,
  );
  assert(
    welcomeSpeech.text ===
      "Welcome to Storytime, Aadhyaa! Tap any storybook adventure to jump right in!",
    `unexpected shelf Barnaby text: ${welcomeSpeech.text}`,
  );
});

await runTest("StoryShelf_wordLangToggle_cyclesEnBothKannada", () => {
  // Arrange: render TheaterApp directly on Story Shelf
  const audio = new RecordingAudio();
  render(() => <TheaterApp initialCatalog={FIXTURE_CATALOG} audio={audio} />);
  const langBtn = screen.getByTestId("word-lang-toggle");
  const langLabel = () => langBtn.textContent;
  assert(langLabel() === "EN", `expected initial EN, got ${langLabel()}`);

  // Act + Assert: cycle EN -> EN + ಕ -> ಕನ್ನಡ
  fireEvent.click(langBtn);
  flush();
  assert(langLabel() === "EN + ಕ", `expected EN + ಕ, got ${langLabel()}`);
  fireEvent.click(langBtn);
  flush();
  assert(langLabel() === "ಕನ್ನಡ", `expected ಕನ್ನಡ, got ${langLabel()}`);
});

await runTest("TheaterAudio_resolveClipPath_matchesAudioKeyPipeColonAndNormalizedText", () => {
  const audio = new TheaterAudio();
  audio.setManifest({
    clips: { "words/word_tiger_en": "audio/baked/milo_tiger/s3_real_alarm_wp_tiger.mp3" },
    textClips: {
      "milo|Hello friends!": "audio/lines/milo_hello.mp3",
      "kiki:Watch out!": "audio/lines/kiki_watch.mp3",
    },
  });

  assert(
    audio.resolveClipPath({ text: "Tiger!", audioKey: "words/word_tiger_en" }) ===
      "audio/baked/milo_tiger/s3_real_alarm_wp_tiger.mp3",
    "expected audioKey clip match",
  );
  assert(
    audio.resolveClipPath({ speaker: "milo", text: "Hello friends!" }) ===
      "audio/lines/milo_hello.mp3",
    "expected pipe textClips match",
  );
  assert(
    audio.resolveClipPath({ speaker: "kiki", text: "Watch out!" }) ===
      "audio/lines/kiki_watch.mp3",
    "expected colon textClips match",
  );
  assert(
    audio.resolveClipPath({ speaker: "MILO", text: "  hello   friends! " }) ===
      "audio/lines/milo_hello.mp3",
    "expected normalized speaker/whitespace textClips match",
  );
  assert(
    audio.resolveClipPath({ speaker: "barnaby", text: "Unrecorded line" }) === undefined,
    "expected undefined for missing clip",
  );
});

await runTest("TheaterAudio_speak_routesEnglishToMesmTtsAndKannadaToWebSpeech", async () => {
  const ttsCalls: string[] = [];
  const webSpeechCalls: { text: string; lang: string }[] = [];
  const fakeTts = {
    async speak(_ctx: AudioContext, _out: AudioNode, text: string): Promise<boolean> {
      ttsCalls.push(text);
      return true;
    },
  };
  const win = window as unknown as Record<string, unknown>;
  const prevAudioCtx = win.AudioContext;
  const prevSynth = win.speechSynthesis;
  const prevUtt = win.SpeechSynthesisUtterance;

  class FakeAudioContext {
    state = "running";
    destination = {} as AudioDestinationNode;
    resume(): Promise<void> {
      return Promise.resolve();
    }
  }
  class FakeUtterance {
    text: string;
    lang = "";
    rate = 1;
    pitch = 1;
    onend: (() => void) | null = null;
    constructor(text: string) {
      this.text = text;
    }
  }

  win.AudioContext = FakeAudioContext;
  win.SpeechSynthesisUtterance = FakeUtterance;
  win.speechSynthesis = {
    getVoices: () => [],
    cancel() {},
    speak(u: FakeUtterance) {
      if (u.text) webSpeechCalls.push({ text: u.text, lang: u.lang });
      u.onend?.();
    },
  };

  try {
    const audio = new TheaterAudio({ tts: fakeTts as never });
    let enDone = false;
    audio.speak({ text: "Hello Aadhyaa!", speaker: "barnaby", onDone: () => { enDone = true; } });
    await new Promise((r) => setTimeout(r, 15));
    assert(enDone, "expected English line onDone after mesm-tts");
    const webSpeechCount = () => webSpeechCalls.length;
    assert(ttsCalls.length === 1 && ttsCalls[0] === "Hello Aadhyaa!", "expected English line via mesm-tts");
    assert(webSpeechCount() === 0, "expected no Web Speech call when mesm-tts handled English");

    let knDone = false;
    audio.speak({ text: "ಹುಲಿ!", speaker: "barnaby", lang: "kn-IN", onDone: () => { knDone = true; } });
    await new Promise((r) => setTimeout(r, 15));
    assert(knDone, "expected Kannada line onDone after Web Speech");
    assert(ttsCalls.length === 1, "expected Kannada line to bypass mesm-tts");
    assert(
      webSpeechCount() === 1 && webSpeechCalls[0].lang === "kn-IN",
      "expected Kannada line routed to Web Speech",
    );

    // Turning off the Voice channel alone must silence both TTS and Web Speech fallback
    audio.mixer.setSwitch("voice", false);
    let mutedDone = false;
    audio.speak({ text: "Silent line", speaker: "barnaby", onDone: () => { mutedDone = true; } });
    assert(mutedDone, "expected immediate onDone when voice channel is off");
    assert(ttsCalls.length === 1 && webSpeechCalls.length === 1, "expected no speech when voice switch is off");
  } finally {
    win.AudioContext = prevAudioCtx;
    win.speechSynthesis = prevSynth;
    win.SpeechSynthesisUtterance = prevUtt;
  }
});

await runTest("SkyCelestialLayer_paintedAndOpenSkyBackdrops_suppressesDuplicateOrbsOnlyWherePainted", () => {
  // Arrange: build a multi-beat story spanning painted-celestial and open-sky backdrops
  const beats: Array<{
    backdrop: string;
    timeOfDay: "morning" | "afternoon" | "sunset" | "twilight" | "night";
    expectSun: boolean;
    expectMoon: boolean;
  }> = [
    { backdrop: "bg_hillside", timeOfDay: "morning", expectSun: false, expectMoon: false },
    { backdrop: "bg_rainy_garden", timeOfDay: "afternoon", expectSun: false, expectMoon: false },
    { backdrop: "bg_park", timeOfDay: "morning", expectSun: false, expectMoon: false },
    { backdrop: "bg_twilight_hill", timeOfDay: "sunset", expectSun: false, expectMoon: false },
    { backdrop: "bg_twilight_hill", timeOfDay: "twilight", expectSun: false, expectMoon: false },
    { backdrop: "bg_starry_camp", timeOfDay: "night", expectSun: false, expectMoon: false },
    { backdrop: "bg_porch", timeOfDay: "morning", expectSun: true, expectMoon: false },
    { backdrop: "bg_porch", timeOfDay: "twilight", expectSun: true, expectMoon: true },
    { backdrop: "bg_brook", timeOfDay: "afternoon", expectSun: true, expectMoon: false },
    { backdrop: "bg_brook", timeOfDay: "twilight", expectSun: true, expectMoon: true },
    { backdrop: "bg_cozy_kitchen", timeOfDay: "morning", expectSun: false, expectMoon: false },
  ];
  const nodes: StoryDef["nodes"] = {
    end: { kind: "curtain_call", takeaway_rhyme: "Done!" },
  };
  beats.forEach((beat, idx) => {
    nodes[`b${idx}`] = {
      kind: "beat",
      backdrop: beat.backdrop,
      time_of_day: beat.timeOfDay,
      atmosphere: "sunbeams",
      speaker: "milo",
      text: `Beat ${idx}`,
      stage: { puppets: [{ id: "milo", x: 50, y: 0, motion: "idle_breathe" }] },
      next: idx + 1 < beats.length ? `b${idx + 1}` : "end",
    };
  });
  const skyStory: StoryDef = {
    schema_version: 1,
    id: "sky_check",
    title: "Sky Check",
    entry: "b0",
    nodes,
  };
  const audio = new RecordingAudio();
  render(() => <TheaterApp initialCatalog={FIXTURE_CATALOG} initialStory={skyStory} audio={audio} />);

  // Act + Assert: walk every beat and verify sun/moon suppression matches backdrop art
  for (let i = 0; i < beats.length; i++) {
    const beat = beats[i];
    const sunOpacity = Number(screen.getByTestId("sky-sun").style.opacity);
    const moonOpacity = Number(screen.getByTestId("sky-moon").style.opacity);
    assert(
      (sunOpacity > 0) === beat.expectSun,
      `expected sun visible=${beat.expectSun} on ${beat.backdrop}/${beat.timeOfDay}, got opacity=${sunOpacity}`,
    );
    assert(
      (moonOpacity > 0) === beat.expectMoon,
      `expected moon visible=${beat.expectMoon} on ${beat.backdrop}/${beat.timeOfDay}, got opacity=${moonOpacity}`,
    );
    if (i + 1 < beats.length) {
      fireEvent.click(screen.getByTestId("next-btn"));
      flush();
    }
  }
});

await runTest("useTheaterController_withReactiveCatalogProp_skipsCatalogFetchAndUsesLiveCatalog", async () => {
  // Arrange: spy on fetch while mounting TheaterApp with a null-starting reactive catalog accessor
  const fetchedUrls: string[] = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    fetchedUrls.push(String(input));
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
  const [liveCatalog, setLiveCatalog] = createSignal<StoryCatalog | null>(null);
  const audio = new RecordingAudio();

  try {
    const { container } = render(() => (
      <TheaterApp catalog={liveCatalog} initialStory={FIXTURE_STORY} audio={audio} />
    ));
    flush();
    await new Promise((resolve) => setTimeout(resolve, 10));

    // Assert: no duplicate catalog.json fetch was fired
    assert(
      !fetchedUrls.some((url) => url.includes("catalog.json")),
      `expected no catalog.json fetch when reactive catalog prop is passed, got: ${fetchedUrls.join(", ")}`,
    );

    // Act: populate external catalog signal and tap Milo puppet
    setLiveCatalog(FIXTURE_CATALOG);
    flush();
    const milo = container.querySelector('[data-puppet="milo"]') as HTMLButtonElement | null;
    assert(milo !== null, "expected milo puppet");
    fireEvent.click(milo);
    flush();

    // Assert: controller reads live catalog reactions reactively
    assert(
      audio.spoken.some((req) => req.text === FIXTURE_CATALOG.puppet_reactions.milo),
      "expected puppet reaction from reactive catalog signal",
    );
  } finally {
    globalThis.fetch = origFetch;
  }
});
