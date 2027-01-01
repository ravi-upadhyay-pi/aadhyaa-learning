import { For, Show, createEffect, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceTile, HeartIcon, resolveChoiceState } from "@aadhyaa/ui";
import type { HeartRound } from "../engine/types";
import layout from "./BoardLayout.module.css";
import styles from "./HeartBoard.module.css";
import type { BoardProps, ReadingBoardCallbacks } from "./types";

const PEEK_MS = 2200;

/** Heart-word board supporting full display, timed peek-and-hide, and cloze sentence modes. */
export function HeartBoard(props: BoardProps<HeartRound, ReadingBoardCallbacks>): JSX.Element {
  const [peekHidden, setPeekHidden] = createSignal(false);
  const [revealed, setRevealed] = createSignal(false);
  createEffect(
    () => `${props.round.word}|${props.round.bannerMode}|${props.round.sentence}`,
    () => {
      setPeekHidden(false);
      setRevealed(false);
      if (props.round.bannerMode !== "peek") return;
      const timer = window.setTimeout(() => setPeekHidden(true), PEEK_MS);
      return () => window.clearTimeout(timer);
    },
  );
  const bannerState = (): "show" | "hidden" | "cloze" | "revealed" => {
    if (props.round.solved || props.misses >= 1 || revealed()) return "revealed";
    if (props.round.bannerMode === "cloze") return "cloze";
    if (props.round.bannerMode === "peek" && peekHidden()) return "hidden";
    return "show";
  };
  const clozeSegments = (): string[] => splitClozeSentence(props.round.sentence, props.round.word);
  const handleBannerTap = (): void => {
    if (bannerState() === "hidden" || bannerState() === "cloze") setRevealed(true);
    props.cb.onSpeakText(props.round.word);
  };
  return (
    <div class={layout.board} data-testid="board-heart">
      <button
        type="button"
        class={styles.banner}
        data-banner-mode={bannerState()}
        data-testid="heart-banner"
        aria-label={`Hear heart word ${props.round.word}`}
        onClick={handleBannerTap}
      >
        <Show
          when={bannerState() !== "cloze"}
          fallback={
            <div class={styles.clozeRow} data-testid="heart-cloze">
              <For each={clozeSegments()}>
                {(segment, idx) => (
                  <>
                    <Show when={idx() > 0}>
                      <span class={styles.clozeBlank} aria-hidden="true">___</span>
                    </Show>
                    <Show when={segment.length > 0}>
                      <span>{segment}</span>
                    </Show>
                  </>
                )}
              </For>
            </div>
          }
        >
          <div class={styles.partsRow}>
            <For each={props.round.sounds}>
              {(sound, idx) => {
                // Bit `idx` marks irregular letter groups decoded "by heart" rather than phonetically.
                const isTricky = () => (props.round.heartMask & (1 << idx())) !== 0;
                const isHidden = () => bannerState() === "hidden";
                return (
                  <span class={[styles.part, { [styles.tricky]: isTricky() }]}>
                    <span class={styles.heartSlot} aria-hidden="true">
                      <Show when={isTricky() || isHidden()}>
                        <HeartIcon class={styles.heartIcon} />
                      </Show>
                    </span>
                    <span class={[styles.letters, { [styles.hiddenBox]: isHidden() }]}>
                      {isHidden() ? "?" : sound}
                    </span>
                  </span>
                );
              }}
            </For>
          </div>
        </Show>
      </button>
      <div class={layout.tileTray} role="group" aria-label="Sight word choices">
        <For each={props.round.choices}>
          {(word) => (
            <ChoiceTile
              variant="word"
              state={resolveChoiceState({
                isTarget: word === props.round.word,
                isWrong: props.round.wrongPicked.includes(word),
                solved: props.round.solved,
                misses: props.misses,
              })}
              correct={word === props.round.word}
              disabled={props.round.solved}
              testId={`heart-choice-${word}`}
              aria-label={`Word ${word}`}
              onSelect={() => props.cb.onAnswer(word)}
            >
              <span class={styles.choiceWord}>{word}</span>
            </ChoiceTile>
          )}
        </For>
      </div>
    </div>
  );
}

function splitClozeSentence(sentence: string, word: string): string[] {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return sentence.split(new RegExp(`\\b${escaped}\\b`, "gi"));
}
