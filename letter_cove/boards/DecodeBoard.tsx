import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceTile, PictureCard, resolveChoiceState } from "@aadhyaa/ui";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import { SoundGlyph } from "../components/Glyph";
import type { DecodeRound } from "../engine/types";
import { wordPicture } from "../shared/pictures";
import layout from "./BoardLayout.module.css";
import styles from "./DecodeBoard.module.css";
import type { BoardProps, ReadingBoardCallbacks } from "./types";

/** Decode board with tappable phoneme chips and three lush PictureCard choices. */
export function DecodeBoard(props: BoardProps<DecodeRound, ReadingBoardCallbacks>): JSX.Element {
  const assetBase = useCoveAssetBase();
  return (
    <div class={layout.board} data-testid="board-decode">
      <div class={styles.phonemeBar} role="group" aria-label="Word sounds">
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
      </div>
      <div class={styles.choiceGrid} role="group" aria-label="Picture choices">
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
