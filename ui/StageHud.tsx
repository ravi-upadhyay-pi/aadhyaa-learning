import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { IconButton } from "./IconButton";
import { HomeIcon, SpeakerIcon } from "./Icons";
import styles from "./StageHud.module.css";

export interface StageHudProps {
  onHome: () => void;
  onReplay: () => void;
  homeLabel?: string;
  replayLabel?: string;
  homeTestId?: string;
  replayTestId?: string;
  center?: JSX.Element;
  overlay?: boolean;
}

/** Minimal two-button gameplay header with Home, optional centered progress slot, and Replay audio control. */
export function StageHud(props: StageHudProps): JSX.Element {
  return (
    <header class={[styles.hud, { [styles.overlay]: Boolean(props.overlay) }]} data-overlay={props.overlay ? "true" : undefined}>
      <IconButton
        aria-label={props.homeLabel ?? "Back"}
        testId={props.homeTestId}
        onClick={() => props.onHome()}
      >
        <HomeIcon />
      </IconButton>
      <Show when={props.center}>
        {(slot) => <div class={styles.center}>{slot()}</div>}
      </Show>
      <IconButton
        aria-label={props.replayLabel ?? "Hear again"}
        testId={props.replayTestId}
        onClick={() => props.onReplay()}
      >
        <SpeakerIcon />
      </IconButton>
    </header>
  );
}
