import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import styles from "./TapSparkles.module.css";

export interface TapSparklesProps {
  active: boolean;
}

const SPARKLE_ANGLES = [-48, -16, 18, 48] as const;

/** Four-star golden sparkle burst shown above tapped helpers, puppets, and props. */
export function TapSparkles(props: TapSparklesProps): JSX.Element {
  return (
    <Show when={props.active}>
      <span class={styles.burst} data-testid="tap-sparkles" aria-hidden="true">
        <For each={SPARKLE_ANGLES}>
          {(deg) => <span class={styles.sparkle} style={{ "--spark-angle": `${deg}deg` }} />}
        </For>
      </span>
    </Show>
  );
}
