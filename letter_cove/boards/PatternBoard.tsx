import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceTile, resolveChoiceState } from "@aadhyaa/ui";
import { NumberGlyph, ValleyEmblem } from "../components/Glyph";
import type { PatternItem, PatternRound } from "../engine/types";
import { valleyItem } from "../shared/valley";
import layout from "./BoardLayout.module.css";
import styles from "./PatternBoard.module.css";
import type { BoardProps, MathBoardCallbacks } from "./types";

const CAR_COLORS = ["#f97316", "#0ea5e9", "#22c55e", "#a855f7", "#ec4899"] as const;

/** Linked colorful pattern train with tappable speaking cars and wooden ChoiceTiles. */
export function PatternBoard(props: BoardProps<PatternRound, MathBoardCallbacks>): JSX.Element {
  const isTargetChoice = (choice: PatternItem): boolean =>
    choice.kind === props.round.answer.kind && choice.value === props.round.answer.value;
  const speakCar = (item: PatternItem): void => {
    if (item.kind === "number") props.cb.onSpeakNumber?.(item.value);
    else props.cb.onSpeakText?.(valleyItem(item.theme, item.value).name);
  };
  return (
    <div class={layout.board} data-testid="board-patterns">
      <div class={styles.trainTrack} role="group" aria-label="Pattern train">
        <For each={props.round.sequence}>
          {(item, idx) => (
            <div class={styles.carWrap}>
              <button
                type="button"
                class={styles.trainCar}
                data-testid={`pattern-car-${idx()}`}
                aria-label={item.kind === "number" ? `Car ${item.value}` : `Car ${valleyItem(item.theme, item.value).name}`}
                style={{ "border-bottom-color": CAR_COLORS[idx() % CAR_COLORS.length] }}
                onClick={() => speakCar(item)}
              >
                <PatternItemView item={item} />
              </button>
              <div class={styles.wheels} aria-hidden="true">
                <span class={styles.wheel} />
                <span class={styles.wheel} />
              </div>
              <span class={styles.coupler} aria-hidden="true" />
            </div>
          )}
        </For>
        <div class={styles.carWrap}>
          <div
            class={[styles.trainCar, styles.caboose]}
            data-slot-state={props.round.solved ? "solved" : "current"}
            data-testid="pattern-caboose"
          >
            <Show when={props.round.solved} fallback={<span class={layout.slotQ} aria-hidden="true">?</span>}>
              <PatternItemView item={props.round.answer} />
            </Show>
          </div>
          <div class={styles.wheels} aria-hidden="true">
            <span class={styles.wheel} />
            <span class={styles.wheel} />
          </div>
        </div>
      </div>
      <div class={layout.tileTray} role="group" aria-label="Pattern choices">
        <For each={props.round.choices}>
          {(choice, idx) => (
            <ChoiceTile
              variant="wood"
              state={resolveChoiceState({
                isTarget: isTargetChoice(choice),
                isWrong: props.round.wrongPicked.includes(idx()),
                solved: props.round.solved,
                misses: props.misses,
              })}
              correct={isTargetChoice(choice)}
              disabled={props.round.solved}
              testId={`pattern-choice-${idx()}`}
              aria-label={choice.kind === "number" ? `Number ${choice.value}` : `Pattern option ${idx() + 1}`}
              onSelect={() => props.cb.onAnswer(idx())}
            >
              <PatternItemView item={choice} />
            </ChoiceTile>
          )}
        </For>
      </div>
    </div>
  );
}

function PatternItemView(props: { item: PatternItem }): JSX.Element {
  return (
    <Show
      when={props.item.kind === "valley"}
      fallback={<NumberGlyph value={props.item.value} />}
    >
      <ValleyEmblem theme={props.item.theme} value={props.item.value} />
    </Show>
  );
}
