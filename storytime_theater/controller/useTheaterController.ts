import { createEffect, createMemo, createSignal, onSettled } from "solid-js";
import { TheaterAudio } from "../audio/sound";
import {
  advanceSession,
  backdropAssetPath,
  completeRewind,
  createSession,
  pickChoice,
  propAssetPath,
  puppetImageByName,
  storyProgress,
} from "../model/engine";
import { loadPrefs, savePrefs } from "../model/storage";
import type {
  BeatNode,
  CatalogStory,
  ChoiceDef,
  CurtainCallNode,
  FoleyKind,
  PauseNode,
  StoryCatalog,
  StoryDef,
  TheaterPrefs,
  TheaterSession,
  WordLang,
  WordPopDef,
} from "../model/types";

export interface TheaterAppProps {
  initialCatalog?: StoryCatalog;
  initialStory?: StoryDef;
  audio?: TheaterAudio;
}

export interface TheaterController {
  prefs: () => TheaterPrefs;
  catalog: () => StoryCatalog | null;
  session: () => TheaterSession | null;
  highlightedChoice: () => string | null;
  currentPause: () => PauseNode | null;
  showNextArrow: () => boolean;
  progressPercent: () => number;
  openStory: (item: CatalogStory) => Promise<void>;
  goToShelf: () => void;
  next: () => void;
  pickChoice: (choice: ChoiceDef) => void;
  hearChoice: (choice: ChoiceDef) => void;
  spinStart: () => void;
  completeRewind: () => void;
  tapPuppet: (puppetId: string) => void;
  tapProp: (propId: string) => void;
  tapWordPop: (pop: WordPopDef) => void;
  tapShelfBarnaby: () => void;
  replayVoice: () => void;
  replayStory: () => void;
  toggleSound: () => void;
  cycleWordLang: () => void;
}

const LANG_ORDER: WordLang[] = ["en", "both", "kn"];

const PROP_FOLEY: Partial<Record<string, FoleyKind>> = {
  prop_lantern: "starCollect",
  prop_treasure_map: "cardboardFlip",
  prop_cozy_towel: "splash",
  prop_splashed_painting: "splat",
  prop_rainbow_painting: "starCollect",
  prop_red_ball: "puppetHop",
  prop_teacup_cracked: "softBonk",
  prop_blocks_tumbled: "softBonk",
  prop_blocks_castle: "starCollect",
};

/** Orchestrates theater session state, audio playback, timers, URL deep-links, and keyboard shortcuts. */
export function useTheaterController(props: TheaterAppProps): TheaterController {
  const audio = props.audio ?? new TheaterAudio();
  const [prefs, setPrefs] = createSignal(loadPrefs());
  const [catalog, setCatalog] = createSignal<StoryCatalog | null>(props.initialCatalog ?? null);
  const [session, setSession] = createSignal<TheaterSession | null>(
    props.initialStory ? createSession(props.initialStory) : null,
  );
  const [highlightedChoice, setHighlightedChoice] = createSignal<string | null>(null);
  const [loadingStoryId, setLoadingStoryId] = createSignal<string | null>(null);
  let cascadeToken = 0;
  let autoTimer: number | null = null;
  const clearTimers = (): void => {
    cascadeToken++;
    setHighlightedChoice(null);
    if (autoTimer !== null) {
      window.clearTimeout(autoTimer);
      autoTimer = null;
    }
  };
  createEffect(
    () => prefs(),
    (next, prev) => {
      if (prev !== undefined || !props.audio) audio.setEnabled(next.sound);
      if (prev !== undefined) savePrefs(next);
    },
  );
  const readChoiceCascade = (choices: ChoiceDef[], index: number, myCascade: number): void => {
    if (cascadeToken !== myCascade || index >= choices.length) {
      setHighlightedChoice(null);
      return;
    }
    const choice = choices[index];
    setHighlightedChoice(choice.id);
    audio.speak({
      text: choice.spoken,
      speaker: "barnaby",
      onDone: () => {
        if (cascadeToken !== myCascade) return;
        autoTimer = window.setTimeout(() => readChoiceCascade(choices, index + 1, myCascade), 220);
      },
    });
  };
  const speakNode = (cur: TheaterSession): void => {
    clearTimers();
    const myCascade = ++cascadeToken;
    const node = cur.story.nodes[cur.nodeId];
    if (!node) return;
    if (cur.phase === "beat" || cur.phase === "uhoh") {
      const beat = node as BeatNode;
      if (beat.transition === "curtain_open") audio.playFoley("curtainSwoosh");
      else if (beat.sfx) audio.playFoley(beat.sfx);
      audio.speak({
        text: beat.text,
        speaker: beat.speaker,
        audioKey: beat.audio_key,
        onDone: () => {
          if (cascadeToken !== myCascade || cur.phase !== "uhoh") return;
          autoTimer = window.setTimeout(() => {
            if (cascadeToken !== myCascade) return;
            const latest = session();
            if (!latest || latest.phase !== "uhoh") return;
            const nextSession = advanceSession(latest);
            setSession(nextSession);
            speakNode(nextSession);
          }, 520);
        },
      });
      return;
    }
    if (cur.phase === "pause") {
      const pause = node as PauseNode;
      audio.speak({
        text: pause.prompt,
        speaker: "barnaby",
        audioKey: pause.audio_key,
        onDone: () => {
          if (cascadeToken !== myCascade) return;
          readChoiceCascade(pause.choices, 0, myCascade);
        },
      });
      return;
    }
    if (cur.phase === "reply") {
      audio.playFoley(cur.replyWasWise ? "chimeWarm" : "puppetHop");
      audio.speak({
        text: cur.replyText,
        speaker: "barnaby",
        audioKey: cur.replyAudioKey,
        onDone: () => {
          if (cascadeToken !== myCascade) return;
          autoTimer = window.setTimeout(() => {
            if (cascadeToken !== myCascade) return;
            const latest = session();
            if (latest && latest.phase === "reply") next();
          }, 550);
        },
      });
      return;
    }
    if (cur.phase === "rewind") {
      audio.speak({
        text:
          cur.pendingRewindPrompt ||
          "Hmm, did that help? Tap our cardboard rewind crank to spin back and try a wiser path!",
        speaker: "barnaby",
        audioKey: "shared/crank_prompt",
      });
      return;
    }
    if (cur.phase === "curtain_call") {
      const curtainCall = node as CurtainCallNode;
      audio.playFoley(curtainCall.sfx ?? "applauseClap");
      setPrefs((p) => ({ ...p, stars: { ...p.stars, [cur.story.id]: true } }));
      audio.speak({
        text: curtainCall.takeaway_rhyme,
        speaker: "barnaby",
        audioKey: curtainCall.audio_key,
      });
    }
  };
  const openStory = async (item: CatalogStory): Promise<void> => {
    if (loadingStoryId()) return;
    setLoadingStoryId(item.id);
    clearTimers();
    audio.stopSpeech();
    try {
      const resp = await fetch(`./stories/${item.id}.json`);
      const story = (await resp.json()) as StoryDef;
      preloadStoryImages(story);
      const nextSession = createSession(story);
      setSession(nextSession);
      speakNode(nextSession);
    } finally {
      setLoadingStoryId(null);
    }
  };
  const goToShelf = (): void => {
    clearTimers();
    audio.stopSpeech();
    audio.playFoley("curtainSwoosh");
    setSession(null);
  };
  const next = (): void => {
    const cur = session();
    if (!cur) return;
    clearTimers();
    audio.stopSpeech();
    const nextSession = advanceSession(cur);
    setSession(nextSession);
    speakNode(nextSession);
  };
  const handlePickChoice = (choice: ChoiceDef): void => {
    const cur = session();
    if (!cur || cur.phase !== "pause") return;
    clearTimers();
    audio.stopSpeech();
    const result = pickChoice(cur, choice.id);
    if (!result) return;
    setSession(result.session);
    if (result.choice.outcome === "hint_retry") {
      audio.playFoley("softBonk");
      audio.speak({
        text: result.choice.reply ?? "",
        speaker: "barnaby",
        audioKey: result.choice.reply_audio_key,
      });
      return;
    }
    speakNode(result.session);
  };
  const hearChoice = (choice: ChoiceDef): void => {
    clearTimers();
    setHighlightedChoice(choice.id);
    audio.playFoley("puppetHop");
    audio.speak({
      text: choice.spoken,
      speaker: "barnaby",
      onDone: () => setHighlightedChoice((cur) => (cur === choice.id ? null : cur)),
    });
  };
  const spinStart = (): void => {
    audio.playFoley("crankRewind");
  };
  const handleCompleteRewind = (): void => {
    const cur = session();
    if (!cur) return;
    const nextSession = completeRewind(cur);
    setSession(nextSession);
    speakNode(nextSession);
  };
  const tapPuppet = (puppetId: string): void => {
    audio.playFoley("puppetHop");
    const line = catalog()?.puppet_reactions[puppetId] ?? "Hi Aadhyaa!";
    audio.speak({ text: line, speaker: puppetId });
  };
  const tapProp = (propId: string): void => {
    audio.playFoley(PROP_FOLEY[propId] ?? "chimeWarm");
    const line = catalog()?.prop_reactions?.[propId] ?? "Ooh, look at that story prop!";
    audio.speak({ text: line, speaker: "barnaby" });
  };
  const tapWordPop = (pop: WordPopDef): void => {
    audio.playFoley("starCollect");
    const useKn = prefs().wordLang === "kn" && Boolean(pop.kn);
    audio.speak({
      text: useKn ? pop.kn! : pop.text,
      speaker: "barnaby",
      audioKey: useKn ? pop.audio_kn : pop.audio_en,
      lang: useKn ? "kn-IN" : "en-US",
    });
  };
  const tapShelfBarnaby = (): void => {
    audio.playFoley("puppetHop");
    audio.speak({
      text: "Welcome to Storytime Theater, Aadhyaa! Tap any storybook to open the curtains!",
      speaker: "barnaby",
    });
  };
  const replayVoice = (): void => {
    const cur = session();
    if (cur) speakNode(cur);
  };
  const replayStory = (): void => {
    const cur = session();
    if (!cur) return;
    const fresh = createSession(cur.story);
    setSession(fresh);
    speakNode(fresh);
  };
  const toggleSound = (): void => {
    setPrefs((p) => ({ ...p, sound: !p.sound }));
  };
  const cycleWordLang = (): void => {
    setPrefs((p) => ({
      ...p,
      wordLang: LANG_ORDER[(LANG_ORDER.indexOf(p.wordLang) + 1) % LANG_ORDER.length],
    }));
  };
  onSettled(() => {
    if (!props.audio) void audio.loadManifest();
    if (!catalog()) {
      fetch("./stories/catalog.json")
        .then((resp) => resp.json() as Promise<StoryCatalog>)
        .then((data) => {
          setCatalog(data);
          const params = new URLSearchParams(window.location.search);
          const langParam = params.get("lang");
          if (langParam === "kn" || langParam === "both" || langParam === "en") {
            setPrefs((p) => ({ ...p, wordLang: langParam }));
          }
          const storyParam = params.get("story");
          if (storyParam) {
            const match = data.stories.find((s) => s.id === storyParam);
            if (match) void openStory(match);
          }
        })
        .catch(() => {});
    }
    const onKey = (event: KeyboardEvent): void => {
      const cur = session();
      if (!cur) return;
      if (event.key === "Escape") {
        goToShelf();
      } else if (event.key === "r" || event.key === "R") {
        replayVoice();
      } else if (event.key === " " || event.key === "Enter" || event.key === "ArrowRight") {
        if (cur.phase === "beat" || cur.phase === "reply" || cur.phase === "uhoh") {
          event.preventDefault();
          next();
        }
      } else if (cur.phase === "pause" && ["1", "2", "3"].includes(event.key)) {
        const node = cur.story.nodes[cur.nodeId] as PauseNode | undefined;
        const choice = node?.choices[Number(event.key) - 1];
        if (choice) handlePickChoice(choice);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimers();
      audio.stopSpeech();
      window.removeEventListener("keydown", onKey);
    };
  });
  const currentPause = createMemo((): PauseNode | null => {
    const cur = session();
    if (!cur || cur.phase !== "pause") return null;
    const node = cur.story.nodes[cur.nodeId];
    return node?.kind === "pause" ? node : null;
  });
  const showNextArrow = createMemo((): boolean => {
    const cur = session();
    return Boolean(cur && (cur.phase === "beat" || cur.phase === "reply" || cur.phase === "uhoh"));
  });
  const progressPercent = createMemo((): number => {
    const cur = session();
    if (!cur) return 0;
    const progress = storyProgress(cur);
    return Math.round((progress.current / progress.total) * 100);
  });
  return {
    prefs,
    catalog,
    session,
    highlightedChoice,
    currentPause,
    showNextArrow,
    progressPercent,
    openStory,
    goToShelf,
    next,
    pickChoice: handlePickChoice,
    hearChoice,
    spinStart,
    completeRewind: handleCompleteRewind,
    tapPuppet,
    tapProp,
    tapWordPop,
    tapShelfBarnaby,
    replayVoice,
    replayStory,
    toggleSound,
    cycleWordLang,
  };
}

function preloadStoryImages(story: StoryDef): void {
  if (typeof Image === "undefined") return;
  const urls = [
    ...story.preload.backdrops.map(backdropAssetPath),
    ...story.preload.puppets.map(puppetImageByName),
    ...story.preload.props.map(propAssetPath),
  ];
  for (const url of urls) {
    const img = new Image();
    img.src = url;
  }
}
