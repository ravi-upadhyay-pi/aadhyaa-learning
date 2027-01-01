import { For, Repeat, Show, createEffect, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceTile, resolveChoiceState } from "@aadhyaa/ui";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import { NumberGlyph } from "../components/Glyph";
import type { RocketRound } from "../engine/types";
import { coveAsset } from "../shared/assets";
import { blockColor } from "../shared/tiles";
import layout from "./BoardLayout.module.css";
import styles from "./RocketBoard.module.css";
import type { BoardProps, MathBoardCallbacks } from "./types";

/** Number-bond rocket fuel board supporting 1-bar bonds, two 10-slot bars, tappable empty slots, and faded dots. */
export function RocketBoard(props: BoardProps<RocketRound, MathBoardCallbacks>): JSX.Element {
  const assetBase = useCoveAssetBase();
  const [tappedEmpty, setTappedEmpty] = createSignal<number[]>([]);
  createEffect(
    () => `${props.round.whole}-${props.round.partA}`,
    () => {
      setTappedEmpty([]);
    },
  );
  const partColor = () => blockColor(props.round.partA);
  const missingColor = () => blockColor(props.round.missingPart);
  const showDots = () => !props.round.fadeDots || props.misses >= 1 || props.round.solved;
  const barRows = (): number[][] => {
    const all = Array.from({ length: props.round.whole }, (_, idx) => idx);
    if (props.round.whole <= 10) return [all];
    return [all.slice(0, 10), all.slice(10)];
  };
  const handleTapEmpty = (slotIndex: number): void => {
    if (props.round.solved) return;
    const prev = tappedEmpty();
    const next = prev.includes(slotIndex) ? prev : [...prev, slotIndex];
    setTappedEmpty(next);
    props.cb.onSpeakNumber?.(next.indexOf(slotIndex) + 1);
  };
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
          <img class={styles.rocketIcon} src={coveAsset("img/words/rocket.webp", assetBase)} alt="" draggable={false} />
          <div class={styles.fuelBars} role="group" aria-label={`Fuel bar ${props.round.partA} of ${props.round.whole} filled`}>
            <For each={barRows()}>
              {(indices) => (
                <div class={styles.fuelBar}>
                  <For each={indices}>
                    {(idx) => {
                      const isPartA = () => idx < props.round.partA;
                      const isFilled = () => isPartA() || props.round.solved;
                      const cellBg = () => (isPartA() ? partColor() : props.round.solved ? missingColor() : undefined);
                      const tapCount = () => tappedEmpty().indexOf(idx) + 1;
                      return (
                        <Show
                          when={!isFilled()}
                          fallback={
                            <span
                              class={styles.fuelUnit}
                              style={cellBg() ? { "background-color": cellBg() } : undefined}
                            />
                          }
                        >
                          <button
                            type="button"
                            class={[styles.fuelUnit, styles.fuelEmpty, { [styles.fuelCounted]: tapCount() > 0 }]}
                            data-testid={`rocket-empty-${idx}`}
                            aria-label={`Empty fuel slot ${idx + 1}`}
                            onClick={() => handleTapEmpty(idx)}
                          >
                            <Show when={tapCount() > 0}>
                              <span class={styles.fuelTapNum}>{tapCount()}</span>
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
        </div>
      </div>
      <div
        class={layout.tileTray}
        data-dots-visible={showDots() ? "true" : "false"}
        role="group"
        aria-label="Number block choices"
      >
        <For each={props.round.choices}>
          {(value) => (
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
                <NumberGlyph value={value} class={showDots() ? styles.rodNum : styles.rodNumFull} />
                <Show when={showDots()}>
                  <div class={styles.miniRod} aria-hidden="true">
                    <Repeat count={value}>
                      {() => <span class={styles.rodDot} style={{ "background-color": blockColor(value) }} />}
                    </Repeat>
                  </div>
                </Show>
              </div>
            </ChoiceTile>
          )}
        </For>
      </div>
    </div>
  );
}
