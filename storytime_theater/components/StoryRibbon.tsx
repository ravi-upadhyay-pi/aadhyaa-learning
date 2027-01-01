import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { StoryScene, WordLang, WordSparkle } from "../model/types";
import styles from "./StoryRibbon.module.css";

export interface StoryRibbonProps {
  scene: StoryScene;
  activePhraseIdx: number;
  wordLang: WordLang;
  onTapWordSparkle: (sparkle: WordSparkle) => void;
}

function sparkleLabel(sparkle: WordSparkle, lang: WordLang): string {
  if (lang === "kn") return sparkle.kn;
  if (lang === "both") return `${sparkle.en} · ${sparkle.kn}`;
  return sparkle.en;
}

function showSpeakerChip(speaker: string, isRefrain?: boolean): boolean {
  return !isRefrain && speaker !== "Narrator" && speaker !== "Refrain";
}

/** Bottom frosted story ribbon displaying synchronized karaoke phrases and optional bilingual sparkle. */
export function StoryRibbon(props: StoryRibbonProps): JSX.Element {
  return (
    <section
      class={styles.ribbon}
      data-testid="story-ribbon"
      aria-label="Story narration"
    >
      <div class={styles.headerRow}>
        <span class={styles.sceneTitle}>{props.scene.title}</span>
        <Show when={props.scene.word_sparkle}>
          {(sparkle) => (
            <button
              type="button"
              class={styles.wordChip}
              data-testid="word-sparkle"
              aria-label={`Hear word ${sparkle().en}`}
              onClick={() => props.onTapWordSparkle(sparkle())}
            >
              ✦ {sparkleLabel(sparkle(), props.wordLang)}
            </button>
          )}
        </Show>
      </div>
      <div class={styles.phrases}>
        <For each={props.scene.phrases}>
          {(phrase, idx) => {
            const isActive = (): boolean => idx() === props.activePhraseIdx;
            return (
              <span
                class={[
                  styles.phrase,
                  {
                    [styles.active]: isActive(),
                    [styles.refrain]: Boolean(phrase.isRefrain),
                  },
                ]}
                data-testid={`phrase-${phrase.id}`}
                data-active={isActive() ? "true" : "false"}
              >
                <Show when={showSpeakerChip(phrase.speaker, phrase.isRefrain)}>
                  <span class={styles.speaker}>{phrase.speaker}</span>
                </Show>
                <Show when={phrase.isRefrain}>
                  <span class={styles.note} aria-hidden="true">♪ </span>
                </Show>
                {showSpeakerChip(phrase.speaker, phrase.isRefrain) ? `“${phrase.text}”` : phrase.text}{" "}
              </span>
            );
          }}
        </For>
      </div>
    </section>
  );
}
