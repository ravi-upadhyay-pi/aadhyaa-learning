import { flush } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { TheaterApp } from "@aadhyaa/storytime_ui";
import { TheaterAudio, type SpeechRequest } from "../audio/sound";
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
  preload: {
    backdrops: ["bg_twilight_hill", "bg_rainy_garden"],
    puppets: ["milo", "milo_worried"],
    props: ["prop_lantern"],
  },
  entry: "b1",
  nodes: {
    b1: {
      kind: "beat",
      backdrop: "bg_twilight_hill",
      atmosphere: "fireflies",
      speaker: "milo",
      text: "Tiger!",
      word_pop: { text: "TIGER!", kn: "ಹುಲಿ!", style: "burst", slot: 1 },
      stage: {
        props: [{ id: "prop_lantern", slot: 2 }],
        puppets: [{ id: "milo", slot: 1, motion: "enter_pop" }],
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
          next: "end",
        },
      ],
    },
    s1_uhoh_1: {
      kind: "beat",
      backdrop: "bg_twilight_hill",
      atmosphere: "fireflies",
      speaker: "narrator",
      text: "Oops one!",
      stage: { puppets: [{ id: "milo", slot: 1, expr: "worried", motion: "wobble_uhoh" }] },
      next: "s1_uhoh_2",
    },
    s1_uhoh_2: {
      kind: "beat",
      backdrop: "bg_rainy_garden",
      atmosphere: "raindrops",
      speaker: "narrator",
      text: "Oops two!",
      stage: { puppets: [{ id: "milo", slot: 1, expr: "worried", motion: "droop_sad" }] },
      rewind_to: "p1",
    },
    end: {
      kind: "curtain_call",
      takeaway_rhyme: "Great job!",
    },
  },
};

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

async function runTest(name: string, body: () => void | Promise<void>): Promise<void> {
  try {
    await body();
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`${name}: ${detail}`);
  } finally {
    cleanup();
  }
}

await runTest("TheaterApp_beatOne_rendersAtmosphereTappablePropWordPopAndNextButton", () => {
  // Arrange: mount TheaterApp on beat 1 with fireflies atmosphere and lantern prop
  const audio = new RecordingAudio();
  const { container } = render(() => (
    <TheaterApp initialCatalog={FIXTURE_CATALOG} initialStory={FIXTURE_STORY} audio={audio} />
  ));

  // Act: tap the interactive lantern prop on stage
  const propBtn = container.querySelector('[data-prop="prop_lantern"]') as HTMLButtonElement | null;
  assert(propBtn !== null, "expected lantern prop button");
  fireEvent.click(propBtn);
  flush();

  // Assert: WordPop, fireflies atmosphere, Next button, and prop reaction all work
  assert(screen.getByTestId("word-pop").textContent === "TIGER!", "expected TIGER! WordPop");
  assert(
    screen.getByTestId("atmosphere-layer").getAttribute("data-atmosphere") === "fireflies",
    "expected fireflies atmosphere",
  );
  assert(screen.getByTestId("next-btn") !== null, "expected next button");
  assert(propBtn.getAttribute("data-bounced") === "true", "expected prop bounce on tap");
  assert(
    audio.spoken.some((req) => req.text === FIXTURE_CATALOG.prop_reactions?.prop_lantern),
    "expected prop reaction speech",
  );
});

await runTest("TheaterApp_pauseNode_rendersCaptionFreeChoiceTray", () => {
  // Arrange: mount TheaterApp and advance to pause node
  const audio = new RecordingAudio();
  render(() => (
    <TheaterApp initialCatalog={FIXTURE_CATALOG} initialStory={FIXTURE_STORY} audio={audio} />
  ));

  // Act: advance from beat 1 to pause
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();

  // Assert: choice tray is completely caption-free
  const tray = screen.getByRole("group", { name: "Story choices" });
  assert(tray.textContent?.trim() === "", "choice cards must stay 100% caption-free");
});

await runTest("TheaterApp_trickyChoiceMultiBeatChain_showsRewindCrankAndRestoresAtmosphere", async () => {
  // Arrange: advance to pause node
  const audio = new RecordingAudio();
  render(() => (
    <TheaterApp initialCatalog={FIXTURE_CATALOG} initialStory={FIXTURE_STORY} audio={audio} />
  ));
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();

  // Act: pick tricky -> uhoh beat 1 -> uhoh beat 2 (raindrops) -> rewind crank -> spin complete
  fireEvent.click(screen.getByTestId("choice-tricky"));
  flush();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  assert(
    screen.getByTestId("atmosphere-layer").getAttribute("data-atmosphere") === "raindrops",
    "expected raindrops on uhoh beat 2",
  );
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  const crank = screen.getByTestId("rewind-crank");
  fireEvent.click(crank);
  flush();
  await new Promise((resolve) => setTimeout(resolve, 700));
  flush();

  // Assert: returned to pause with pre-pause fireflies atmosphere restored
  assert(screen.getByTestId("choice-tray") !== null, "expected return to pause choice tray");
  assert(
    screen.getByTestId("atmosphere-layer").getAttribute("data-atmosphere") === "fireflies",
    "expected pre-pause fireflies atmosphere restored after rewind",
  );
});

await runTest("TheaterApp_wiseChoice_reachesCurtainCallAndReturnsToShelf", () => {
  // Arrange: advance to pause node
  const audio = new RecordingAudio();
  render(() => (
    <TheaterApp initialCatalog={FIXTURE_CATALOG} initialStory={FIXTURE_STORY} audio={audio} />
  ));
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();

  // Act: pick wise choice -> advance past reply -> return to shelf
  fireEvent.click(screen.getByTestId("choice-wise"));
  flush();
  fireEvent.click(screen.getByTestId("next-btn"));
  flush();
  assert(screen.getByTestId("curtain-call") !== null, "expected curtain call overlay");
  fireEvent.click(screen.getByTestId("back-to-shelf"));
  flush();

  // Assert: story shelf renders after curtain call exit
  assert(screen.getByTestId("story-shelf") !== null, "expected story shelf");
});

await runTest("StoryShelf_wordLangToggle_cyclesEnBothKannada", () => {
  // Arrange: render TheaterApp directly on Story Shelf
  const audio = new RecordingAudio();
  render(() => <TheaterApp initialCatalog={FIXTURE_CATALOG} audio={audio} />);
  const langBtn = screen.getByTestId("word-lang-toggle");
  assert(langBtn.textContent === "EN", `expected initial EN, got ${langBtn.textContent}`);

  // Act + Assert: cycle EN -> EN + ಕ -> ಕನ್ನಡ
  fireEvent.click(langBtn);
  flush();
  assert(langBtn.textContent === "EN + ಕ", `expected EN + ಕ, got ${langBtn.textContent}`);
  fireEvent.click(langBtn);
  flush();
  assert(langBtn.textContent === "ಕನ್ನಡ", `expected ಕನ್ನಡ, got ${langBtn.textContent}`);
});

await runTest("TheaterAudio_resolveClipPath_matchesAudioKeyPipeColonAndNormalizedText", () => {
  const audio = new TheaterAudio();
  audio.setManifest({
    clips: { "words/word_tiger_en": "audio/words/word_tiger_en.mp3" },
    textClips: {
      "milo|Hello friends!": "audio/lines/milo_hello.mp3",
      "kiki:Watch out!": "audio/lines/kiki_watch.mp3",
    },
  });

  assert(
    audio.resolveClipPath({ text: "Tiger!", audioKey: "words/word_tiger_en" }) ===
      "audio/words/word_tiger_en.mp3",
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
      webSpeechCalls.push({ text: u.text, lang: u.lang });
      u.onend?.();
    },
  };

  try {
    const audio = new TheaterAudio(fakeTts as never);
    let enDone = false;
    audio.speak({ text: "Hello Aadhyaa!", speaker: "barnaby", onDone: () => { enDone = true; } });
    await new Promise((r) => setTimeout(r, 15));
    assert(enDone, "expected English line onDone after mesm-tts");
    assert(ttsCalls.length === 1 && ttsCalls[0] === "Hello Aadhyaa!", "expected English line via mesm-tts");
    assert(webSpeechCalls.length === 0, "expected no Web Speech call when mesm-tts handled English");

    let knDone = false;
    audio.speak({ text: "ಹುಲಿ!", speaker: "barnaby", lang: "kn-IN", onDone: () => { knDone = true; } });
    await new Promise((r) => setTimeout(r, 15));
    assert(knDone, "expected Kannada line onDone after Web Speech");
    assert(ttsCalls.length === 1, "expected Kannada line to bypass mesm-tts");
    assert(
      webSpeechCalls.length === 1 && webSpeechCalls[0].lang === "kn-IN",
      "expected Kannada line routed to Web Speech",
    );
  } finally {
    win.AudioContext = prevAudioCtx;
    win.speechSynthesis = prevSynth;
    win.SpeechSynthesisUtterance = prevUtt;
  }
});
