import { createEffect, createMemo, createSignal, onSettled, untrack } from "solid-js";
import { TheaterAudio, type SpeechRequest } from "../audio/sound";
import {
  DEFAULT_STORY_ASSET_BASE,
  WORD_LANG_ORDER,
  WORD_MODE_ORDER,
  activeWordCue,
  createSession,
  discoveredHotspotCount,
  enterChoicePhase,
  goToScene,
  goToSceneId,
  isCountGroupComplete,
  nextScene,
  nextStoryId,
  pickResponsiveUrl,
  prevScene,
  reachableNextIndices,
  recordHotspotDiscovery,
  resolveSceneAudio,
  setPlaying,
  storyAsset,
  toggleAutoAdvance,
  totalHotspotCount,
  wordHoldRemainingMs,
  wordModeFromLang,
} from "../model/engine";
import { loadPrefs, parseWordMode, savePrefs } from "../model/storage";
import type {
  CatalogStory,
  FoleyKind,
  SceneChoice,
  SceneHotspot,
  StoryCatalog,
  StoryDef,
  StoryScene,
  TheaterPrefs,
  TheaterState,
  WordLang,
  WordPopCue,
  WordPopMode,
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
  playOneShotClip(req: SpeechRequest): void;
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
  activeWord: () => WordPopCue | null;
  playbackMs: () => number;
  wordMode: () => WordPopMode;
  countdownActive: () => boolean;
  countdownMs: () => number;
  replaySeq: () => number;
  foundCount: () => number;
  totalCount: () => number;
  nextStoryTarget: () => string | null;
  bindBurst: (trigger: BurstTrigger | null) => void;
  openStory: (item: CatalogStory) => Promise<void>;
  goToShelf: () => void;
  seekScene: (index: number) => void;
  pickChoice: (choice: SceneChoice) => void;
  next: () => void;
  prev: () => void;
  replayScene: () => void;
  replayStory: () => void;
  togglePlay: () => void;
  toggleAuto: () => void;
  setWordMode: (mode: WordPopMode) => void;
  cycleWordMode: () => void;
  tapHotspot: (hotspot: SceneHotspot, burstXPct?: number, burstYPct?: number) => void;
  tapWordPop: (cue: WordPopCue) => void;
  tapShelfBarnaby: () => void;
  openNextStory: () => void;
  toggleSound: () => void;
  toggleMusic: () => void;
  cycleWordLang: () => void;
}

const DEFAULT_AUTO_ADVANCE_MS = 1800;

/** Orchestrates Storytime Theater v4 playback, synced word pop-ins, branching choices, and DPR preloading. */
export function useTheaterController(props: TheaterAppProps): TheaterController {
  const assetBase = untrack(() => props.assetBase) ?? DEFAULT_STORY_ASSET_BASE;
  const audio: TheaterAudioPort = untrack(() => props.audio) ?? new TheaterAudio({ assetBase });
  const isControlledSound = untrack(() => Boolean(props.soundEnabled));
  const isControlledMusic = untrack(() => Boolean(props.musicEnabled));
  const initialPrefs = loadPrefs();
  const urlParams = typeof window !== "undefined" ? readInitialUrlParams() : { lang: null, wordMode: null, storyId: null };
  const [localPrefs, setLocalPrefs] = createSignal<TheaterPrefs>({
    ...initialPrefs,
    wordMode: urlParams.wordMode ?? initialPrefs.wordMode,
  });
  const soundEnabled = (): boolean => (props.soundEnabled ? props.soundEnabled() : localPrefs().sound);
  const musicEnabled = (): boolean => (props.musicEnabled ? props.musicEnabled() : localPrefs().music);
  const wordLang = (): WordLang => (props.wordLang ? props.wordLang() : localPrefs().wordLang);
  const wordMode = (): WordPopMode => localPrefs().wordMode;
  const stars = (): Record<string, boolean> => (props.stars ? props.stars() : localPrefs().stars);
  const prefs = (): TheaterPrefs => ({
    sound: soundEnabled(),
    music: musicEnabled(),
    wordLang: wordLang(),
    wordMode: wordMode(),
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
    initialStory ? createSession(initialStory, { autoAdvance: initialPrefs.autoAdvance }) : null,
  );
  const [playbackMs, setPlaybackMs] = createSignal(0);
  const [sceneFinished, setSceneFinished] = createSignal(false);
  const [replaySeq, setReplaySeq] = createSignal(0);
  const [loadingStoryId, setLoadingStoryId] = createSignal<string | null>(null);
  let burstFn: BurstTrigger | null = null;
  let speechToken = 0;
  let advanceTimer: ReturnType<typeof setTimeout> | null = null;
  let mutedTimer: ReturnType<typeof setTimeout> | null = null;
  let mutedStartedAt = 0;
  let finishedBaseMs = 0;
  let finishedWallMs = 0;
  let storyLoadToken = 0;
  let storyLoadAbort: AbortController | null = null;
  const preloadedUrls = new Set<string>();
  const countdownMs = (): number => props.timing?.autoAdvanceMs ?? DEFAULT_AUTO_ADVANCE_MS;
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
  const onSceneNarrationDone = (myToken: number): void => {
    if (speechToken !== myToken) return;
    const cur = state();
    const scene = cur ? cur.story.scenes[cur.sceneIndex] : undefined;
    finishedBaseMs = playbackMs();
    finishedWallMs = performance.now();
    setSceneFinished(true);
    if (!cur || cur.phase !== "playing") return;
    if (scene?.choices && scene.choices.length > 0) {
      audio.playFoley("chimeWarm");
      setState(enterChoicePhase(cur));
      return;
    }
    scheduleAutoAdvance(myToken);
  };
  const scheduleAutoAdvance = (myToken: number): void => {
    clearAdvanceTimers();
    const cur = state();
    if (!cur || !cur.autoAdvance || cur.phase !== "playing") return;
    const scene = cur.story.scenes[cur.sceneIndex];
    if (scene?.choices && scene.choices.length > 0) return;
    const delayMs =
      props.timing?.autoAdvanceMs !== undefined || !scene
        ? countdownMs()
        : Math.max(countdownMs(), wordHoldRemainingMs(scene, wordMode(), playbackMs()));
    advanceTimer = globalThis.setTimeout(() => {
      if (speechToken !== myToken) return;
      const latest = state();
      if (!latest || latest.phase !== "playing" || !latest.autoAdvance) return;
      transitionTo(nextScene(latest));
    }, delayMs);
  };
  const startMutedDwell = (
    scene: StoryScene,
    myToken: number,
    elapsedMs: number,
    mode: WordPopMode = wordMode(),
  ): void => {
    const resolved = resolveSceneAudio(scene, mode);
    const dwell = props.timing?.mutedBeatDwellMs ?? resolved.durationMs;
    mutedStartedAt = performance.now() - elapsedMs;
    mutedTimer = globalThis.setTimeout(() => onSceneNarrationDone(myToken), Math.max(0, dwell - elapsedMs));
  };
  const startScenePlayback = (cur: TheaterState, mode: WordPopMode = wordMode()): void => {
    clearAdvanceTimers();
    const myToken = ++speechToken;
    setSceneFinished(false);
    setPlaybackMs(0);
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
    if (!scene || cur.phase === "paused" || cur.phase === "choice") return;
    preloadUpcomingScenes(cur.story, cur.sceneIndex, assetBase, preloadedUrls);
    if (!soundEnabled()) {
      startMutedDwell(scene, myToken, 0, mode);
      return;
    }
    const resolved = resolveSceneAudio(scene, mode);
    audio.speak({
      text: resolved.narration,
      speaker: "Narrator",
      audioKey: resolved.audioKey,
      onDone: () => onSceneNarrationDone(myToken),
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
      const story = await fetchJson<StoryDef>(storyAsset(`stories/${storyId}.json`, assetBase), controller.signal);
      if (!story) {
        if (props.onExitStory && !controller.signal.aborted) props.onExitStory();
        return;
      }
      if (storyLoadToken !== myToken || controller.signal.aborted) return;
      const nextSession = createSession(story, {
        autoAdvance: state()?.autoAdvance ?? localPrefs().autoAdvance,
      });
      if (musicEnabled()) void audio.startMusic(story.music_track);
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
  const pickChoice = (choice: SceneChoice): void => {
    const cur = state();
    if (!cur) return;
    audio.playFoley(choice.tone === "kind" ? "starCollect" : "woodTap");
    transitionTo(goToSceneId(cur, choice.nextSceneId));
  };
  const next = (): void => {
    const cur = state();
    if (!cur) return;
    const scene = cur.story.scenes[cur.sceneIndex];
    if (scene?.choices && scene.choices.length > 0 && cur.phase !== "choice") {
      clearAdvanceTimers();
      audio.stopSpeech();
      setSceneFinished(true);
      setState(enterChoicePhase(cur));
      return;
    }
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
    setReplaySeq((n) => n + 1);
    transitionTo(setPlaying(cur, true));
  };
  const replayStory = (): void => {
    const cur = state();
    if (!cur) return;
    const fresh = createSession(cur.story, { autoAdvance: cur.autoAdvance });
    if (musicEnabled()) void audio.startMusic(cur.story.music_track);
    transitionTo(fresh);
  };
  const togglePlay = (): void => {
    const cur = state();
    if (!cur || cur.phase === "finale") return;
    if (cur.phase === "choice") {
      replayScene();
      return;
    }
    if (cur.phase === "playing") {
      clearAdvanceTimers();
      audio.pauseSpeech();
      setState(setPlaying(cur, false));
      return;
    }
    const resumedState = setPlaying(cur, true);
    setState(resumedState);
    if (sceneFinished()) {
      onSceneNarrationDone(speechToken);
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
    setLocalPrefs((p) => ({ ...p, autoAdvance: updated.autoAdvance }));
    if (updated.autoAdvance && sceneFinished() && updated.phase === "playing") {
      scheduleAutoAdvance(speechToken);
    } else if (!updated.autoAdvance && advanceTimer !== null) {
      globalThis.clearTimeout(advanceTimer);
      advanceTimer = null;
    }
  };
  const setWordMode = (mode: WordPopMode): void => {
    const prevMode = wordMode();
    if (prevMode === mode) return;
    setLocalPrefs((p) => ({ ...p, wordMode: mode }));
    audio.playFoley("tapPop");
    const toggledKn = prevMode === "kannada" || mode === "kannada";
    const cur = state();
    const scene = cur ? cur.story.scenes[cur.sceneIndex] : null;
    if (toggledKn && cur && scene?.audio_kn && (cur.phase === "playing" || cur.phase === "paused")) {
      if (cur.phase === "playing") startScenePlayback(cur, mode);
      else {
        clearAdvanceTimers();
        audio.stopSpeech();
        setSceneFinished(false);
        setPlaybackMs(0);
      }
    }
  };
  const cycleWordMode = (): void => {
    const cur = wordMode();
    setWordMode(WORD_MODE_ORDER[(WORD_MODE_ORDER.indexOf(cur) + 1) % WORD_MODE_ORDER.length]);
  };
  const tapHotspot = (hotspot: SceneHotspot, burstXPct = hotspot.x, burstYPct = hotspot.y): void => {
    let valid = false;
    let completedNow = false;
    setState((prevState) => {
      if (!prevState || prevState.phase === "finale") return prevState;
      const scene = prevState.story.scenes[prevState.sceneIndex];
      if (!scene) return prevState;
      valid = true;
      const wasComplete = hotspot.countGroup ? isCountGroupComplete(prevState, scene, hotspot.countGroup) : false;
      const updated = recordHotspotDiscovery(prevState, scene.id, hotspot.id);
      completedNow = Boolean(
        hotspot.countGroup && !wasComplete && isCountGroupComplete(updated, scene, hotspot.countGroup),
      );
      return updated;
    });
    if (!valid) return;
    burstFn?.(burstXPct, burstYPct, hotspot.reaction);
    audio.playFoley(hotspot.foley, hotspot.pitchStep ?? 0);
    if (completedNow) audio.playFoley("starCollect");
  };
  const tapWordPop = (cue: WordPopCue): void => {
    burstFn?.(50, 24, "star_chime");
    audio.playFoley("starBell");
    if (!soundEnabled()) return;
    if (advanceTimer !== null) scheduleAutoAdvance(speechToken);
    const spoken =
      cue.mode === "kannada" && cue.meaning
        ? `${cue.word.replace(/!+$/, "")}. ${cue.meaning}`
        : cue.word.replace(/!+$/, "");
    audio.playOneShotClip({
      text: spoken,
      speaker: "Narrator",
      audioKey: cue.audioKey,
      lang: "en-US",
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
    setLocalPrefs((p) => {
      const nextLang = WORD_LANG_ORDER[(WORD_LANG_ORDER.indexOf(p.wordLang) + 1) % WORD_LANG_ORDER.length];
      return { ...p, wordLang: nextLang, wordMode: wordModeFromLang(nextLang) };
    });
  };
  createEffect(
    () => soundEnabled(),
    (enabled, prevVal) => {
      if (prevVal === undefined || enabled === prevVal) return;
      const cur = untrack(state);
      const finished = untrack(sceneFinished);
      if (!enabled) {
        const elapsedMs = audio.getPlaybackTimeMs();
        clearAdvanceTimers();
        const myToken = ++speechToken;
        if (!isControlledSound) audio.setEnabled(false);
        else audio.stopSpeech();
        const scene = cur?.story.scenes[cur.sceneIndex];
        if (cur && cur.phase === "playing" && !finished && scene) {
          startMutedDwell(scene, myToken, elapsedMs);
        }
        return;
      }
      if (!isControlledSound) audio.setEnabled(true);
      if (!isControlledSound && cur && musicEnabled()) void audio.startMusic(cur.story.music_track);
      if (cur && cur.phase === "playing" && !finished) startScenePlayback(cur);
    },
  );
  createEffect(
    () => localPrefs(),
    (nextPrefs, prevPrefs) => {
      if (prevPrefs === undefined && !props.audio) {
        if (!isControlledSound) audio.setEnabled(nextPrefs.sound);
        if (!isControlledMusic) audio.setMusicEnabled(nextPrefs.music);
      }
      if (prevPrefs !== undefined) savePrefs(nextPrefs);
    },
  );
  createEffect(
    () => musicEnabled(),
    (enabled, prevVal) => {
      if (prevVal === undefined || enabled === prevVal) return;
      if (!isControlledMusic) audio.setMusicEnabled(enabled);
      const cur = untrack(state);
      if (enabled && cur) void audio.startMusic(cur.story.music_track);
      else if (!enabled) audio.stopMusic();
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
      return cur && cur.phase === "playing"
        ? `${cur.story.id}:${cur.sceneIndex}:${replaySeq()}:${sceneFinished() ? 1 : 0}`
        : null;
    },
    (activeKey) => {
      if (!activeKey || typeof requestAnimationFrame !== "function") return;
      const finished = activeKey.endsWith(":1");
      let rafId = 0;
      const tick = (): void => {
        const cur = state();
        if (!cur || cur.phase !== "playing") return;
        const ms = finished
          ? finishedBaseMs + Math.max(0, performance.now() - finishedWallMs)
          : soundEnabled()
            ? audio.getPlaybackTimeMs()
            : Math.max(0, performance.now() - mutedStartedAt);
        setPlaybackMs(ms);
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
      if (musicEnabled()) void audio.startMusic(initial.story.music_track);
      startScenePlayback(initial);
    } else if (props.storyId) {
      void openStoryById(props.storyId);
    }
    const catalogAbort = new AbortController();
    if (!hasExternalCatalog && !localCatalog()) {
      void loadStandaloneCatalog(assetBase, catalogAbort.signal, (data) => {
        setLocalCatalog(data);
        if (props.onExitStory || props.storyId) return;
        if (urlParams.lang) {
          setLocalPrefs((p) => ({
            ...p,
            wordLang: urlParams.lang!,
            wordMode: urlParams.wordMode ?? wordModeFromLang(urlParams.lang!),
          }));
        }
        const match = urlParams.storyId ? data.stories.find((story) => story.id === urlParams.storyId) : undefined;
        if (match) void openStory(match);
      });
    }
    let resumeMusicOnShow = false;
    const onVisibilityChange = (): void => {
      const cur = state();
      if (document.hidden) {
        resumeMusicOnShow = Boolean(cur && musicEnabled());
        clearAdvanceTimers();
        audio.stopMusic();
        if (cur?.phase === "playing") {
          audio.pauseSpeech();
          setState(setPlaying(cur, false));
        } else {
          audio.stopSpeech();
        }
        return;
      }
      if (resumeMusicOnShow && cur && musicEnabled()) {
        resumeMusicOnShow = false;
        void audio.startMusic(cur.story.music_track);
      }
    };
    const onKey = (event: KeyboardEvent): void =>
      handleTheaterKey(event, state(), { goToShelf, replayScene, cycleWordMode, toggleSound, next, prev, togglePlay });
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      speechToken++;
      catalogAbort.abort();
      cancelStoryLoad();
      clearAdvanceTimers();
      audio.stopSpeech();
      audio.stopMusic();
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  });
  const currentScene = createMemo((): StoryScene | null => {
    const cur = state();
    return cur ? (cur.story.scenes[cur.sceneIndex] ?? null) : null;
  });
  const activeWord = createMemo((): WordPopCue | null => {
    const cur = state();
    const scene = currentScene();
    if (!cur || !scene || cur.phase === "finale" || cur.phase === "choice") return null;
    return activeWordCue(scene, wordMode(), playbackMs(), sceneFinished() || cur.phase === "paused");
  });
  const countdownActive = createMemo((): boolean => {
    const cur = state();
    const scene = currentScene();
    if (!cur || !scene || cur.phase !== "playing" || !cur.autoAdvance || !sceneFinished()) return false;
    return !(scene.choices && scene.choices.length > 0);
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
    activeWord,
    playbackMs,
    wordMode,
    countdownActive,
    countdownMs,
    replaySeq,
    foundCount,
    totalCount,
    nextStoryTarget,
    bindBurst: (trigger) => {
      burstFn = trigger;
    },
    openStory,
    goToShelf,
    seekScene,
    pickChoice,
    next,
    prev,
    replayScene,
    replayStory,
    togglePlay,
    toggleAuto,
    setWordMode,
    cycleWordMode,
    tapHotspot,
    tapWordPop,
    tapShelfBarnaby,
    openNextStory,
    toggleSound,
    toggleMusic,
    cycleWordLang,
  };
}

interface TheaterKeyHandlers {
  goToShelf: () => void;
  replayScene: () => void;
  cycleWordMode: () => void;
  toggleSound: () => void;
  next: () => void;
  prev: () => void;
  togglePlay: () => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function handleTheaterKey(
  event: KeyboardEvent,
  cur: TheaterState | null,
  handlers: TheaterKeyHandlers,
): void {
  if (!cur || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
  if (isEditableTarget(event.target)) return;
  if (event.key === "Escape") {
    handlers.goToShelf();
    return;
  }
  if (cur.phase === "finale") return;
  if (event.key === "m" || event.key === "M") handlers.toggleSound();
  else if (event.key === "r" || event.key === "R") handlers.replayScene();
  else if (event.key === "w" || event.key === "W") handlers.cycleWordMode();
  else if (event.key === "ArrowRight") handlers.next();
  else if (event.key === "ArrowLeft" && (cur.sceneIndex > 0 || cur.history.length > 0)) handlers.prev();
  else if (event.key === " " && !(event.target instanceof HTMLButtonElement) && !(event.target instanceof HTMLAnchorElement)) {
    event.preventDefault();
    handlers.togglePlay();
  }
}

async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T | null> {
  const resp = await fetch(url, { signal });
  return resp.ok ? ((await resp.json()) as T) : null;
}

async function loadStandaloneCatalog(
  assetBase: string,
  signal: AbortSignal,
  onLoaded: (catalog: StoryCatalog) => void,
): Promise<void> {
  try {
    const data = await fetchJson<StoryCatalog>(storyAsset("stories/catalog.json", assetBase), signal);
    if (data && !signal.aborted) onLoaded(data);
  } catch {
    // Offline or aborted catalog fetch leaves shelf empty until retry.
  }
}

function readInitialUrlParams(): {
  lang: WordLang | null;
  wordMode: WordPopMode | null;
  storyId: string | null;
} {
  const params = new URLSearchParams(window.location.search);
  const rawLang = params.get("lang");
  const lang: WordLang | null =
    rawLang === "kn" || rawLang === "both" || rawLang === "en" ? rawLang : null;
  return { lang, wordMode: parseWordMode(params.get("words")), storyId: params.get("story") };
}

function preloadUrl(url: string, seen: Set<string>): void {
  if (typeof Image === "undefined" || seen.has(url)) return;
  seen.add(url);
  const img = new Image();
  img.src = url;
}

function preloadUpcomingScenes(
  story: StoryDef,
  sceneIndex: number,
  assetBase: string,
  seen: Set<string>,
): void {
  if (typeof Image === "undefined") return;
  const cssW = typeof window !== "undefined" ? window.innerWidth : 1280;
  const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const toLoad = new Set<number>();
  for (const first of reachableNextIndices(story, sceneIndex)) {
    toLoad.add(first);
    for (const second of reachableNextIndices(story, first)) toLoad.add(second);
  }
  for (const idx of toLoad) {
    const scene = story.scenes[idx];
    if (!scene) continue;
    preloadUrl(pickResponsiveUrl(scene.bg, cssW, dpr, assetBase), seen);
    for (const actor of scene.actors ?? []) {
      preloadUrl(storyAsset(actor.sprite, assetBase), seen);
      for (const frame of actor.frames ?? []) preloadUrl(storyAsset(frame.sprite, assetBase), seen);
    }
  }
}
