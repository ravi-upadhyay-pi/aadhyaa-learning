import {
  createContext,
  createEffect,
  createSignal,
  onSettled,
  useContext,
  type Accessor,
} from "solid-js";
import type { JSX } from "@solidjs/web";
import { Effects, Mixer, type SoundSwitches, type SwitchName } from "@aadhyaa/core";
import {
  ACTIVITY_BY_ID,
  DEFAULT_COVE_ASSET_BASE,
  Sound,
  updateSettings,
  type ActivityId,
  type ProgressState,
  type SettingsPatch,
} from "@aadhyaa/letter_cove_ui";
import {
  DEFAULT_STORY_ASSET_BASE,
  TheaterAudio,
  WORD_LANG_ORDER,
  storyAsset,
  type StoryCatalog,
  type StoryDef,
  type TheaterAudioPort,
  type TheaterTiming,
  type WordLang,
} from "@aadhyaa/storytime_ui";
import { parseUrlState, pushRoute, type AppRoute } from "./router";
import { loadAppState, resetAppProgress, saveAppState, type UnifiedAppState } from "./storage";

const WELCOME_HOME_LINE =
  "Welcome to Aadhyaa's World! Tap a story or pick a fun reading or math game!";

export interface AppProviderProps {
  children?: JSX.Element;
  initialCatalog?: StoryCatalog;
  initialStories?: Record<string, StoryDef>;
  initialRoute?: AppRoute;
  initialState?: UnifiedAppState;
  coveAssetBase?: string;
  storyAssetBase?: string;
  mixer?: Mixer;
  theaterAudio?: TheaterAudioPort;
  coveSound?: Sound;
  timing?: TheaterTiming;
  seed?: number;
}

export interface AppContextValue {
  route: Accessor<AppRoute>;
  switches: Accessor<SoundSwitches>;
  wordLang: Accessor<WordLang>;
  storyStars: Accessor<Record<string, boolean>>;
  coveProgress: Accessor<ProgressState>;
  catalog: Accessor<StoryCatalog | null>;
  showSettings: Accessor<boolean>;
  coveAssetBase: string;
  storyAssetBase: string;
  coveSound: Sound;
  theaterAudio: TheaterAudioPort;
  timing?: TheaterTiming;
  seed?: number;
  initialStoryFor: (storyId: string) => StoryDef | undefined;
  openStory: (storyId: string) => void;
  openActivity: (activityId: ActivityId) => void;
  goHome: () => void;
  toggleMasterSound: () => void;
  toggleChannel: (name: SwitchName) => void;
  toggleTheaterVoice: () => void;
  toggleTheaterMusic: () => void;
  setWordLang: (lang: WordLang) => void;
  cycleWordLang: () => void;
  earnStoryStar: (storyId: string) => void;
  setCoveProgress: (next: ProgressState) => void;
  patchCoveSettings: (patch: SettingsPatch) => void;
  resetAllProgress: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  tapHomeBarnaby: () => void;
}

const AppContext = createContext<AppContextValue>();

/** Reads unified app state and actions inside components wrapped by `<AppProvider>`. */
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be called inside <AppProvider>");
  return ctx;
}

/** Provides unified audio, storage, catalog, routing, and settings state across Stories and Games. */
export function AppProvider(props: AppProviderProps): JSX.Element {
  const coveAssetBase = props.coveAssetBase ?? DEFAULT_COVE_ASSET_BASE;
  const storyAssetBase = props.storyAssetBase ?? DEFAULT_STORY_ASSET_BASE;
  const urlState =
    typeof window !== "undefined" ? parseUrlState(window.location.search) : { route: { view: "home" as const } };
  const loaded = props.initialState ?? loadAppState();
  const initialState: UnifiedAppState = urlState.lang ? { ...loaded, wordLang: urlState.lang } : loaded;
  // Share a single Mixer and Effects instance so audio switches apply across both worlds.
  const mixer = props.mixer ?? new Mixer({ initialSwitches: initialState.switches });
  const effects = new Effects(mixer);
  const coveSound = props.coveSound ?? new Sound({ mixer, effects, assetBase: coveAssetBase });
  const theaterAudio: TheaterAudioPort =
    props.theaterAudio ?? new TheaterAudio({ mixer, effects, assetBase: storyAssetBase });
  const [state, setState] = createSignal<UnifiedAppState>(initialState);
  const [route, setRoute] = createSignal<AppRoute>(props.initialRoute ?? urlState.route);
  const [catalog, setCatalog] = createSignal<StoryCatalog | null>(props.initialCatalog ?? null);
  const [showSettings, setShowSettings] = createSignal(false);
  const updateState = (updater: (prev: UnifiedAppState) => UnifiedAppState): void => {
    const next = updater(state());
    setState(next);
    saveAppState(next);
  };
  const unlockSharedAudio = (): void => {
    coveSound.unlock();
  };
  const openStory = (storyId: string): void => {
    setShowSettings(false);
    // Halt any ongoing Letter Cove speech or ambient loop before entering a storybook.
    coveSound.voice.stop();
    coveSound.ambience.stop();
    unlockSharedAudio();
    const nextRoute: AppRoute = { view: "story", storyId };
    pushRoute(nextRoute);
    setRoute(nextRoute);
  };
  const openActivity = (activityId: ActivityId): void => {
    setShowSettings(false);
    theaterAudio.stopSpeech();
    theaterAudio.stopMusic();
    unlockSharedAudio();
    coveSound.effects.tapPop();
    const nextRoute: AppRoute = { view: "activity", activityId };
    pushRoute(nextRoute);
    setRoute(nextRoute);
  };
  const stopAllAudio = (): void => {
    theaterAudio.stopSpeech();
    theaterAudio.stopMusic();
    coveSound.voice.stop();
    coveSound.ambience.stop();
  };
  const goHome = (): void => {
    stopAllAudio();
    const nextRoute: AppRoute = { view: "home" };
    pushRoute(nextRoute);
    setRoute(nextRoute);
  };
  const toggleMasterSound = (): void => {
    unlockSharedAudio();
    const nextMuted = !state().switches.muted;
    coveSound.setSwitch("muted", nextMuted);
    if (nextMuted && route().view !== "story") {
      theaterAudio.stopSpeech();
      theaterAudio.stopMusic();
    } else if (!nextMuted) {
      coveSound.effects.tapPop();
    }
    updateState((prev) => ({ ...prev, switches: { ...coveSound.switches } }));
  };
  const toggleChannel = (name: SwitchName): void => {
    unlockSharedAudio();
    const nextVal = !state().switches[name];
    coveSound.setSwitch(name, nextVal);
    if (route().view !== "story") {
      if (coveSound.switches.muted || !coveSound.switches.voice) theaterAudio.stopSpeech();
      if (coveSound.switches.muted || !coveSound.switches.music) theaterAudio.stopMusic();
    }
    updateState((prev) => ({ ...prev, switches: { ...coveSound.switches } }));
  };
  const toggleTheaterChannel = (name: "voice" | "music"): void => {
    unlockSharedAudio();
    const wasMuted = state().switches.muted;
    if (wasMuted) {
      coveSound.setSwitch("muted", false);
      if (!state().switches[name]) coveSound.setSwitch(name, true);
      coveSound.effects.tapPop();
    } else {
      coveSound.setSwitch(name, !state().switches[name]);
    }
    if (route().view !== "story") {
      if (coveSound.switches.muted || !coveSound.switches.voice) theaterAudio.stopSpeech();
      if (coveSound.switches.muted || !coveSound.switches.music) theaterAudio.stopMusic();
    }
    updateState((prev) => ({ ...prev, switches: { ...coveSound.switches } }));
  };
  const toggleTheaterVoice = (): void => toggleTheaterChannel("voice");
  const toggleTheaterMusic = (): void => toggleTheaterChannel("music");
  const setWordLang = (lang: WordLang): void => {
    updateState((prev) => ({ ...prev, wordLang: lang }));
  };
  const cycleWordLang = (): void => {
    const idx = WORD_LANG_ORDER.indexOf(state().wordLang);
    setWordLang(WORD_LANG_ORDER[(idx + 1) % WORD_LANG_ORDER.length]);
  };
  const earnStoryStar = (storyId: string): void => {
    if (state().storyStars[storyId]) return;
    updateState((prev) => ({ ...prev, storyStars: { ...prev.storyStars, [storyId]: true } }));
  };
  const setCoveProgress = (next: ProgressState): void => {
    updateState((prev) => ({ ...prev, coveProgress: next }));
  };
  const patchCoveSettings = (patch: SettingsPatch): void => {
    updateState((prev) => ({ ...prev, coveProgress: updateSettings(prev.coveProgress, patch) }));
  };
  const resetAllProgress = (): void => {
    updateState((prev) => resetAppProgress(prev));
  };
  const openSettings = (): void => {
    unlockSharedAudio();
    coveSound.effects.tapPop();
    setShowSettings(true);
  };
  const closeSettings = (): void => {
    setShowSettings(false);
  };
  const tapHomeBarnaby = (): void => {
    unlockSharedAudio();
    theaterAudio.playFoley("puppetHop");
    theaterAudio.speak({
      text: WELCOME_HOME_LINE,
      speaker: "barnaby",
      audioKey: catalog()?.host_welcome_key ?? "host/welcome",
    });
  };
  createEffect(
    () => {
      const cur = route();
      if (cur.view === "activity") return ACTIVITY_BY_ID[cur.activityId]?.title ?? null;
      if (cur.view === "story") {
        return catalog()?.stories.find((story) => story.id === cur.storyId)?.title ?? "Storytime";
      }
      return null;
    },
    (section) => {
      if (typeof document === "undefined") return;
      document.title = section ? `${section} · Aadhyaa's World` : "Aadhyaa's World";
    },
  );
  onSettled(() => {
    if (!props.theaterAudio) void theaterAudio.loadManifest();
    // Load story catalog once on mount and synchronize browser Back/Forward history navigation.
    const catalogAbort = new AbortController();
    if (!catalog()) {
      fetch(storyAsset("stories/catalog.json", storyAssetBase), { signal: catalogAbort.signal })
        .then((resp) => (resp.ok ? (resp.json() as Promise<StoryCatalog>) : Promise.reject()))
        .then((data) => {
          if (!catalogAbort.signal.aborted) setCatalog(data);
        })
        .catch(() => {});
    }
    const onPopState = (): void => {
      const parsed = parseUrlState(window.location.search);
      setShowSettings(false);
      stopAllAudio();
      setRoute(parsed.route);
    };
    const onVisibilityChange = (): void => {
      if (document.hidden) {
        // Let Theater's own visibility handler pause active story narration in place.
        if (route().view !== "story") theaterAudio.stopSpeech();
        coveSound.voice.stop();
        coveSound.ambience.stop();
      } else if (!state().switches.muted && coveSound.isUnlocked) {
        coveSound.mixer.resume();
      }
    };
    const onPageHide = (): void => {
      stopAllAudio();
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && route().view === "home" && showSettings()) {
        closeSettings();
      }
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      catalogAbort.abort();
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      theaterAudio.stopSpeech();
      theaterAudio.stopMusic();
      if (!props.coveSound) coveSound.dispose();
    };
  });
  const value: AppContextValue = {
    route,
    switches: () => state().switches,
    wordLang: () => state().wordLang,
    storyStars: () => state().storyStars,
    coveProgress: () => state().coveProgress,
    catalog,
    showSettings,
    coveAssetBase,
    storyAssetBase,
    coveSound,
    theaterAudio,
    timing: props.timing,
    seed: props.seed,
    initialStoryFor: (storyId) => props.initialStories?.[storyId],
    openStory,
    openActivity,
    goHome,
    toggleMasterSound,
    toggleChannel,
    toggleTheaterVoice,
    toggleTheaterMusic,
    setWordLang,
    cycleWordLang,
    earnStoryStar,
    setCoveProgress,
    patchCoveSettings,
    resetAllProgress,
    openSettings,
    closeSettings,
    tapHomeBarnaby,
  };
  return <AppContext value={value}>{props.children}</AppContext>;
}
