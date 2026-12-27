import { For, type Component } from "solid-js";
import { HomeIcon, ReplayIcon, StarStickerIcon } from "./Icons";

export interface CurtainCallProps {
  onReplay: () => void;
  onShelf: () => void;
}

const CONFETTI = Array.from({ length: 14 }, (_, idx) => idx);

export const CurtainCall: Component<CurtainCallProps> = (props) => (
  <div class="th-curtain-call" data-testid="curtain-call">
    <div class="th-confetti-layer" aria-hidden="true">
      <For each={CONFETTI}>
        {(i) => (
          <span
            class="th-confetti-star"
            style={{
              left: `${6 + ((i * 7) % 88)}%`,
              "animation-delay": `${(i % 5) * 0.16}s`,
            }}
          />
        )}
      </For>
    </div>
    <div class="th-curtain-badge">
      <div class="th-big-star">
        <StarStickerIcon filled />
      </div>
      <div class="th-curtain-actions">
        <button
          type="button"
          class="th-action-pill th-action-pill--replay"
          data-testid="replay-story"
          aria-label="Play story again"
          onClick={() => props.onReplay()}
        >
          <ReplayIcon />
        </button>
        <button
          type="button"
          class="th-action-pill th-action-pill--shelf"
          data-testid="back-to-shelf"
          aria-label="Back to Story Shelf"
          onClick={() => props.onShelf()}
        >
          <HomeIcon />
        </button>
      </div>
    </div>
  </div>
);
