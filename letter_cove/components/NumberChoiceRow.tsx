import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceTile, resolveChoiceState } from "@aadhyaa/ui";
import layout from "../boards/BoardLayout.module.css";
import { NumberGlyph } from "./Glyph";

export interface NumberChoiceRowProps {
  choices: readonly number[];
  target: number;
  wrongPicked: readonly number[];
  solved: boolean;
  misses: number;
  onSelect: (value: number) => void;
}

/** Shared tactile number-tile row reused across Counting, Subtraction, and Story Math. */
export function NumberChoiceRow(props: NumberChoiceRowProps): JSX.Element {
  return (
    <div class={layout.tileTray} role="group" aria-label="Number choices">
      <For each={props.choices}>
        {(value) => (
          <ChoiceTile
            variant="wood"
            state={resolveChoiceState({
              isTarget: value === props.target,
              isWrong: props.wrongPicked.includes(value),
              solved: props.solved,
              misses: props.misses,
            })}
            correct={value === props.target}
            disabled={props.solved}
            testId={`num-choice-${value}`}
            aria-label={`Number ${value}`}
            onSelect={() => props.onSelect(value)}
          >
            <NumberGlyph value={value} />
          </ChoiceTile>
        )}
      </For>
    </div>
  );
}
