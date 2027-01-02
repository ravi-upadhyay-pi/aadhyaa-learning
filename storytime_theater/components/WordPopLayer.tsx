import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { WordPopCue } from "../model/types";
import styles from "./WordPopLayer.module.css";

export interface WordPopLayerProps {
  cue: WordPopCue | null;
  onTap: (cue: WordPopCue) => void;
}

/** Animated floating single-word card synced to narrator audio for CVC, Sight, and Kannada learning. */
export function WordPopLayer(props: WordPopLayerProps): JSX.Element {
  return (
    <div class={styles.layer} data-testid="word-pop-layer" aria-live="polite">
      <Show when={props.cue} keyed>
        {(cue) => (
          <button
            type="button"
            class={[
              styles.card,
              styles[modeClass(cue.mode)],
              styles[slotClass(cue.slot ?? "top-center")],
            ]}
            data-testid="word-pop-card"
            data-word-mode={cue.mode}
            aria-label={cue.mode === "kannada" ? `${cue.translit ?? ""} — ${cue.word}` : `Word: ${cue.word}`}
            onClick={() => props.onTap(cue)}
          >
            <Show
              when={cue.mode === "kannada"}
              fallback={
                <>
                  <span class={styles.wordText}>{cue.word}</span>
                  <Show when={cue.mode === "cvc"}>
                    <span class={styles.phonemeDots} aria-hidden="true">
                      <For each={cue.phonemes ?? cue.word.split("")}>
                        {() => <span class={styles.dot} />}
                      </For>
                    </span>
                  </Show>
                  <Show when={cue.mode === "sight"}>
                    <span class={styles.sightStar} aria-hidden="true">✦</span>
                  </Show>
                </>
              }
            >
              <span class={styles.kannadaScript}>{cue.kannada}</span>
              <span class={styles.kannadaMeta}>
                <span class={styles.translit}>{cue.translit}</span>
                <span class={styles.sep} aria-hidden="true">·</span>
                <span class={styles.english}>{cue.word}</span>
              </span>
            </Show>
          </button>
        )}
      </Show>
    </div>
  );
}

function modeClass(mode: WordPopCue["mode"]): string {
  if (mode === "cvc") return "modeCvc";
  if (mode === "kannada") return "modeKannada";
  return "modeSight";
}

function slotClass(slot: NonNullable<WordPopCue["slot"]>): string {
  if (slot === "top-left") return "slotLeft";
  if (slot === "top-right") return "slotRight";
  return "slotCenter";
}
