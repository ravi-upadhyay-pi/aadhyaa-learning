import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceTile, HeartIcon, resolveChoiceState } from "@aadhyaa/ui";
import type { HeartRound } from "../engine/types";
import layout from "./BoardLayout.module.css";
import styles from "./HeartBoard.module.css";
import type { BoardProps, ReadingBoardCallbacks } from "./types";

/** Heart-word board highlighting tricky sight-word parts above a big word-choice row. */
export function HeartBoard(props: BoardProps<HeartRound, ReadingBoardCallbacks>): JSX.Element {
  return (
    <div class={layout.board} data-testid="board-heart">
      <button
        type="button"
        class={styles.banner}
        data-testid="heart-banner"
        aria-label={`Hear heart word ${props.round.word}`}
        onClick={() => props.cb.onSpeakText(props.round.word)}
      >
        <div class={styles.partsRow}>
          <For each={props.round.sounds}>
            {(sound, idx) => {
              // Bit `idx` marks irregular letter groups decoded "by heart" rather than phonetically.
              const isTricky = () => (props.round.heartMask & (1 << idx())) !== 0;
              return (
                <span class={[styles.part, { [styles.tricky]: isTricky() }]}>
                  <span class={styles.heartSlot} aria-hidden="true">
                    <Show when={isTricky()}>
                      <HeartIcon class={styles.heartIcon} />
                    </Show>
                  </span>
                  <span class={styles.letters}>{sound}</span>
                </span>
              );
            }}
          </For>
        </div>
      </button>
      <div class={layout.tileTray} role="group" aria-label="Sight word choices">
        <For each={props.round.choices}>
          {(word) => (
            <ChoiceTile
              variant="word"
              state={resolveChoiceState({
                isTarget: word === props.round.word,
                isWrong: props.round.wrongPicked.includes(word),
                solved: props.round.solved,
                misses: props.misses,
              })}
              correct={word === props.round.word}
              disabled={props.round.solved}
              testId={`heart-choice-${word}`}
              aria-label={`Word ${word}`}
              onSelect={() => props.cb.onAnswer(word)}
            >
              <span class={styles.choiceWord}>{word}</span>
            </ChoiceTile>
          )}
        </For>
      </div>
    </div>
  );
}
