import { For, Show, createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import { StarIcon } from "@aadhyaa/ui";
import { NumberChoiceRow } from "../components/NumberChoiceRow";
import type { CountingRound } from "../engine/types";
import layout from "./BoardLayout.module.css";
import styles from "./CountingBoard.module.css";
import type { BoardProps, MathBoardCallbacks } from "./types";

/** Cosmic 5/10/20-frame star counting board with tappable count-aloud stars. */
export function CountingBoard(props: BoardProps<CountingRound, MathBoardCallbacks>): JSX.Element {
  const frameSize = createMemo(() => props.round.frameSize);
  const frames = createMemo<number[][]>(() => buildFrameRows(frameSize()));
  const tapOrder = (cellIndex: number): number => props.round.tappedStars.indexOf(cellIndex) + 1;
  return (
    <div class={layout.board} data-testid="board-counting">
      <div class={styles.frameStack} role="group" aria-label="Star counting frame">
        <For each={frames()}>
          {(cells) => (
            <div class={styles.frame} data-size={props.round.frameSize}>
              <For each={cells}>
                {(cellIndex) => {
                  const hasStar = () => cellIndex < props.round.targetCount;
                  const countBadge = () => tapOrder(cellIndex);
                  return (
                    <Show
                      when={hasStar()}
                      fallback={
                        <div class={styles.emptyCell} aria-hidden="true">
                          <StarIcon filled={false} class={styles.emptyStar} />
                        </div>
                      }
                    >
                      <button
                        type="button"
                        class={styles.starCell}
                        data-tapped={countBadge() > 0 ? "true" : undefined}
                        data-testid={`count-star-${cellIndex}`}
                        aria-label={`Star ${cellIndex + 1}`}
                        onClick={() => props.cb.onTapStar(cellIndex)}
                      >
                        <StarIcon filled class={styles.starSvg} />
                        <Show when={countBadge() > 0}>
                          <span class={styles.tapNum}>{countBadge()}</span>
                        </Show>
                      </button>
                    </Show>
                  );
                }}
              </For>
            </div>
          )}
        </For>
      </div>
      <NumberChoiceRow
        choices={props.round.choices}
        target={props.round.targetCount}
        wrongPicked={props.round.wrongPicked}
        solved={props.round.solved}
        misses={props.misses}
        onSelect={(value) => props.cb.onAnswer(value)}
      />
    </div>
  );
}

function buildFrameRows(frameSize: 5 | 10 | 20): number[][] {
  if (frameSize === 20) {
    return [
      Array.from({ length: 10 }, (_, idx) => idx),
      Array.from({ length: 10 }, (_, idx) => idx + 10),
    ];
  }
  return [Array.from({ length: frameSize }, (_, idx) => idx)];
}
