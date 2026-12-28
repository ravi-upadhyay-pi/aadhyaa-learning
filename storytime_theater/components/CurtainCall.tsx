import type { JSX } from "@solidjs/web";
import { ConfettiBurst, HomeIcon, IconButton, ReplayIcon, StarIcon } from "@aadhyaa/ui";
import styles from "./CurtainCall.module.css";

export interface CurtainCallProps {
  onReplay: () => void;
  onShelf: () => void;
}

/** Celebration overlay shown when finishing a story, with golden confetti and replay/home actions. */
export function CurtainCall(props: CurtainCallProps): JSX.Element {
  return (
    <div class={styles.overlay} data-testid="curtain-call">
      <ConfettiBurst active shape="stars" count={14} loop />
      <div class={styles.badge}>
        <div class={styles.bigStar}>
          <StarIcon filled />
        </div>
        <div class={styles.actions}>
          <IconButton
            size="lg"
            tone="teal"
            testId="replay-story"
            aria-label="Play story again"
            onClick={() => props.onReplay()}
          >
            <ReplayIcon />
          </IconButton>
          <IconButton
            size="lg"
            tone="coral"
            testId="back-to-shelf"
            aria-label="Back to Story Shelf"
            onClick={() => props.onShelf()}
          >
            <HomeIcon />
          </IconButton>
        </div>
      </div>
    </div>
  );
}
