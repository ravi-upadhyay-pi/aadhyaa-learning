import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { SceneChoice } from "../model/types";
import styles from "./ChoiceOverlay.module.css";

export interface ChoiceOverlayProps {
  prompt: string;
  choices: readonly SceneChoice[];
  onPick: (choice: SceneChoice) => void;
}

/** Interactive branching choice cards floating cleanly over the stage. */
export function ChoiceOverlay(props: ChoiceOverlayProps): JSX.Element {
  return (
    <div
      class={styles.overlay}
      data-testid="choice-overlay"
      role="group"
      aria-label="Choose what happens next"
    >
      <div class={styles.prompt} data-testid="choice-prompt">
        {props.prompt}
      </div>
      <div class={styles.buttons}>
        <For each={props.choices}>
          {(choice) => (
            <button
              type="button"
              class={[styles.choiceBtn, choice.tone === "kind" ? styles.kind : styles.neutral]}
              data-testid={`choice-btn-${choice.id}`}
              onClick={() => props.onPick(choice)}
            >
              <span class={styles.emoji} aria-hidden="true">{choice.emoji}</span>
              <span class={styles.label}>{choice.label}</span>
            </button>
          )}
        </For>
      </div>
    </div>
  );
}
