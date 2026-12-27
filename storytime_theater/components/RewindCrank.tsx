import { createEffect, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import { CrankWheelSvg } from "@aadhyaa/ui";
import styles from "./RewindCrank.module.css";

export interface RewindCrankProps {
  onSpinDone: () => void;
  onSpinStart: () => void;
}

export function RewindCrank(props: RewindCrankProps): JSX.Element {
  const [spinning, setSpinning] = createSignal(false);
  createEffect(
    () => spinning(),
    (isSpinning) => {
      if (!isSpinning) return;
      const id = window.setTimeout(() => {
        setSpinning(false);
        props.onSpinDone();
      }, 620);
      return () => window.clearTimeout(id);
    },
  );
  const handleClick = (): void => {
    if (spinning()) return;
    setSpinning(true);
    props.onSpinStart();
  };
  return (
    <div class={styles.overlay}>
      <button
        type="button"
        class={[styles.btn, { [styles.spinning]: spinning() }]}
        data-testid="rewind-crank"
        data-spinning={spinning() ? "true" : undefined}
        aria-label="Turn the cardboard rewind crank"
        onClick={handleClick}
      >
        <CrankWheelSvg class={styles.wheel} />
      </button>
    </div>
  );
}
