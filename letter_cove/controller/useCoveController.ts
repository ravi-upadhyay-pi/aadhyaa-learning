import { createEffect, createMemo, createSignal, onSettled, untrack } from "solid-js";
import { waitAbortable, type SoundSwitches, type SwitchName } from "@aadhyaa/core";
import type { MathBoardCallbacks, ReadingBoardCallbacks } from "../boards/types";
import { activeTier } from "../engine/adaptive";
import { ACTIVITY_BY_ID } from "../engine/curriculum";
import { helpForRound, promptForRound, voiceForFeedback } from "../engine/narrator";
import {
  answerRound,
  loadProgress,
  markHelpUsed,
  nextRound,
  resetProgress,
  saveProgress,
  startActivity,
  tapCountingStar,
  updateSettings,
  type SettingsPatch,
} from "../engine/session";
import type {
  ActivityId,
  ActivityMeta,
  GameSession,
  ProgressState,
  RoundEffect,
  WorldId,
} from "../engine/types";
import { DEFAULT_COVE_ASSET_BASE, coveAsset } from "../shared/assets";
import { Sound } from "../sound/sound";

export interface CelebrationTiming {
  minMs?: number;
  maxWaitMs?: number;
  levelUpMinMs?: number;
  levelUpMaxWaitMs?: number;
}

export interface LetterCoveAppProps {
  initialActivity?: ActivityId;
  initialProgress?: ProgressState;
  sound?: Sound;
  seed?: number;
  assetBase?: string;
  celebrationTiming?: CelebrationTiming;
  progress?: () => ProgressState;
  onProgressChange?: (next: ProgressState) => void;
  onExitActivity?: () => void;
}

export type { SettingsPatch };

export interface WorldAssets {
  bg: string;
  hero: string;
}

const WORLD_ASSET_PATHS: Record<WorldId, WorldAssets> = {
  reef: {
    bg: "img/stage_reef/bg_coral_reef.webp",
    hero: "img/stage_reef/hero_barnaby_sub.webp",
  },
  city: {
    bg: "img/stage_city/bg_toy_city.webp",
    hero: "img/stage_city/hero_barnaby_train.webp",
  },
  village: {
    bg: "img/stage_village/bg_storybook_village.webp",
    hero: "img/stage_village/hero_barnaby_village.webp",
  },
  moon: {
    bg: "img/stage_moon/bg_moonbase.webp",
    hero: "img/stage_moon/hero_barnaby_rover.webp",
  },
  dino: {
    bg: "img/stage_dino/bg_dino_valley.webp",
    hero: "img/stage_dino/hero_barnaby_jeep.webp",
  },
  sanctuary: {
    bg: "img/stage_sanctuary/bg_sanctuary.webp",
    hero: "img/stage_village/hero_barnaby_village.webp",
  },
};

/** Builds full backdrop and Barnaby hero asset URLs for `world`. */
export function worldAssetsFor(world: WorldId, base = DEFAULT_COVE_ASSET_BASE): WorldAssets {
  const rel = WORLD_ASSET_PATHS[world];
  return { bg: coveAsset(rel.bg, base), hero: coveAsset(rel.hero, base) };
}

const CELEBRATION_MIN_MS = 900;
const CELEBRATION_MAX_WAIT_MS = 4200;
const LEVEL_UP_MIN_MS = 1500;
const LEVEL_UP_MAX_WAIT_MS = 5200;

function waitForCelebration(
  voiceIdle: Promise<void>,
  minMs: number,
  maxWaitMs: number,
  signal: AbortSignal,
): Promise<void> {
  const waitVoice = async (): Promise<void> => {
    const capCtrl = new AbortController();
    const onOuterAbort = (): void => capCtrl.abort();
    signal.addEventListener("abort", onOuterAbort, { once: true });
    try {
      await Promise.race([voiceIdle, waitAbortable(maxWaitMs, capCtrl.signal)]);
    } finally {
      capCtrl.abort();
      signal.removeEventListener("abort", onOuterAbort);
    }
  };
  return Promise.all([waitAbortable(minMs, signal), waitVoice()]).then(() => undefined);
}

/** Owns Letter Cove session state, audio orchestration, keyboard shortcuts, and URL deep-linking. */
export function useCoveController(props: LetterCoveAppProps) {
  const assetBase = untrack(() => props.assetBase) ?? DEFAULT_COVE_ASSET_BASE;
  const sound = untrack(() => props.sound) ?? new Sound({ assetBase });
  // Supports standalone localStorage persistence or controlled state lifted into the unified root app.
  const isControlledProgress = untrack(() => Boolean(props.progress && props.onProgressChange));
  const initialProgress = untrack(() =>
    props.progress ? props.progress() : (props.initialProgress ?? loadProgress()),
  );
  const initialActivity = untrack(() => props.initialActivity);
  const initialSeed = untrack(() => props.seed);
  const [localProgress, setLocalProgress] = createSignal<ProgressState>(initialProgress);
  const progress = (): ProgressState => (props.progress ? props.progress() : localProgress());
  const setProgress = (next: ProgressState): void => {
    if (props.onProgressChange) props.onProgressChange(next);
    else setLocalProgress(next);
  };
  const [session, setSession] = createSignal<GameSession | null>(
    initialActivity ? startActivity(initialActivity, initialProgress, initialSeed) : null,
  );
  const [showSettings, setShowSettings] = createSignal(false);
  const [switches, setSwitches] = createSignal<SoundSwitches>({ ...sound.switches });
  const [celebrating, setCelebrating] = createSignal(false);
  const [leveledUpTier, setLeveledUpTier] = createSignal<number | null>(null);
  const [hopSeq, setHopSeq] = createSignal(0);
  let advanceCtrl: AbortController | null = null;
  const activeMeta = createMemo<ActivityMeta | null>(() => {
    const current = session();
    return current ? ACTIVITY_BY_ID[current.activity] ?? null : null;
  });
  const worldAssets = createMemo<WorldAssets | null>(() => {
    const meta = activeMeta();
    return meta ? worldAssetsFor(meta.world, assetBase) : null;
  });
  const cancelPendingAdvance = (): void => {
    advanceCtrl?.abort();
    advanceCtrl = null;
  };
  const ensureAudio = (world: WorldId): void => {
    sound.unlock();
    sound.update(world);
  };
  const currentWorld = (): WorldId => activeMeta()?.world ?? "sanctuary";
  const openActivity = (id: ActivityId): void => {
    cancelPendingAdvance();
    setCelebrating(false);
    setLeveledUpTier(null);
    setShowSettings(false);
    ensureAudio(ACTIVITY_BY_ID[id].world);
    sound.effects.tapPop();
    const started = startActivity(id, progress(), props.seed);
    setSession(started);
    sound.voice.say(promptForRound(started.round));
  };
  const goHome = (): void => {
    cancelPendingAdvance();
    setCelebrating(false);
    setLeveledUpTier(null);
    sound.voice.stop();
    if (props.onExitActivity) {
      sound.effects.tapPop();
      sound.ambience.stop();
      setSession(null);
      props.onExitActivity();
      return;
    }
    ensureAudio("sanctuary");
    sound.effects.tapPop();
    setSession(null);
  };
  const handleAnswer = (input: string | number): void => {
    const current = session();
    if (!current || current.round.solved) return;
    ensureAudio(ACTIVITY_BY_ID[current.activity].world);
    const result = answerRound(current, progress(), input);
    const isLevelUp = result.completedRound && result.tierTransition === "up";
    setSession(result.session);
    setProgress(result.progress);
    if (isLevelUp) sound.effects.levelUp();
    else playRoundEffect(sound, result.feedback.effect);
    const line = voiceForFeedback(result.feedback);
    if (line) sound.voice.say(line);
    if (!result.completedRound) return;
    setLeveledUpTier(isLevelUp ? activeTier(result.progress, current.activity) : null);
    setCelebrating(true);
    setHopSeq((count) => count + 1);
    cancelPendingAdvance();
    const controller = new AbortController();
    advanceCtrl = controller;
    const timing = props.celebrationTiming;
    const minMs = isLevelUp ? (timing?.levelUpMinMs ?? LEVEL_UP_MIN_MS) : (timing?.minMs ?? CELEBRATION_MIN_MS);
    const maxWaitMs = isLevelUp
      ? (timing?.levelUpMaxWaitMs ?? LEVEL_UP_MAX_WAIT_MS)
      : (timing?.maxWaitMs ?? CELEBRATION_MAX_WAIT_MS);
    // Hold briefly and let celebration speech finish (bounded by maxWaitMs) before dealing the next round.
    void waitForCelebration(sound.voice.whenIdle(), minMs, maxWaitMs, controller.signal).then(() => {
      if (controller.signal.aborted) return;
      advanceCtrl = null;
      setCelebrating(false);
      setLeveledUpTier(null);
      const latest = session();
      if (!latest) return;
      const advanced = nextRound(latest, progress());
      setSession(advanced);
      sound.voice.say(promptForRound(advanced.round));
    });
  };
  const replay = (): void => {
    const current = session();
    if (!current || current.round.solved || celebrating()) return;
    ensureAudio(ACTIVITY_BY_ID[current.activity].world);
    sound.effects.tapPop();
    sound.voice.say(promptForRound(current.round));
  };
  const tapBarnabyHelp = (): void => {
    const current = session();
    if (!current || current.round.solved || celebrating()) return;
    ensureAudio(ACTIVITY_BY_ID[current.activity].world);
    setSession(markHelpUsed(current));
    setHopSeq((count) => count + 1);
    sound.effects.boing();
    sound.voice.say(helpForRound(current.round));
  };
  const tapHomeBarnaby = (): void => {
    ensureAudio("sanctuary");
    sound.effects.boing();
    sound.voice.say({ kind: "prompt", parts: [{ say: "Hi friend! Pick any game card to play!" }] });
  };
  const handleTapStar = (index: number): void => {
    const current = session();
    if (!current || current.round.kind !== "counting" || current.round.solved) return;
    ensureAudio("moon");
    let count = index + 1;
    setSession((prev) => {
      if (!prev || prev.round.kind !== "counting" || prev.round.solved) return prev;
      const updated = tapCountingStar(prev, index);
      count = updated.round.kind === "counting" ? updated.round.tappedStars.indexOf(index) + 1 : index + 1;
      return updated;
    });
    sound.effects.marimba(Math.max(0, count - 1));
    sound.voice.say({ kind: "answer", parts: [{ number: count }] });
  };
  const speakSound = (value: string): void => {
    ensureAudio(currentWorld());
    sound.effects.woodTap();
    sound.voice.say({ kind: "answer", parts: [{ sound: value }] });
  };
  const speakWord = (word: string): void => {
    ensureAudio(currentWorld());
    sound.effects.tapPop();
    sound.voice.say({ kind: "answer", parts: [{ word }] });
  };
  const speakText = (text: string): void => {
    ensureAudio(currentWorld());
    sound.effects.tapPop();
    sound.voice.say({ kind: "answer", parts: [{ say: text }] });
  };
  const speakNumber = (value: number): void => {
    ensureAudio(currentWorld());
    sound.effects.marimba(Math.max(0, (value - 1) % 10));
    sound.voice.say({ kind: "answer", parts: [{ number: value }] });
  };
  const toggleMasterSound = (): void => {
    ensureAudio(currentWorld());
    const nextMuted = !switches().muted;
    sound.setSwitch("muted", nextMuted);
    setSwitches({ ...sound.switches });
    if (!nextMuted) sound.effects.tapPop();
  };
  const toggleChannel = (name: SwitchName): void => {
    ensureAudio(currentWorld());
    sound.setSwitch(name, !switches()[name]);
    setSwitches({ ...sound.switches });
  };
  const openSettings = (): void => {
    ensureAudio("sanctuary");
    sound.effects.tapPop();
    setShowSettings(true);
  };
  const closeSettings = (): void => {
    setShowSettings(false);
  };
  const patchSettings = (patch: SettingsPatch): void => {
    setProgress(updateSettings(progress(), patch));
  };
  const resetAllProgress = (): void => {
    setProgress(resetProgress());
  };
  const readingCallbacks: ReadingBoardCallbacks = {
    onAnswer: handleAnswer,
    onSpeakSound: speakSound,
    onSpeakWord: speakWord,
    onSpeakText: speakText,
  };
  const mathCallbacks: MathBoardCallbacks = {
    onAnswer: handleAnswer,
    onTapStar: handleTapStar,
    onReplay: replay,
    onSpeakNumber: speakNumber,
    onSpeakText: speakText,
  };
  createEffect(
    () => localProgress(),
    (next, prev) => {
      if (!isControlledProgress && prev !== undefined) saveProgress(next);
    },
  );
  createEffect(
    () => props.initialActivity,
    (nextId, prevId) => {
      if (prevId !== undefined && nextId && nextId !== prevId) openActivity(nextId);
    },
  );
  // Wait until reactive setup settles before triggering initial narration, deep links, and listeners.
  onSettled(() => {
    const initial = session();
    if (initial && props.onExitActivity) {
      sound.update(ACTIVITY_BY_ID[initial.activity].world);
      sound.voice.say(promptForRound(initial.round));
    } else if (!props.initialActivity && !props.onExitActivity) {
      const requested = new URLSearchParams(window.location.search).get("activity");
      if (requested && requested in ACTIVITY_BY_ID) {
        setSession(startActivity(requested as ActivityId, progress(), props.seed));
      }
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        if (showSettings()) closeSettings();
        else if (session()) goHome();
      } else if ((event.key === "r" || event.key === "R") && session() && !showSettings()) {
        replay();
      }
    };
    const onVisibilityChange = (): void => {
      if (document.hidden) {
        sound.voice.stop();
        sound.ambience.stop();
      } else if (session() && sound.isUnlocked) {
        sound.mixer.resume();
        sound.update(currentWorld());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelPendingAdvance();
      if (props.sound) {
        sound.voice.stop();
        sound.ambience.stop();
      } else {
        sound.dispose();
      }
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  });
  return {
    progress,
    session,
    showSettings,
    switches,
    celebrating,
    leveledUpTier,
    hopSeq,
    activeMeta,
    worldAssets,
    openActivity,
    goHome,
    replay,
    tapBarnabyHelp,
    tapHomeBarnaby,
    toggleMasterSound,
    toggleChannel,
    openSettings,
    closeSettings,
    patchSettings,
    resetAllProgress,
    readingCallbacks,
    mathCallbacks,
  };
}

/** Maps logical engine feedback effects to WebAudio synthesized sound cues. */
function playRoundEffect(sound: Sound, effect: RoundEffect): void {
  switch (effect) {
    case "tap":
      sound.effects.tapPop();
      return;
    case "dock":
      sound.effects.clack();
      return;
    case "correct":
      sound.effects.fanfare();
      return;
    case "wrong":
      sound.effects.softBonk();
      return;
    case "hatch":
      sound.effects.eggCrack();
      return;
    case "star":
      sound.effects.starCollect();
      return;
    case "splash":
      sound.effects.splash(0.8);
      return;
    case "rocket":
      sound.effects.whistle();
      return;
    case "pageTurn":
      sound.effects.pageTurn();
      return;
  }
}
