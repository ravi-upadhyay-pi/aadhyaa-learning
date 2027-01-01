import { For, Show, createSignal, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import styles from "./PlaybackBar.module.css";

export interface TopChromeProps {
  sceneCount: number;
  sceneIndex: number;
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

/** Top cinema chrome with toddler-safe 2-tap exit, scene dots, and Music/Voice/Captions toggles. */
export function TopChrome(props: TopChromeProps): JSX.Element {
  const [confirmExit, setConfirmExit] = createSignal(false);
  let exitTimer: ReturnType<typeof setTimeout> | null = null;
  onSettled(() => () => {
    if (exitTimer) globalThis.clearTimeout(exitTimer);
  });
  const handleExitClick = (): void => {
    if (confirmExit()) {
      if (exitTimer) globalThis.clearTimeout(exitTimer);
      setConfirmExit(false);
      props.onExit();
      return;
    }
    setConfirmExit(true);
    if (exitTimer) globalThis.clearTimeout(exitTimer);
    exitTimer = globalThis.setTimeout(() => setConfirmExit(false), 2500);
  };
  return (
    <header class={styles.topBar} data-testid="top-chrome">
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
      <SceneDots
        sceneCount={props.sceneCount}
        sceneIndex={props.sceneIndex}
        onSeek={props.onSeek}
        class={styles.topDots}
      />
      <div class={styles.toggles}>
        <button
          type="button"
          class={[styles.toggleBtn, { [styles.toggleOff]: !props.musicEnabled }]}
          data-testid="music-toggle"
          aria-label={props.musicEnabled ? "Mute music" : "Enable music"}
          aria-pressed={props.musicEnabled ? "true" : "false"}
          onClick={props.onToggleMusic}
        >
          ♪
        </button>
        <button
          type="button"
          class={[styles.toggleBtn, { [styles.toggleOff]: !props.soundEnabled }]}
          data-testid="voice-toggle"
          aria-label={props.soundEnabled ? "Mute voice" : "Enable voice"}
          aria-pressed={props.soundEnabled ? "true" : "false"}
          onClick={props.onToggleSound}
        >
          {props.soundEnabled ? "🔊" : "🔇"}
        </button>
        <button
          type="button"
          class={[styles.toggleBtn, { [styles.toggleOff]: !props.showCaptions }]}
          data-testid="captions-toggle"
          aria-label={props.showCaptions ? "Hide captions" : "Show captions"}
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
        aria-pressed={props.playing ? "false" : "true"}
        onClick={props.onTogglePlay}
      >
        {props.playing ? "❚❚" : "▶"}
      </button>
      <button
        type="button"
        class={[styles.autoPill, { [styles.autoOn]: props.autoAdvance }]}
        data-testid="auto-toggle"
        aria-label={props.autoAdvance ? "Turn auto-advance off" : "Turn auto-advance on"}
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
          <svg class={styles.arcSvg} viewBox="0 0 48 48" aria-hidden="true">
            <circle cx="24" cy="24" r="21" class={styles.arcTrack} />
            <circle cx="24" cy="24" r="21" class={styles.arcFill} />
          </svg>
        </Show>
        <span>›</span>
      </button>
    </div>
  );
}
