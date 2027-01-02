import { Repeat, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { StarIcon } from "@aadhyaa/ui";
import { NumberChoiceRow } from "../components/NumberChoiceRow";
import type { CountingRound } from "../engine/types";
import layout from "./BoardLayout.module.css";
import styles from "./CountingBoard.module.css";
import type { BoardProps, MathBoardCallbacks } from "./types";

/** Cosmic 5/10/20-frame star counting board with tappable count-aloud stars. */
export function CountingBoard(props: BoardProps<CountingRound, MathBoardCallbacks>): JSX.Element {
  const rowCount = () => (props.round.frameSize === 20 ? 2 : 1);
  const cellsPerRow = () => (props.round.frameSize === 20 ? 10 : props.round.frameSize);
  const tapOrder = (cellIndex: number): number => props.round.tappedStars.indexOf(cellIndex) + 1;
  const starOrdinal = (cellIndex: number): number => props.round.starPositions.indexOf(cellIndex) + 1;
  return (
    <div class={layout.board} data-testid="board-counting">
      <div class={styles.frameStack} role="group" aria-label="Star counting frame">
        <Repeat count={rowCount()}>
          {(rowIdx) => (
            <div class={styles.frame} data-size={props.round.frameSize}>
              <Repeat count={cellsPerRow()}>
                {(colIdx) => {
                  const cellIndex = rowIdx * 10 + colIdx;
                  const hasStar = () => props.round.starPositions.includes(cellIndex);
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
                        aria-label={`Star ${starOrdinal(cellIndex)}`}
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
              </Repeat>
            </div>
          )}
        </Repeat>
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
