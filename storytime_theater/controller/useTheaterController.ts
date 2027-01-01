import { createEffect, createMemo, createSignal, onSettled, untrack } from "solid-js";
import { TheaterAudio, type SpeechRequest } from "../audio/sound";
import {
  DEFAULT_STORY_ASSET_BASE,
  activePhraseIndex,
  createSession,
  discoveredHotspotCount,
  goToScene,
  isCountGroupComplete,
  nextScene,
  nextStoryId,
  prevScene,
  recordHotspotDiscovery,
  setPlaying,
  storyAsset,
  toggleAutoAdvance,
  toggleCaptions,
  totalHotspotCount,
} from "../model/engine";
import { loadPrefs, savePrefs } from "../model/storage";
import type {
  CatalogStory,
  FoleyKind,
  SceneHotspot,
  StoryCatalog,
  StoryDef,
  StoryScene,
  TheaterPrefs,
  TheaterState,
  WordLang,
  WordSparkle,
} from "../model/types";
import type { BurstTrigger } from "../components/AmbientCanvas";

export interface TheaterAudioPort {
  setEnabled(enabled: boolean): void;
  setMusicEnabled(enabled: boolean): void;
  loadManifest(): Promise<void>;
  stopSpeech(): void;
  pauseSpeech(): boolean;
  resumeSpeech(): boolean;
  getPlaybackTimeMs(): number;
  startMusic(trackRelPath: string): Promise<void>;
  stopMusic(): void;
  speak(req: SpeechRequest): void;
  playFoley(kind: FoleyKind, pitchStep?: number): void;
}

export interface TheaterTiming {
  autoAdvanceMs?: number;
  mutedBeatDwellMs?: number;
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
  musicEnabled?: () => boolean;
  wordLang?: () => WordLang;
  stars?: () => Record<string, boolean>;
  onEarnStar?: (storyId: string) => void;
  onToggleSound?: () => void;
  onToggleMusic?: () => void;
  onCycleWordLang?: () => void;
  onExitStory?: () => void;
  onSelectStory?: (storyId: string) => void;
}

export type { SpeechRequest };

export interface TheaterController {
  prefs: () => TheaterPrefs;
  catalog: () => StoryCatalog | null;
  state: () => TheaterState | null;
  currentScene: () => StoryScene | null;
  activePhraseIdx: () => number;
  countdownActive: () => boolean;
  foundCount: () => number;
  totalCount: () => number;
  nextStoryTarget: () => string | null;
  bindBurst: (trigger: BurstTrigger) => void;
  openStory: (item: CatalogStory) => Promise<void>;
  goToShelf: () => void;
  seekScene: (index: number) => void;
  next: () => void;
  prev: () => void;
  replayScene: () => void;
  replayStory: () => void;
  togglePlay: () => void;
  toggleAuto: () => void;
  toggleCaptionVisibility: () => void;
  tapHotspot: (hotspot: SceneHotspot) => void;
  tapWordSparkle: (sparkle: WordSparkle) => void;
  tapShelfBarnaby: () => void;
  openNextStory: () => void;
  toggleSound: () => void;
  toggleMusic: () => void;
  cycleWordLang: () => void;
}

const LANG_ORDER: WordLang[] = ["en", "both", "kn"];
const DEFAULT_AUTO_ADVANCE_MS = 2200;

/** Orchestrates Cinema Storybook v3 playback, multi-track music, phrase timing, and non-blocking hotspots. */
export function useTheaterController(props: TheaterAppProps): TheaterController {
  const assetBase = untrack(() => props.assetBase) ?? DEFAULT_STORY_ASSET_BASE;
  const audio: TheaterAudioPort = untrack(() => props.audio) ?? new TheaterAudio({ assetBase });
  const isControlledPrefs = untrack(() =>
    Boolean(props.soundEnabled || props.musicEnabled || props.wordLang || props.stars),
  );
  const [localPrefs, setLocalPrefs] = createSignal(loadPrefs());
  const soundEnabled = (): boolean => (props.soundEnabled ? props.soundEnabled() : localPrefs().sound);
  const musicEnabled = (): boolean => (props.musicEnabled ? props.musicEnabled() : localPrefs().music);
  const wordLang = (): WordLang => (props.wordLang ? props.wordLang() : localPrefs().wordLang);
  const stars = (): Record<string, boolean> => (props.stars ? props.stars() : localPrefs().stars);
  const prefs = (): TheaterPrefs => ({
    sound: soundEnabled(),
    music: musicEnabled(),
    wordLang: wordLang(),
    showCaptions: state()?.showCaptions ?? localPrefs().showCaptions,
    autoAdvance: state()?.autoAdvance ?? localPrefs().autoAdvance,
    stars: stars(),
  });
  const hasExternalCatalog = untrack(() => Boolean(props.catalog));
  const [localCatalog, setLocalCatalog] = createSignal<StoryCatalog | null>(
    untrack(() => props.initialCatalog) ?? null,
  );
  const catalog = (): StoryCatalog | null => (props.catalog ? props.catalog() : localCatalog());
  const initialStory = untrack(() => props.initialStory);
  const [state, setState] = createSignal<TheaterState | null>(
    initialStory
      ? createSession(initialStory, {
          autoAdvance: localPrefs().autoAdvance,
          showCaptions: localPrefs().showCaptions,
        })
      : null,
  );
  const [phraseIdx, setPhraseIdx] = createSignal(0);
  const [sceneFinished, setSceneFinished] = createSignal(false);
  const [loadingStoryId, setLoadingStoryId] = createSignal<string | null>(null);
  let burstFn: BurstTrigger | null = null;
  let speechToken = 0;
  let advanceTimer: ReturnType<typeof setTimeout> | null = null;
  let mutedTimer: ReturnType<typeof setTimeout> | null = null;
  let mutedStartedAt = 0;
  let storyLoadToken = 0;
  let storyLoadAbort: AbortController | null = null;
  const autoAdvanceDelay = (): number => props.timing?.autoAdvanceMs ?? DEFAULT_AUTO_ADVANCE_MS;
  const clearAdvanceTimers = (): void => {
    if (advanceTimer !== null) {
      globalThis.clearTimeout(advanceTimer);
      advanceTimer = null;
    }
    if (mutedTimer !== null) {
      globalThis.clearTimeout(mutedTimer);
      mutedTimer = null;
    }
  };
  const cancelStoryLoad = (): void => {
    storyLoadToken++;
    storyLoadAbort?.abort();
    storyLoadAbort = null;
    setLoadingStoryId(null);
  };
  const scheduleAutoAdvance = (myToken: number): void => {
    clearAdvanceTimers();
    const cur = state();
    if (!cur || !cur.autoAdvance || cur.phase !== "playing") return;
    advanceTimer = globalThis.setTimeout(() => {
      if (speechToken !== myToken) return;
      const latest = state();
      if (!latest || latest.phase !== "playing" || !latest.autoAdvance) return;
      transitionTo(nextScene(latest));
    }, autoAdvanceDelay());
  };
  const startScenePlayback = (cur: TheaterState): void => {
    clearAdvanceTimers();
    const myToken = ++speechToken;
    setSceneFinished(false);
    setPhraseIdx(0);
    if (cur.phase === "finale") {
      audio.stopSpeech();
      audio.playFoley("applauseClap");
      if (!stars()[cur.story.id]) {
        if (props.onEarnStar) props.onEarnStar(cur.story.id);
        else setLocalPrefs((p) => ({ ...p, stars: { ...p.stars, [cur.story.id]: true } }));
      }
      if (!soundEnabled()) return;
      audio.speak({
        text: cur.story.finale_line,
        speaker: "Narrator",
        audioKey: cur.story.finale_audio_key,
      });
      return;
    }
    const scene = cur.story.scenes[cur.sceneIndex];
    if (!scene || cur.phase === "paused") return;
    if (!soundEnabled()) {
      const dwell = props.timing?.mutedBeatDwellMs ?? scene.duration_ms;
      mutedStartedAt = performance.now();
      mutedTimer = globalThis.setTimeout(() => {
        if (speechToken !== myToken) return;
        setSceneFinished(true);
        scheduleAutoAdvance(myToken);
      }, dwell);
      return;
    }
    const fullText = scene.phrases.map((phrase) => phrase.text).join(" ");
    audio.speak({
      text: fullText,
      speaker: "Narrator",
      audioKey: scene.audio_key,
      onDone: () => {
        if (speechToken !== myToken) return;
        setSceneFinished(true);
        scheduleAutoAdvance(myToken);
      },
    });
  };
  const transitionTo = (nextState: TheaterState): void => {
    setState(nextState);
    startScenePlayback(nextState);
  };
  const openStoryById = async (storyId: string): Promise<void> => {
    if (loadingStoryId() === storyId) return;
    cancelStoryLoad();
    const myToken = ++storyLoadToken;
    const controller = new AbortController();
    storyLoadAbort = controller;
    setLoadingStoryId(storyId);
    clearAdvanceTimers();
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
      const nextSession = createSession(story, {
        autoAdvance: state()?.autoAdvance ?? localPrefs().autoAdvance,
        showCaptions: state()?.showCaptions ?? localPrefs().showCaptions,
      });
      if (soundEnabled() && musicEnabled()) void audio.startMusic(story.music_track);
      transitionTo(nextSession);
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
    clearAdvanceTimers();
    speechToken++;
    audio.stopSpeech();
    audio.stopMusic();
    setState(null);
    props.onExitStory?.();
  };
  const seekScene = (index: number): void => {
    const cur = state();
    if (!cur) return;
    audio.playFoley("pageTurn");
    transitionTo(goToScene(cur, index));
  };
  const next = (): void => {
    const cur = state();
    if (!cur) return;
    audio.playFoley("pageTurn");
    transitionTo(nextScene(cur));
  };
  const prev = (): void => {
    const cur = state();
    if (!cur) return;
    audio.playFoley("pageTurn");
    transitionTo(prevScene(cur));
  };
  const replayScene = (): void => {
    const cur = state();
    if (!cur) return;
    transitionTo(setPlaying(cur, true));
  };
  const replayStory = (): void => {
    const cur = state();
    if (!cur) return;
    const fresh = createSession(cur.story, {
      autoAdvance: cur.autoAdvance,
      showCaptions: cur.showCaptions,
    });
    if (soundEnabled() && musicEnabled()) void audio.startMusic(cur.story.music_track);
    transitionTo(fresh);
  };
  const togglePlay = (): void => {
    const cur = state();
    if (!cur || cur.phase === "finale") return;
    if (cur.phase === "playing") {
      clearAdvanceTimers();
      audio.pauseSpeech();
      setState(setPlaying(cur, false));
      return;
    }
    const resumedState = setPlaying(cur, true);
    setState(resumedState);
    if (sceneFinished()) {
      scheduleAutoAdvance(speechToken);
      return;
    }
    if (soundEnabled() && audio.resumeSpeech()) return;
    startScenePlayback(resumedState);
  };
  const toggleAuto = (): void => {
    const cur = state();
    if (!cur) return;
    const updated = toggleAutoAdvance(cur);
    setState(updated);
    if (!isControlledPrefs) setLocalPrefs((p) => ({ ...p, autoAdvance: updated.autoAdvance }));
    if (updated.autoAdvance && sceneFinished() && updated.phase === "playing") {
      scheduleAutoAdvance(speechToken);
    } else if (!updated.autoAdvance) {
      if (advanceTimer !== null) {
        globalThis.clearTimeout(advanceTimer);
        advanceTimer = null;
      }
    }
  };
  const toggleCaptionVisibility = (): void => {
    const cur = state();
    if (!cur) return;
    const updated = toggleCaptions(cur);
    setState(updated);
    if (!isControlledPrefs) setLocalPrefs((p) => ({ ...p, showCaptions: updated.showCaptions }));
  };
  const tapHotspot = (hotspot: SceneHotspot): void => {
    const cur = state();
    if (!cur || cur.phase === "finale") return;
    const scene = cur.story.scenes[cur.sceneIndex];
    if (!scene) return;
    const wasComplete = hotspot.countGroup ? isCountGroupComplete(cur, scene, hotspot.countGroup) : false;
    const updated = recordHotspotDiscovery(cur, scene.id, hotspot.id);
    setState(updated);
    burstFn?.(hotspot.x, hotspot.y, hotspot.reaction);
    audio.playFoley(hotspot.foley, hotspot.pitchStep ?? 0);
    if (hotspot.countGroup && !wasComplete && isCountGroupComplete(updated, scene, hotspot.countGroup)) {
      audio.playFoley("starCollect");
    }
  };
  const tapWordSparkle = (sparkle: WordSparkle): void => {
    audio.playFoley("starBell");
    const cur = state();
    if (!cur || !soundEnabled()) return;
    if (cur.phase !== "paused" && !sceneFinished()) return;
    const useKn = wordLang() === "kn";
    audio.speak({
      text: useKn ? sparkle.kn : sparkle.en,
      speaker: "Narrator",
      audioKey: useKn ? sparkle.audio_kn : sparkle.audio_en,
      lang: useKn ? "kn-IN" : "en-US",
    });
  };
  const tapShelfBarnaby = (): void => {
    audio.playFoley("puppetHop");
    audio.speak({
      text: "Welcome to Storytime Theater! Pick a picture book to begin.",
      speaker: "barnaby",
      audioKey: catalog()?.host_welcome_key ?? "host/welcome",
    });
  };
  const openNextStory = (): void => {
    const cur = state();
    if (!cur) return;
    const targetId = nextStoryId(catalog(), cur.story.id);
    if (!targetId) {
      goToShelf();
      return;
    }
    if (props.onSelectStory) {
      props.onSelectStory(targetId);
      return;
    }
    void openStoryById(targetId);
  };
  const toggleSound = (): void => {
    if (props.onToggleSound) {
      props.onToggleSound();
      return;
    }
    setLocalPrefs((p) => ({ ...p, sound: !p.sound }));
  };
  const toggleMusic = (): void => {
    if (props.onToggleMusic) {
      props.onToggleMusic();
      return;
    }
    setLocalPrefs((p) => ({ ...p, music: !p.music }));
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
    () => localPrefs(),
    (nextPrefs, prevPrefs) => {
      if (isControlledPrefs) return;
      if (prevPrefs !== undefined || !props.audio) {
        audio.setEnabled(nextPrefs.sound);
        audio.setMusicEnabled(nextPrefs.music);
      }
      if (prevPrefs !== undefined) savePrefs(nextPrefs);
    },
  );
  createEffect(
    () => musicEnabled(),
    (enabled, prev) => {
      if (prev === undefined || enabled === prev) return;
      audio.setMusicEnabled(enabled);
      const cur = untrack(state);
      if (enabled && soundEnabled() && cur) void audio.startMusic(cur.story.music_track);
      else if (!enabled) audio.stopMusic();
    },
  );
  createEffect(
    () => soundEnabled(),
    (enabled, prev) => {
      if (prev === undefined || enabled === prev) return;
      if (!enabled) {
        audio.stopSpeech();
        audio.stopMusic();
      } else {
        const cur = untrack(state);
        if (cur && musicEnabled()) void audio.startMusic(cur.story.music_track);
        if (cur && cur.phase === "playing" && !sceneFinished()) startScenePlayback(cur);
      }
    },
  );
  createEffect(
    () => props.storyId,
    (nextId, prevId) => {
      if (prevId !== undefined && nextId && nextId !== prevId) void openStoryById(nextId);
    },
  );
  createEffect(
    () => {
      const cur = state();
      return cur && cur.phase === "playing" && !sceneFinished() ? `${cur.story.id}:${cur.sceneIndex}` : null;
    },
    (activeKey) => {
      if (!activeKey || typeof requestAnimationFrame !== "function") return;
      let rafId = 0;
      const tick = (): void => {
        const cur = state();
        if (!cur || cur.phase !== "playing") return;
        const scene = cur.story.scenes[cur.sceneIndex];
        const ms = soundEnabled() ? audio.getPlaybackTimeMs() : Math.max(0, performance.now() - mutedStartedAt);
        const nextIdx = activePhraseIndex(scene, ms);
        if (nextIdx >= 0 && nextIdx !== phraseIdx()) setPhraseIdx(nextIdx);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(rafId);
    },
  );
  onSettled(() => {
    if (!props.audio) void audio.loadManifest();
    const initial = state();
    if (initial) {
      if (soundEnabled() && musicEnabled()) void audio.startMusic(initial.story.music_track);
      startScenePlayback(initial);
    } else if (props.storyId) {
      void openStoryById(props.storyId);
    }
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
      const cur = state();
      if (!cur) return;
      if (event.key === "Escape") goToShelf();
      else if (event.key === "r" || event.key === "R") replayScene();
      else if (event.key === "c" || event.key === "C") toggleCaptionVisibility();
      else if (event.key === "ArrowRight") next();
      else if (event.key === "ArrowLeft") prev();
      else if (event.key === " ") {
        event.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      catalogAbort.abort();
      cancelStoryLoad();
      clearAdvanceTimers();
      audio.stopSpeech();
      audio.stopMusic();
      window.removeEventListener("keydown", onKey);
    };
  });
  const currentScene = createMemo((): StoryScene | null => {
    const cur = state();
    return cur ? (cur.story.scenes[cur.sceneIndex] ?? null) : null;
  });
  const countdownActive = createMemo((): boolean => {
    const cur = state();
    return Boolean(cur && cur.phase === "playing" && cur.autoAdvance && sceneFinished());
  });
  const foundCount = createMemo((): number => {
    const cur = state();
    return cur ? discoveredHotspotCount(cur) : 0;
  });
  const totalCount = createMemo((): number => {
    const cur = state();
    return cur ? totalHotspotCount(cur.story) : 0;
  });
  const nextStoryTarget = createMemo((): string | null => {
    const cur = state();
    return cur ? nextStoryId(catalog(), cur.story.id) : null;
  });
  return {
    prefs,
    catalog,
    state,
    currentScene,
    activePhraseIdx: phraseIdx,
    countdownActive,
    foundCount,
    totalCount,
    nextStoryTarget,
    bindBurst: (trigger) => {
      burstFn = trigger;
    },
    openStory,
    goToShelf,
    seekScene,
    next,
    prev,
    replayScene,
    replayStory,
    togglePlay,
    toggleAuto,
    toggleCaptionVisibility,
    tapHotspot,
    tapWordSparkle,
    tapShelfBarnaby,
    openNextStory,
    toggleSound,
    toggleMusic,
    cycleWordLang,
  };
}

function preloadStoryImages(story: StoryDef, assetBase: string): void {
  if (typeof Image === "undefined") return;
  for (const url of [story.cover_image, ...story.scenes.map((scene) => scene.image)]) {
    const img = new Image();
    img.src = storyAsset(url, assetBase);
  }
}
