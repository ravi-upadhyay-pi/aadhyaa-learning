import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceTile, PictureCard, resolveChoiceState } from "@aadhyaa/ui";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import { SoundGlyph } from "../components/Glyph";
import type { SpellRound } from "../engine/types";
import { wordPicture } from "../shared/pictures";
import layout from "./BoardLayout.module.css";
import type { BoardProps, ReadingBoardCallbacks } from "./types";

/** Word-building train board where untapped letter tiles never disappear on wrong taps. */
export function SpellBoard(props: BoardProps<SpellRound, ReadingBoardCallbacks>): JSX.Element {
  const assetBase = useCoveAssetBase();
  const expectedSound = () => props.round.sounds[props.round.filledCount];
  return (
    <div class={layout.board} data-testid="board-spell">
      <div class={layout.wordStage}>
        <PictureCard
          src={wordPicture(props.round.word, assetBase)}
          alt={props.round.word}
          fit="contain"
          aspect="square"
          aria-label={`Hear ${props.round.word}`}
          testId="spell-clue-picture"
          class={layout.clueCard}
          onClick={() => props.cb.onSpeakWord(props.round.word)}
        />
        <div class={layout.trainSlots} role="group" aria-label="Word slots">
          <For each={props.round.sounds}>
            {(sound, idx) => {
              const filled = () => idx() < props.round.filledCount;
              const isCurrent = () => !props.round.solved && idx() === props.round.filledCount;
              const slotState = () => (
                props.round.solved
                  ? "solved"
                  : filled()
                    ? "filled"
                    : isCurrent()
                      ? "current"
                      : "empty"
              );
              return (
                <button
                  type="button"
                  class={layout.letterSlot}
                  data-slot-state={slotState()}
                  data-testid={`spell-slot-${idx()}`}
                  aria-label={filled() ? `Slot ${idx() + 1}: ${sound}` : isCurrent() ? `Hear next sound for slot ${idx() + 1}` : `Empty slot ${idx() + 1}`}
                  onClick={() => {
                    if (filled() || isCurrent()) props.cb.onSpeakSound(sound);
                  }}
                >
                  <Show when={filled()} fallback={<span class={layout.slotDot} aria-hidden="true" />}>
                    <SoundGlyph sound={sound} />
                  </Show>
                </button>
              );
            }}
          </For>
        </div>
      </div>
      <div class={layout.tileTray} role="group" aria-label="Letter tiles">
        <For each={props.round.tiles}>
          {(tile) => {
            const isPlaced = () => tile.id in props.round.placedSlots;
            const isTarget = () => !isPlaced() && tile.sound === expectedSound();
            return (
              <ChoiceTile
                variant="wood"
                state={resolveChoiceState({
                  isTarget: isTarget(),
                  solved: props.round.solved,
                  misses: props.misses,
                  placed: isPlaced(),
                })}
                correct={isTarget()}
                disabled={props.round.solved || isPlaced()}
                testId={`spell-tile-${tile.id}`}
                aria-label={`Letter ${tile.sound}`}
                onSelect={() => props.cb.onAnswer(tile.id)}
              >
                <SoundGlyph sound={tile.sound} />
              </ChoiceTile>
            );
          }}
        </For>
      </div>
    </div>
  );
}
