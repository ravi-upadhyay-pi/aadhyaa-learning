import { createEffect, createMemo, createSignal, onSettled, untrack } from "solid-js";
import { TheaterAudio, type SpeechRequest } from "../audio/sound";
import {
  DEFAULT_STORY_ASSET_BASE,
  advanceSession,
  backdropAssetPath,
  collectStoryAssets,
  completeRewind,
  createSession,
  pickChoice,
  propAssetPath,
  puppetImageByName,
  storyAsset,
  storyProgress,
} from "../model/engine";
import { loadPrefs, savePrefs } from "../model/storage";
import type {
  CatalogStory,
  ChoiceDef,
  FoleyKind,
  PauseNode,
  StoryCatalog,
  StoryDef,
  TheaterPrefs,
  TheaterSession,
  WordLang,
  WordPopDef,
} from "../model/types";

export interface TheaterAudioPort {
  setEnabled(enabled: boolean): void;
  loadManifest(): Promise<void>;
  stopSpeech(): void;
  speak(req: SpeechRequest): void;
  playFoley(kind: FoleyKind): void;
}

export interface TheaterTiming {
  mutedBeatDwellMs?: number;
  autoAdvanceMs?: number;
}

export interface TheaterAppProps {
  initialCatalog?: StoryCatalog;
  catalog?: () => StoryCatalog | null;
  initialStory?: StoryDef;
  storyId?: string;
  audio?: TheaterAudioPort;
  timing?: TheaterTiming;
  assetBase?: string;
  soundEnabled?: () => boolean;
  wordLang?: () => WordLang;
  stars?: () => Record<string, boolean>;
  onEarnStar?: (storyId: string) => void;
  onToggleSound?: () => void;
  onCycleWordLang?: () => void;
  onExitStory?: () => void;
}

export type { SpeechRequest };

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
const DEFAULT_MUTED_BEAT_DWELL_MS = 1200;
const DEFAULT_MUTED_AUTO_ADVANCE_MS = 1800;
const DEFAULT_SPOKEN_AUTO_ADVANCE_MS = 520;
const CHOICE_CASCADE_GAP_MS = 220;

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
  const assetBase = untrack(() => props.assetBase) ?? DEFAULT_STORY_ASSET_BASE;
  const audio: TheaterAudioPort = untrack(() => props.audio) ?? new TheaterAudio({ assetBase });
  const mutedBeatDwellMs =
    untrack(() => props.timing?.mutedBeatDwellMs) ?? DEFAULT_MUTED_BEAT_DWELL_MS;
  const isControlledPrefs = untrack(() => Boolean(props.soundEnabled || props.wordLang || props.stars));
  const [localPrefs, setLocalPrefs] = createSignal(loadPrefs());
  const soundEnabled = (): boolean => (props.soundEnabled ? props.soundEnabled() : localPrefs().sound);
  const wordLang = (): WordLang => (props.wordLang ? props.wordLang() : localPrefs().wordLang);
  const stars = (): Record<string, boolean> => (props.stars ? props.stars() : localPrefs().stars);
  const prefs = (): TheaterPrefs => ({
    sound: soundEnabled(),
    wordLang: wordLang(),
    stars: stars(),
  });
  const hasExternalCatalog = untrack(() => Boolean(props.catalog));
  const [localCatalog, setLocalCatalog] = createSignal<StoryCatalog | null>(
    untrack(() => props.initialCatalog) ?? null,
  );
  const catalog = (): StoryCatalog | null => (props.catalog ? props.catalog() : localCatalog());
  const initialStory = untrack(() => props.initialStory);
  const [session, setSession] = createSignal<TheaterSession | null>(
    initialStory ? createSession(initialStory) : null,
  );
  const [beatSpoken, setBeatSpoken] = createSignal(false);
  const [highlightedChoice, setHighlightedChoice] = createSignal<string | null>(null);
  const [loadingStoryId, setLoadingStoryId] = createSignal<string | null>(null);
  // Monotonic token invalidates stale voice cascades and dwell timers across rapid navigation.
  let cascadeToken = 0;
  let autoTimer: number | null = null;
  let storyLoadToken = 0;
  let storyLoadAbort: AbortController | null = null;
  const clearTimers = (): void => {
    cascadeToken++;
    setHighlightedChoice(null);
    if (autoTimer !== null) {
      window.clearTimeout(autoTimer);
      autoTimer = null;
    }
  };
  const cancelStoryLoad = (): void => {
    storyLoadToken++;
    storyLoadAbort?.abort();
    storyLoadAbort = null;
    setLoadingStoryId(null);
  };
  const autoAdvanceDelay = (muted: boolean): number =>
    props.timing?.autoAdvanceMs ??
    (muted ? DEFAULT_MUTED_AUTO_ADVANCE_MS : DEFAULT_SPOKEN_AUTO_ADVANCE_MS);
  const scheduleUhohAdvance = (myCascade: number, muted: boolean): void => {
    autoTimer = window.setTimeout(() => {
      if (cascadeToken !== myCascade) return;
      const latest = session();
      if (!latest || latest.phase !== "uhoh") return;
      const nextSession = advanceSession(latest);
      setSession(nextSession);
      speakNode(nextSession);
    }, autoAdvanceDelay(muted));
  };
  const scheduleReplyAdvance = (myCascade: number, muted: boolean): void => {
    autoTimer = window.setTimeout(() => {
      if (cascadeToken !== myCascade) return;
      const latest = session();
      if (latest && latest.phase === "reply") next();
    }, autoAdvanceDelay(muted));
  };
  const finishInterruptedPhase = (cur: TheaterSession, myCascade: number, muted: boolean): void => {
    if (cur.phase === "beat") setBeatSpoken(true);
    else if (cur.phase === "uhoh") scheduleUhohAdvance(myCascade, muted);
    else if (cur.phase === "reply") scheduleReplyAdvance(myCascade, muted);
  };
  const speakReaction = (req: Omit<SpeechRequest, "onDone">): void => {
    const cur = session();
    clearTimers();
    const myCascade = ++cascadeToken;
    const muted = !soundEnabled();
    audio.speak({
      ...req,
      onDone: () => {
        if (cascadeToken !== myCascade || !cur) return;
        const latest = session();
        if (!latest || latest.phase !== cur.phase || latest.nodeId !== cur.nodeId) return;
        finishInterruptedPhase(latest, myCascade, muted);
      },
    });
  };
  /** Reads Pause choices sequentially while highlighting each active choice card. */
  const readChoiceCascade = (choices: ChoiceDef[], index: number, myCascade: number): void => {
    if (cascadeToken !== myCascade || !soundEnabled() || index >= choices.length) {
      setHighlightedChoice(null);
      return;
    }
    const choice = choices[index];
    setHighlightedChoice(choice.id);
    audio.speak({
      text: choice.spoken,
      speaker: "barnaby",
      onDone: () => {
        if (cascadeToken !== myCascade || !soundEnabled()) return;
        autoTimer = window.setTimeout(
          () => readChoiceCascade(choices, index + 1, myCascade),
          CHOICE_CASCADE_GAP_MS,
        );
      },
    });
  };
  const speakNode = (cur: TheaterSession): void => {
    clearTimers();
    setBeatSpoken(false);
    const myCascade = ++cascadeToken;
    const muted = !soundEnabled();
    if (cur.phase === "beat") {
      if (cur.node.transition === "curtain_open") audio.playFoley("curtainSwoosh");
      else if (cur.node.sfx) audio.playFoley(cur.node.sfx);
      if (muted) {
        autoTimer = window.setTimeout(() => {
          if (cascadeToken === myCascade) setBeatSpoken(true);
        }, mutedBeatDwellMs);
        return;
      }
      audio.speak({
        text: cur.node.text,
        speaker: cur.node.speaker,
        audioKey: cur.node.audio_key,
        onDone: () => {
          if (cascadeToken === myCascade) setBeatSpoken(true);
        },
      });
      return;
    }
    if (cur.phase === "uhoh") {
      if (cur.node.sfx) audio.playFoley(cur.node.sfx);
      if (muted) {
        scheduleUhohAdvance(myCascade, true);
        return;
      }
      audio.speak({
        text: cur.node.text,
        speaker: cur.node.speaker,
        audioKey: cur.node.audio_key,
        onDone: () => {
          if (cascadeToken === myCascade) scheduleUhohAdvance(myCascade, false);
        },
      });
      return;
    }
    if (cur.phase === "pause") {
      if (muted) return;
      audio.speak({
        text: cur.node.prompt,
        speaker: "barnaby",
        audioKey: cur.node.audio_key,
        onDone: () => {
          if (cascadeToken !== myCascade || !soundEnabled()) return;
          readChoiceCascade(cur.node.choices, 0, myCascade);
        },
      });
      return;
    }
    if (cur.phase === "reply") {
      audio.playFoley(cur.replyWasWise ? "chimeWarm" : "puppetHop");
      if (muted) {
        scheduleReplyAdvance(myCascade, true);
        return;
      }
      audio.speak({
        text: cur.replyText,
        speaker: "barnaby",
        audioKey: cur.replyAudioKey,
        onDone: () => {
          if (cascadeToken === myCascade) scheduleReplyAdvance(myCascade, false);
        },
      });
      return;
    }
    if (cur.phase === "rewind") {
      if (muted) return;
      audio.speak({
        text:
          cur.pendingRewindPrompt ||
          "Hmm, did that help? Spin our magic time wheel to go back and try another way!",
        speaker: "barnaby",
        audioKey: cur.pendingRewindPrompt ? undefined : "shared/crank_prompt",
      });
      return;
    }
    audio.playFoley(cur.node.sfx ?? "applauseClap");
    if (!stars()[cur.story.id]) {
      if (props.onEarnStar) props.onEarnStar(cur.story.id);
      else setLocalPrefs((p) => ({ ...p, stars: { ...p.stars, [cur.story.id]: true } }));
    }
    if (muted) return;
    audio.speak({
      text: cur.node.takeaway_rhyme,
      speaker: "barnaby",
      audioKey: cur.node.audio_key,
    });
  };
  createEffect(
    () => localPrefs(),
    (nextPrefs, prevPrefs) => {
      if (isControlledPrefs) return;
      if (prevPrefs !== undefined || !props.audio) audio.setEnabled(nextPrefs.sound);
      if (prevPrefs !== undefined) savePrefs(nextPrefs);
    },
  );
  createEffect(
    () => soundEnabled(),
    (nextSound, prevSound) => {
      if (prevSound === undefined || nextSound === prevSound) return;
      if (!nextSound) audio.stopSpeech();
      // Re-narrate the active beat when sound is toggled back on mid-line.
      untrack(() => {
        const cur = session();
        if (cur && ((cur.phase === "beat" && !beatSpoken()) || cur.phase === "uhoh" || cur.phase === "reply")) {
          speakNode(cur);
        }
      });
    },
  );
  /** Fetches and launches a story pack while aborting any superseded in-flight request. */
  const openStoryById = async (storyId: string): Promise<void> => {
    if (loadingStoryId() === storyId) return;
    cancelStoryLoad();
    const myToken = ++storyLoadToken;
    const controller = new AbortController();
    storyLoadAbort = controller;
    setLoadingStoryId(storyId);
    clearTimers();
    audio.stopSpeech();
    try {
      const resp = await fetch(storyAsset(`stories/${storyId}.json`, assetBase), {
        signal: controller.signal,
      });
      if (!resp.ok) {
        if (props.onExitStory && !controller.signal.aborted) props.onExitStory();
        return;
      }
      const story = (await resp.json()) as StoryDef;
      if (storyLoadToken !== myToken || controller.signal.aborted) return;
      preloadStoryImages(story, assetBase);
      const nextSession = createSession(story);
      setSession(nextSession);
      speakNode(nextSession);
    } catch {
      if (props.onExitStory && !controller.signal.aborted) props.onExitStory();
    } finally {
      if (storyLoadToken === myToken) {
        storyLoadAbort = null;
        setLoadingStoryId(null);
      }
    }
  };
  const openStory = (item: CatalogStory): Promise<void> => openStoryById(item.id);
  const goToShelf = (): void => {
    cancelStoryLoad();
    clearTimers();
    setBeatSpoken(false);
    audio.stopSpeech();
    audio.playFoley("curtainSwoosh");
    setSession(null);
    props.onExitStory?.();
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
      if (!soundEnabled()) return;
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
    if (!soundEnabled()) {
      autoTimer = window.setTimeout(
        () => setHighlightedChoice((cur) => (cur === choice.id ? null : cur)),
        600,
      );
      return;
    }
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
    speakReaction({ text: line, speaker: puppetId });
  };
  const tapProp = (propId: string): void => {
    audio.playFoley(PROP_FOLEY[propId] ?? "chimeWarm");
    const line = catalog()?.prop_reactions?.[propId] ?? "Ooh, look at that story prop!";
    speakReaction({ text: line, speaker: "barnaby" });
  };
  const tapWordPop = (pop: WordPopDef): void => {
    audio.playFoley("starCollect");
    const useKn = wordLang() === "kn" && Boolean(pop.kn);
    speakReaction({
      text: useKn ? pop.kn! : pop.text,
      speaker: "barnaby",
      audioKey: useKn ? pop.audio_kn : pop.audio_en,
      lang: useKn ? "kn-IN" : "en-US",
    });
  };
  const tapShelfBarnaby = (): void => {
    audio.playFoley("puppetHop");
    audio.speak({
      text: "Welcome to Storytime, Aadhyaa! Tap any storybook adventure to jump right in!",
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
    if (props.onToggleSound) {
      props.onToggleSound();
      return;
    }
    setLocalPrefs((p) => ({ ...p, sound: !p.sound }));
  };
  const cycleWordLang = (): void => {
    if (props.onCycleWordLang) {
      props.onCycleWordLang();
      return;
    }
    setLocalPrefs((p) => ({
      ...p,
      wordLang: LANG_ORDER[(LANG_ORDER.indexOf(p.wordLang) + 1) % LANG_ORDER.length],
    }));
  };
  createEffect(
    () => props.storyId,
    (nextId, prevId) => {
      if (prevId !== undefined && nextId && nextId !== prevId) void openStoryById(nextId);
    },
  );
  onSettled(() => {
    if (!props.audio) void audio.loadManifest();
    const initial = session();
    if (initial) speakNode(initial);
    else if (props.storyId) void openStoryById(props.storyId);
    const catalogAbort = new AbortController();
    if (!hasExternalCatalog && !localCatalog()) {
      fetch(storyAsset("stories/catalog.json", assetBase), { signal: catalogAbort.signal })
        .then((resp) => (resp.ok ? (resp.json() as Promise<StoryCatalog>) : Promise.reject()))
        .then((data) => {
          if (catalogAbort.signal.aborted) return;
          setLocalCatalog(data);
          if (props.onExitStory || props.storyId) return;
          const params = new URLSearchParams(window.location.search);
          const langParam = params.get("lang");
          if (langParam === "kn" || langParam === "both" || langParam === "en") {
            setLocalPrefs((p) => ({ ...p, wordLang: langParam }));
          }
          const storyParam = params.get("story");
          if (storyParam) {
            const match = data.stories.find((story) => story.id === storyParam);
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
        if (cur.phase === "beat" && beatSpoken()) {
          event.preventDefault();
          next();
        }
      } else if (cur.phase === "pause" && ["1", "2", "3"].includes(event.key)) {
        const choice = cur.node.choices[Number(event.key) - 1];
        if (choice) handlePickChoice(choice);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      catalogAbort.abort();
      cancelStoryLoad();
      clearTimers();
      audio.stopSpeech();
      window.removeEventListener("keydown", onKey);
    };
  });
  const currentPause = createMemo((): PauseNode | null => {
    const cur = session();
    return cur?.phase === "pause" ? cur.node : null;
  });
  const showNextArrow = createMemo((): boolean => {
    const cur = session();
    return Boolean(cur && cur.phase === "beat" && beatSpoken());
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

/** Preloads all backdrops, puppet sprites, and props referenced across `story`. */
function preloadStoryImages(story: StoryDef, assetBase: string): void {
  if (typeof Image === "undefined") return;
  const assets = collectStoryAssets(story);
  const urls = [
    ...assets.backdrops.map((id) => backdropAssetPath(id, assetBase)),
    ...assets.puppets.map((name) => puppetImageByName(name, assetBase)),
    ...assets.props.map((id) => propAssetPath(id, assetBase)),
  ];
  for (const url of urls) {
    const img = new Image();
    img.src = url;
  }
}
