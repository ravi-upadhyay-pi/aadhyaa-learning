import { createEffect, createMemo, createSignal, onSettled } from "solid-js";
import type { MathBoardCallbacks, ReadingBoardCallbacks } from "../boards/types";
import { ACTIVITY_BY_ID } from "../engine/curriculum";
import { helpForRound, promptForRound, voiceForFeedback } from "../engine/narrator";
import {
  answerRound,
  loadProgress,
  nextRound,
  resetProgress,
  saveProgress,
  startActivity,
  tapCountingStar,
  updateSettings,
} from "../engine/session";
import type {
  ActivityId,
  ActivityMeta,
  AgePreset,
  Difficulty,
  GameSession,
  ProgressState,
  RoundEffect,
  WorldId,
} from "../engine/types";
import type { SoundSwitches, SwitchName } from "../sound/mixer";
import { Sound } from "../sound/sound";

export interface LetterCoveAppProps {
  initialActivity?: ActivityId;
  initialProgress?: ProgressState;
  sound?: Sound;
  seed?: number;
}

export interface WorldAssets {
  bg: string;
  hero: string;
  ambience: number;
}

export type SettingsPatch = Partial<{
  agePreset: AgePreset;
  difficulty: Difficulty;
  readingStageOverride: number | null;
  mathSkillOverride: number | null;
}>;

export const WORLD_ASSETS: Record<WorldId, WorldAssets> = {
  reef: {
    bg: "./img/stage_reef/bg_coral_reef.webp",
    hero: "./img/stage_reef/hero_barnaby_sub.webp",
    ambience: 0,
  },
  city: {
    bg: "./img/stage_city/bg_toy_city.webp",
    hero: "./img/stage_city/hero_barnaby_train.webp",
    ambience: 1,
  },
  village: {
    bg: "./img/stage_village/bg_storybook_village.webp",
    hero: "./img/stage_village/hero_barnaby_village.webp",
    ambience: 2,
  },
  moon: {
    bg: "./img/stage_moon/bg_moonbase.webp",
    hero: "./img/stage_moon/hero_barnaby_rover.webp",
    ambience: 3,
  },
  dino: {
    bg: "./img/stage_dino/bg_dino_valley.webp",
    hero: "./img/stage_dino/hero_barnaby_jeep.webp",
    ambience: 4,
  },
  sanctuary: {
    bg: "./img/stage_sanctuary/bg_sanctuary.webp",
    hero: "./img/stage_village/hero_barnaby_village.webp",
    ambience: 5,
  },
};

const CELEBRATION_MS = 900;

/** Owns Letter Cove session state, audio orchestration, keyboard shortcuts, and URL deep-linking. */
export function useCoveController(props: LetterCoveAppProps) {
  const sound = props.sound ?? new Sound();
  const initialProgress = props.initialProgress ?? loadProgress();
  const [progress, setProgress] = createSignal<ProgressState>(initialProgress);
  const [session, setSession] = createSignal<GameSession | null>(
    props.initialActivity ? startActivity(props.initialActivity, initialProgress, props.seed) : null,
  );
  const [showSettings, setShowSettings] = createSignal(false);
  const [switches, setSwitches] = createSignal<SoundSwitches>({ ...sound.switches });
  const [celebrating, setCelebrating] = createSignal(false);
  const [hopSeq, setHopSeq] = createSignal(0);
  let nextTimer: number | undefined;
  const activeMeta = createMemo<ActivityMeta | null>(() => {
    const current = session();
    return current ? ACTIVITY_BY_ID[current.activity] ?? null : null;
  });
  const worldAssets = createMemo<WorldAssets | null>(() => {
    const meta = activeMeta();
    return meta ? WORLD_ASSETS[meta.world] : null;
  });
  const clearNextTimer = (): void => {
    if (nextTimer === undefined) return;
    window.clearTimeout(nextTimer);
    nextTimer = undefined;
  };
  const ensureAudio = (world: WorldId): void => {
    if (typeof AudioContext === "undefined") return;
    sound.unlock();
    sound.update(WORLD_ASSETS[world].ambience);
  };
  const currentWorld = (): WorldId => activeMeta()?.world ?? "sanctuary";
  const openActivity = (id: ActivityId): void => {
    clearNextTimer();
    setCelebrating(false);
    setShowSettings(false);
    ensureAudio(ACTIVITY_BY_ID[id].world);
    sound.effects.tapPop();
    const started = startActivity(id, progress(), props.seed);
    setSession(started);
    sound.voice.say(promptForRound(started.round));
  };
  const goHome = (): void => {
    clearNextTimer();
    setCelebrating(false);
    ensureAudio("sanctuary");
    sound.effects.tapPop();
    sound.voice.stop();
    setSession(null);
  };
  const handleAnswer = (input: string | number): void => {
    const current = session();
    if (!current || current.round.solved) return;
    ensureAudio(ACTIVITY_BY_ID[current.activity].world);
    const result = answerRound(current, progress(), input);
    setSession(result.session);
    setProgress(result.progress);
    playRoundEffect(sound, result.feedback.effect);
    const line = voiceForFeedback(result.feedback);
    if (line) sound.voice.say(line);
    if (!result.completedRound) return;
    setCelebrating(true);
    setHopSeq((count) => count + 1);
    clearNextTimer();
    nextTimer = window.setTimeout(() => {
      nextTimer = undefined;
      setCelebrating(false);
      const latest = session();
      if (!latest) return;
      const advanced = nextRound(latest, progress());
      setSession(advanced);
      sound.voice.say(promptForRound(advanced.round));
    }, CELEBRATION_MS);
  };
  const replay = (): void => {
    const current = session();
    if (!current) return;
    ensureAudio(ACTIVITY_BY_ID[current.activity].world);
    sound.effects.tapPop();
    sound.voice.say(promptForRound(current.round));
  };
  const tapBarnabyHelp = (): void => {
    const current = session();
    if (!current) return;
    ensureAudio(ACTIVITY_BY_ID[current.activity].world);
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
    const updated = tapCountingStar(current, index);
    setSession(updated);
    const count = updated.round.kind === "counting" ? updated.round.tappedStars.length : index + 1;
    sound.effects.marimba(count - 1);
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
    setProgress((prev) => updateSettings(prev, patch));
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
  };
  createEffect(
    () => progress(),
    (next, prev) => {
      if (prev !== undefined) saveProgress(next);
    },
  );
  onSettled(() => {
    if (!props.initialActivity) {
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
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearNextTimer();
      sound.voice.stop();
      window.removeEventListener("keydown", onKeyDown);
    };
  });
  return {
    progress,
    session,
    showSettings,
    switches,
    celebrating,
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
