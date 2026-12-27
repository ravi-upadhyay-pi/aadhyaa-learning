import { createSignal, type Component } from "solid-js";
import { CrankWheelSvg } from "./Icons";

export interface RewindCrankProps {
  onSpinDone: () => void;
  onSpinStart: () => void;
}

export const RewindCrank: Component<RewindCrankProps> = (props) => {
  const [spinning, setSpinning] = createSignal(false);

  const handleClick = (): void => {
    if (spinning()) return;
    setSpinning(true);
    props.onSpinStart();
    window.setTimeout(() => {
      setSpinning(false);
      props.onSpinDone();
    }, 620);
  };

  return (
    <div class="th-rewind-overlay">
      <button
        type="button"
        class="th-rewind-btn"
        classList={{ "th-rewind-btn--spinning": spinning() }}
        data-testid="rewind-crank"
        aria-label="Turn the cardboard rewind crank"
        onClick={handleClick}
      >
        <CrankWheelSvg />
      </button>
    </div>
  );
};
