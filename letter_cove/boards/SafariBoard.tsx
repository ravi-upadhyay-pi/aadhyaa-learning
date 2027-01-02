import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceTile, PictureCard, resolveChoiceState } from "@aadhyaa/ui";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import { SoundGlyph } from "../components/Glyph";
import type { SafariRound } from "../engine/types";
import { wordPicture } from "../shared/pictures";
import layout from "./BoardLayout.module.css";
import styles from "./SafariBoard.module.css";
import type { BoardProps, ReadingBoardCallbacks } from "./types";

/** Floating bubble phoneme safari supporting 2-6 bubbles in a responsive grid. */
export function SafariBoard(props: BoardProps<SafariRound, ReadingBoardCallbacks>): JSX.Element {
  const assetBase = useCoveAssetBase();
  return (
    <div class={layout.board} data-testid="board-safari">
      <Show when={props.round.solved && wordPicture(props.round.anchorWord, assetBase)}>
        {(picture) => (
          <div class={styles.rewardWrap} data-testid="safari-anchor-reward">
            <PictureCard
              src={picture()}
              alt={props.round.anchorWord}
              fit="contain"
              aspect="square"
              caption={props.round.anchorWord}
              class={styles.rewardCard}
            />
          </div>
        )}
      </Show>
      <div class={styles.bubbleField} data-count={props.round.choices.length} role="group" aria-label="Letter bubbles">
        <For each={props.round.choices}>
          {(letter, idx) => (
            <ChoiceTile
              variant="bubble"
              class={styles.bubble}
              state={resolveChoiceState({
                isTarget: letter === props.round.targetChoice,
                isWrong: props.round.wrongPicked.includes(letter),
                solved: props.round.solved,
                misses: props.misses,
              })}
              correct={letter === props.round.targetChoice}
              disabled={props.round.solved}
              style={{ "animation-delay": `${idx() * 0.25}s` }}
              testId={`safari-bubble-${letter}`}
              aria-label={`Letter ${letter}`}
              onSelect={() => props.cb.onAnswer(letter)}
            >
              <SoundGlyph sound={letter} />
            </ChoiceTile>
          )}
        </For>
      </div>
    </div>
  );
}
