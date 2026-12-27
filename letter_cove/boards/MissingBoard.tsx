import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceTile, PictureCard, resolveChoiceState } from "@aadhyaa/ui";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import { SoundGlyph } from "../components/Glyph";
import type { MissingRound } from "../engine/types";
import { wordPicture } from "../shared/pictures";
import layout from "./BoardLayout.module.css";
import type { BoardProps, ReadingBoardCallbacks } from "./types";

/** Missing-letter board reusing shared BoardLayout train slots and wood ChoiceTiles. */
export function MissingBoard(props: BoardProps<MissingRound, ReadingBoardCallbacks>): JSX.Element {
  const assetBase = useCoveAssetBase();
  return (
    <div class={layout.board} data-testid="board-missing">
      <div class={layout.wordStage}>
        <PictureCard
          src={wordPicture(props.round.word, assetBase)}
          alt={props.round.word}
          fit="contain"
          aspect="square"
          aria-label={`Hear ${props.round.word}`}
          testId="missing-clue-picture"
          class={layout.clueCard}
          onClick={() => props.cb.onSpeakWord(props.round.word)}
        />
        <div class={layout.trainSlots} role="group" aria-label="Word slots">
          <For each={props.round.sounds}>
            {(sound, idx) => {
              const isBlank = () => idx() === props.round.blankSlot;
              const showGlyph = () => !isBlank() || props.round.solved;
              const slotState = () => (props.round.solved ? "solved" : isBlank() ? "current" : "filled");
              return (
                <button
                  type="button"
                  class={layout.letterSlot}
                  data-slot-state={slotState()}
                  data-testid={`missing-slot-${idx()}`}
                  aria-label={showGlyph() ? `Sound ${sound}` : "Missing letter"}
                  onClick={() => {
                    if (showGlyph()) props.cb.onSpeakSound(sound);
                  }}
                >
                  <Show when={showGlyph()} fallback={<span class={layout.slotQ} aria-hidden="true">?</span>}>
                    <SoundGlyph sound={sound} />
                  </Show>
                </button>
              );
            }}
          </For>
        </div>
      </div>
      <div class={layout.tileTray} role="group" aria-label="Missing sound choices">
        <For each={props.round.choices}>
          {(choice) => (
            <ChoiceTile
              variant="wood"
              state={resolveChoiceState({
                isTarget: choice === props.round.targetSound,
                isWrong: props.round.wrongPicked.includes(choice),
                solved: props.round.solved,
                misses: props.misses,
              })}
              correct={choice === props.round.targetSound}
              disabled={props.round.solved}
              testId={`missing-choice-${choice}`}
              aria-label={`Sound ${choice}`}
              onSelect={() => props.cb.onAnswer(choice)}
            >
              <SoundGlyph sound={choice} />
            </ChoiceTile>
          )}
        </For>
      </div>
    </div>
  );
}
