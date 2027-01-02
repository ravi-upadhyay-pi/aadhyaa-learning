import { For, Show, createEffect, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceTile, PictureCard, resolveChoiceState } from "@aadhyaa/ui";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import { SoundGlyph } from "../components/Glyph";
import type { DecodeRound } from "../engine/types";
import { wordPicture } from "../shared/pictures";
import layout from "./BoardLayout.module.css";
import styles from "./DecodeBoard.module.css";
import type { BoardProps, ReadingBoardCallbacks } from "./types";

/** Decode board with tappable phoneme chips, compact print mode at T5, and 2-4 picture choices. */
export function DecodeBoard(props: BoardProps<DecodeRound, ReadingBoardCallbacks>): JSX.Element {
  const assetBase = useCoveAssetBase();
  const [expanded, setExpanded] = createSignal(false);
  createEffect(
    () => `${props.round.word}-${props.round.tier}`,
    () => {
      setExpanded(false);
    },
  );
  const isCompact = (): boolean => props.round.compactPrint && !expanded() && props.misses < 1 && !props.round.solved;
  return (
    <div class={layout.board} data-testid="board-decode">
      <div
        class={styles.phonemeBar}
        data-mode={isCompact() ? "compact" : "expanded"}
        role="group"
        aria-label="Word sounds"
      >
        <Show
          when={isCompact()}
          fallback={
            <For each={props.round.sounds}>
              {(sound, idx) => (
                <button
                  type="button"
                  class={styles.phonemeChip}
                  data-testid={`decode-sound-${idx()}`}
                  aria-label={`Hear sound ${sound}`}
                  onClick={() => props.cb.onSpeakSound(sound)}
                >
                  <span class={styles.glyphWrap}>
                    <SoundGlyph sound={sound} />
                  </span>
                  <span class={styles.soundDot} aria-hidden="true" />
                </button>
              )}
            </For>
          }
        >
          <button
            type="button"
            class={styles.compactChip}
            data-testid="decode-compact-word"
            aria-label="Break word into sounds"
            onClick={() => setExpanded(true)}
          >
            {props.round.word}
          </button>
        </Show>
      </div>
      <div class={styles.choiceGrid} data-count={props.round.choices.length} role="group" aria-label="Picture choices">
        <For each={props.round.choices}>
          {(word) => (
            <ChoiceTile
              variant="card"
              class={styles.picChoice}
              state={resolveChoiceState({
                isTarget: word === props.round.word,
                isWrong: props.round.wrongPicked.includes(word),
                solved: props.round.solved,
                misses: props.misses,
              })}
              correct={word === props.round.word}
              disabled={props.round.solved}
              testId={`decode-choice-${word}`}
              aria-label={`Picture of ${word}`}
              onSelect={() => props.cb.onAnswer(word)}
            >
              <PictureCard src={wordPicture(word, assetBase)} alt="" fit="contain" />
            </ChoiceTile>
          )}
        </For>
      </div>
    </div>
  );
}
