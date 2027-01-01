import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { StarIcon } from "@aadhyaa/ui";
import styles from "./StoryFinale.module.css";

export interface StoryFinaleProps {
  title: string;
  finaleLine: string;
  foundCount: number;
  totalCount: number;
  hasNextStory: boolean;
  onReplay: () => void;
  onNextStory: () => void;
  onHome: () => void;
}

/** Warm celebration overlay floating above Scene 6 with discovered wonders and replay/next actions. */
export function StoryFinale(props: StoryFinaleProps): JSX.Element {
  return (
    <div class={styles.overlay} data-testid="story-finale">
      <div class={styles.card}>
        <div class={styles.starBurst} aria-hidden="true">
          <StarIcon filled />
        </div>
        <h2 class={styles.title}>{props.title}</h2>
        <p class={styles.line}>{props.finaleLine}</p>
        <p class={styles.wonders} data-testid="finale-wonders">
          Hidden Wonders Found: {props.foundCount} / {props.totalCount}
        </p>
        <div class={styles.actions}>
          <button
            type="button"
            class={styles.secondaryBtn}
            data-testid="finale-replay-btn"
            onClick={props.onReplay}
          >
            Read Again
          </button>
          <Show when={props.hasNextStory}>
            <button
              type="button"
              class={styles.primaryBtn}
              data-testid="finale-next-story-btn"
              onClick={props.onNextStory}
            >
              Next Story
            </button>
          </Show>
          <button
            type="button"
            class={styles.secondaryBtn}
            data-testid="finale-home-btn"
            onClick={props.onHome}
          >
            All Stories
          </button>
        </div>
      </div>
    </div>
  );
}
