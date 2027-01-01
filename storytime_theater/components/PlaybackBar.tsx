import { For, Show, createEffect, createSignal, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import styles from "./PlaybackBar.module.css";

export interface TopChromeProps {
  sceneCount: number;
  sceneIndex: number;
  showDots: boolean;
  musicEnabled: boolean;
  soundEnabled: boolean;
  showCaptions: boolean;
  onExit: () => void;
  onSeek: (index: number) => void;
  onToggleMusic: () => void;
  onToggleSound: () => void;
  onToggleCaptions: () => void;
}

export interface SceneDotsProps {
  sceneCount: number;
  sceneIndex: number;
  onSeek: (index: number) => void;
  class?: string;
}

export interface ControlStripProps {
  playing: boolean;
  autoAdvance: boolean;
  canPrev: boolean;
  isLastScene: boolean;
  countdownActive: boolean;
  countdownMs: number;
  onPrev: () => void;
  onReplay: () => void;
  onTogglePlay: () => void;
  onToggleAuto: () => void;
  onNext: () => void;
}

/** Interactive 6-scene dot navigator with generous 44×44px toddler touch targets. */
export function SceneDots(props: SceneDotsProps): JSX.Element {
  return (
    <div class={[styles.dots, props.class]} role="group" aria-label="Story scenes">
      <For each={Array.from({ length: props.sceneCount }, (_, i) => i)}>
        {(idx) => {
          const isCurrent = (): boolean => idx === props.sceneIndex;
          const isVisited = (): boolean => idx < props.sceneIndex;
          return (
            <button
              type="button"
              class={[styles.dotBtn, { [styles.dotCurrent]: isCurrent(), [styles.dotVisited]: isVisited() }]}
              data-testid={`scene-dot-${idx}`}
              aria-label={`Scene ${idx + 1} of ${props.sceneCount}`}
              aria-current={isCurrent() ? "step" : undefined}
              onClick={() => props.onSeek(idx)}
            >
              <span class={styles.dotVisual} aria-hidden="true" />
            </button>
          );
        }}
      </For>
    </div>
  );
}

/** Top cinema chrome with toddler-safe 2-tap exit, optional scene dots, and Music/Voice/Captions toggles. */
export function TopChrome(props: TopChromeProps): JSX.Element {
  const [confirmExit, setConfirmExit] = createSignal(false);
  let exitTimer: ReturnType<typeof setTimeout> | null = null;
  const clearExitTimer = (): void => {
    if (exitTimer !== null) {
      globalThis.clearTimeout(exitTimer);
      exitTimer = null;
    }
  };
  createEffect(
    () => props.sceneIndex,
    () => {
      clearExitTimer();
      setConfirmExit(false);
    },
  );
  onSettled(() => clearExitTimer);
  const handleExitClick = (): void => {
    if (confirmExit()) {
      clearExitTimer();
      setConfirmExit(false);
      props.onExit();
      return;
    }
    setConfirmExit(true);
    clearExitTimer();
    exitTimer = globalThis.setTimeout(() => setConfirmExit(false), 2500);
  };
  return (
    <header
      class={[styles.topBar, { [styles.topBarCompact]: !props.showDots }]}
      data-testid="top-chrome"
    >
      <button
        type="button"
        class={[styles.exitBtn, { [styles.exitConfirm]: confirmExit() }]}
        data-testid="exit-btn"
        aria-label={confirmExit() ? "Tap again to leave story" : "Leave story"}
        onClick={handleExitClick}
      >
        <Show when={confirmExit()} fallback={<span aria-hidden="true">‹</span>}>
          <span class={styles.exitLabel}>Tap again to leave</span>
        </Show>
      </button>
      <Show when={props.showDots}>
        <SceneDots
          sceneCount={props.sceneCount}
          sceneIndex={props.sceneIndex}
          onSeek={props.onSeek}
          class={styles.topDots}
        />
      </Show>
      <div class={styles.toggles}>
        <button
          type="button"
          class={[styles.toggleBtn, { [styles.toggleOff]: !props.musicEnabled }]}
          data-testid="music-toggle"
          aria-label="Music"
          aria-pressed={props.musicEnabled ? "true" : "false"}
          onClick={props.onToggleMusic}
        >
          <MusicGlyph off={!props.musicEnabled} />
        </button>
        <button
          type="button"
          class={[styles.toggleBtn, { [styles.toggleOff]: !props.soundEnabled }]}
          data-testid="voice-toggle"
          aria-label="Voice"
          aria-pressed={props.soundEnabled ? "true" : "false"}
          onClick={props.onToggleSound}
        >
          <SpeakerGlyph muted={!props.soundEnabled} />
        </button>
        <button
          type="button"
          class={[styles.toggleBtn, { [styles.toggleOff]: !props.showCaptions }]}
          data-testid="captions-toggle"
          aria-label="Captions"
          aria-pressed={props.showCaptions ? "true" : "false"}
          onClick={props.onToggleCaptions}
        >
          Aa
        </button>
      </div>
    </header>
  );
}

/** Single-row bottom transport controls docked cleanly beneath the Story Ribbon. */
export function ControlStrip(props: ControlStripProps): JSX.Element {
  return (
    <div class={styles.controls} data-testid="playback-bar">
      <button
        type="button"
        class={styles.ctrlBtn}
        data-testid="prev-btn"
        aria-label="Previous scene"
        disabled={!props.canPrev}
        onClick={props.onPrev}
      >
        ‹
      </button>
      <button
        type="button"
        class={styles.ctrlBtn}
        data-testid="replay-btn"
        aria-label="Replay scene"
        onClick={props.onReplay}
      >
        ↺
      </button>
      <button
        type="button"
        class={styles.playBtn}
        data-testid="play-pause-btn"
        aria-label={props.playing ? "Pause story" : "Play story"}
        onClick={props.onTogglePlay}
      >
        <Show when={props.playing} fallback={<PlayGlyph />}>
          <PauseGlyph />
        </Show>
      </button>
      <button
        type="button"
        class={[styles.autoPill, { [styles.autoOn]: props.autoAdvance }]}
        data-testid="auto-toggle"
        aria-label="Auto-advance"
        aria-pressed={props.autoAdvance ? "true" : "false"}
        onClick={props.onToggleAuto}
      >
        Auto
      </button>
      <button
        type="button"
        class={[styles.ctrlBtn, styles.nextBtn, { [styles.nextCountdown]: props.countdownActive }]}
        data-testid="next-btn"
        aria-label={props.isLastScene ? "Finish story" : "Next scene"}
        onClick={props.onNext}
      >
        <Show when={props.countdownActive}>
          <svg
            class={styles.arcSvg}
            viewBox="0 0 48 48"
            style={{ "--countdown-ms": `${props.countdownMs}ms` }}
            aria-hidden="true"
          >
            <circle cx="24" cy="24" r="21" class={styles.arcTrack} />
            <circle cx="24" cy="24" r="21" class={styles.arcFill} />
          </svg>
        </Show>
        <span>›</span>
      </button>
    </div>
  );
}

function MusicGlyph(props: { off: boolean }): JSX.Element {
  return (
    <svg class={styles.glyph} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M10 17.5a2.5 2.5 0 1 1-2-2.45V6l9-2v10.5a2.5 2.5 0 1 1-2-2.45V6.6l-5 1.1z" fill="currentColor" />
      <Show when={props.off}>
        <path d="M4 4l16 16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
      </Show>
    </svg>
  );
}

function SpeakerGlyph(props: { muted: boolean }): JSX.Element {
  return (
    <svg class={styles.glyph} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9.5h3.8L13 5v14l-5.2-4.5H4z" fill="currentColor" />
      <Show
        when={props.muted}
        fallback={
          <path
            d="M16.2 8.8a4.6 4.6 0 0 1 0 6.4M18.9 6.2a8.2 8.2 0 0 1 0 11.6"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          />
        }
      >
        <path d="M16.5 9.2l5 5.6m0-5.6l-5 5.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" />
      </Show>
    </svg>
  );
}

function PlayGlyph(): JSX.Element {
  return (
    <svg class={styles.transportGlyph} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.5l11 6.5-11 6.5z" fill="currentColor" />
    </svg>
  );
}

function PauseGlyph(): JSX.Element {
  return (
    <svg class={styles.transportGlyph} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" />
    </svg>
  );
}
