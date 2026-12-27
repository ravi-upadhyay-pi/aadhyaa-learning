import { For, createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceTile, resolveChoiceState } from "@aadhyaa/ui";
import { NumberGlyph } from "../components/Glyph";
import type { RocketRound } from "../engine/types";
import { blockColor } from "../shared/tiles";
import layout from "./BoardLayout.module.css";
import styles from "./RocketBoard.module.css";
import type { BoardProps, MathBoardCallbacks } from "./types";

/** Number-bond rocket fuel board with Cuisenaire fuel bar and mini-rod ChoiceTiles. */
export function RocketBoard(props: BoardProps<RocketRound, MathBoardCallbacks>): JSX.Element {
  const whole = createMemo(() => props.round.whole);
  const fuelCells = createMemo(() => Array.from({ length: whole() }, (_, idx) => idx));
  const partColor = () => blockColor(props.round.partA);
  const missingColor = () => blockColor(props.round.missingPart);
  return (
    <div class={layout.board} data-testid="board-rocket">
      <div class={styles.rocketPanel}>
        <div class={styles.equationRow} aria-label={`${props.round.partA} plus missing equals ${props.round.whole}`}>
          <span class={styles.eqPill} style={{ "background-color": partColor() }}>{props.round.partA}</span>
          <span class={styles.eqOp}>+</span>
          <span
            class={styles.eqBlank}
            data-slot-state={props.round.solved ? "solved" : "current"}
            style={props.round.solved ? { "background-color": missingColor() } : undefined}
          >
            {props.round.solved ? props.round.missingPart : "?"}
          </span>
          <span class={styles.eqOp}>=</span>
          <span class={styles.eqWhole}>{props.round.whole}</span>
        </div>
        <div class={styles.fuelTrack} data-solved={props.round.solved ? "true" : undefined}>
          <img class={styles.rocketIcon} src="./img/words/rocket.webp" alt="" draggable={false} />
          <div class={styles.fuelBar} role="img" aria-label={`Fuel bar ${props.round.partA} of ${props.round.whole} filled`}>
            <For each={fuelCells()}>
              {(idx) => {
                const isPartA = () => idx < props.round.partA;
                const isFilled = () => isPartA() || props.round.solved;
                const cellBg = () => (isPartA() ? partColor() : props.round.solved ? missingColor() : undefined);
                return (
                  <span
                    class={[styles.fuelUnit, { [styles.fuelEmpty]: !isFilled() }]}
                    style={cellBg() ? { "background-color": cellBg() } : undefined}
                  />
                );
              }}
            </For>
          </div>
        </div>
      </div>
      <div class={layout.tileTray} role="group" aria-label="Number block choices">
        <For each={props.round.choices}>
          {(value) => {
            const dots = Array.from({ length: value }, (_, idx) => idx);
            return (
              <ChoiceTile
                variant="wood"
                class={styles.rodTile}
                state={resolveChoiceState({
                  isTarget: value === props.round.missingPart,
                  isWrong: props.round.wrongPicked.includes(value),
                  solved: props.round.solved,
                  misses: props.misses,
                })}
                correct={value === props.round.missingPart}
                disabled={props.round.solved}
                testId={`rocket-choice-${value}`}
                aria-label={`Block ${value}`}
                onSelect={() => props.cb.onAnswer(value)}
              >
                <div class={styles.rodContent}>
                  <NumberGlyph value={value} class={styles.rodNum} />
                  <div class={styles.miniRod} aria-hidden="true">
                    <For each={dots}>
                      {() => <span class={styles.rodDot} style={{ "background-color": blockColor(value) }} />}
                    </For>
                  </div>
                </div>
              </ChoiceTile>
            );
          }}
        </For>
      </div>
    </div>
  );
}
