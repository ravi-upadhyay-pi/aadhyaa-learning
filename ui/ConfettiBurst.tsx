import { Repeat, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import styles from "./ConfettiBurst.module.css";

export type ConfettiShape = "squares" | "stars";

export interface ConfettiBurstProps {
  active: boolean;
  shape?: ConfettiShape;
  count?: number;
  loop?: boolean;
}

const COLORS = ["#fbbf24", "#22c55e", "#0ea5e9", "#f43f5e", "#ff8b3d", "#a855f7"] as const;

/** Pure-CSS celebratory burst rendering either one-shot colored squares or looping golden stars. */
export function ConfettiBurst(props: ConfettiBurstProps): JSX.Element {
  const shape = () => props.shape ?? "squares";
  return (
    <Show when={props.active}>
      <div
        class={styles.layer}
        aria-hidden="true"
        data-testid="confetti-burst"
        data-shape={shape()}
      >
        <Repeat count={props.count ?? 16}>
          {(index) => (
            <span
              class={[styles.piece, styles[shape()], props.loop ? styles.loop : styles.once]}
              data-confetti-piece="true"
              style={pieceStyle(index, shape(), Boolean(props.loop))}
            />
          )}
        </Repeat>
      </div>
    </Show>
  );
}

function pieceStyle(index: number, shape: ConfettiShape, loop: boolean): JSX.CSSProperties {
  const left = `${6 + ((index * 7) % 88)}%`;
  const delay = loop ? `${(index % 5) * 0.16}s` : `${(index % 4) * 0.06}s`;
  const drift = `${((index % 5) - 2) * 18}px`;
  if (shape === "stars") {
    return { left, "animation-delay": delay };
  }
  return {
    left,
    "animation-delay": delay,
    "background-color": COLORS[index % COLORS.length],
    "--drift": drift,
  };
}
