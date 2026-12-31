import type { JSX } from "@solidjs/web";
import { CrankWheelSvg, useTimedFlag } from "@aadhyaa/ui";
import styles from "./RewindCrank.module.css";

export interface RewindCrankProps {
  onSpinDone: () => void;
  onSpinStart: () => void;
}

/** Spin-wheel prompt rendered after an uh-oh branch to animate rewinding back to the decision node. */
export function RewindCrank(props: RewindCrankProps): JSX.Element {
  const [spinning, startSpin] = useTimedFlag(620, () => props.onSpinDone());
  const handleClick = (): void => {
    if (spinning()) return;
    startSpin();
    props.onSpinStart();
  };
  return (
    <div class={styles.overlay}>
      <button
        type="button"
        class={[styles.btn, { [styles.spinning]: spinning() }]}
        data-testid="rewind-crank"
        data-spinning={spinning() ? "true" : undefined}
        aria-label="Spin magic time wheel to try another way"
        onClick={handleClick}
      >
        <CrankWheelSvg class={styles.wheel} />
      </button>
    </div>
  );
}
