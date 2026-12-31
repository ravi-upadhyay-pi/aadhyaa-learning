import type { JSX } from "@solidjs/web";
import styles from "./ChoiceTile.module.css";

export type ChoiceVariant = "wood" | "bubble" | "card" | "tray" | "word";
export type ChoiceState = "idle" | "wrong" | "solved" | "hint" | "placed";

export interface ChoiceTileProps {
  variant: ChoiceVariant;
  state?: ChoiceState;
  disabled?: boolean;
  correct?: boolean;
  testId?: string;
  "aria-label"?: string;
  style?: JSX.CSSProperties;
  class?: string;
  onSelect: () => void;
  children: JSX.Element;
}

/** Tactile interactive choice button supporting themed surface variants and `data-state` styling. */
export function ChoiceTile(props: ChoiceTileProps): JSX.Element {
  const state = () => props.state ?? "idle";
  return (
    <button
      type="button"
      class={[styles.tile, styles[props.variant], styles[state()], props.class]}
      data-state={state()}
      data-correct={props.correct ? "true" : undefined}
      data-testid={props.testId}
      aria-label={props["aria-label"]}
      disabled={props.disabled}
      style={props.style}
      onClick={() => props.onSelect()}
    >
      {props.children}
    </button>
  );
}

/** Resolves the visual state of an interactive choice tile from round status. */
export function resolveChoiceState(opts: {
  isTarget: boolean;
  isWrong?: boolean;
  solved: boolean;
  misses: number;
  placed?: boolean;
}): ChoiceState {
  if (opts.placed) return "placed";
  if (opts.solved && opts.isTarget) return "solved";
  if (opts.isWrong) return "wrong";
  if (!opts.solved && opts.misses >= 2 && opts.isTarget) return "hint";
  return "idle";
}
