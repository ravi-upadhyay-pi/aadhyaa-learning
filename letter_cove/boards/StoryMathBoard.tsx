import { For, Repeat } from "solid-js";
import type { JSX } from "@solidjs/web";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import { NumberChoiceRow } from "../components/NumberChoiceRow";
import type { StoryMathRound } from "../engine/types";
import { wordPicture } from "../shared/pictures";
import layout from "./BoardLayout.module.css";
import styles from "./StoryMathBoard.module.css";
import type { BoardProps, MathBoardCallbacks } from "./types";

/** Visual story-math board pairing grouped animal pictures with a concise 2-line prompt. */
export function StoryMathBoard(props: BoardProps<StoryMathRound, MathBoardCallbacks>): JSX.Element {
  const assetBase = useCoveAssetBase();
  const animalSrc = () => wordPicture(props.round.noun, assetBase);
  return (
    <div class={layout.board} data-testid="board-story-math">
      <button
        type="button"
        class={styles.storyCard}
        data-testid="story-math-card"
        aria-label="Hear story math problem again"
        onClick={() => props.cb.onReplay()}
      >
        <div class={styles.visualRow}>
          <div class={styles.animalGroup}>
            <Repeat count={props.round.a}>
              {() => <img class={styles.animalImg} src={animalSrc()} alt="" draggable={false} />}
            </Repeat>
          </div>
          <span
            class={styles.opBadge}
            data-op={props.round.isSub ? "sub" : "add"}
            aria-label={props.round.isSub ? "minus" : "plus"}
          >
            {props.round.isSub ? "−" : "+"}
          </span>
          <div class={[styles.animalGroup, { [styles.leavingGroup]: props.round.isSub }]}>
            <Repeat count={props.round.b}>
              {() => <img class={styles.animalImg} src={animalSrc()} alt="" draggable={false} />}
            </Repeat>
          </div>
        </div>
        <div class={styles.textBlock}>
          <For each={props.round.lines}>
            {(line) => <p class={styles.storyLine}>{line.join(" ")}</p>}
          </For>
          <p class={styles.questionLine}>{props.round.question}</p>
        </div>
      </button>
      <NumberChoiceRow
        choices={props.round.choices}
        target={props.round.answer}
        wrongPicked={props.round.wrongPicked}
        solved={props.round.solved}
        misses={props.misses}
        onSelect={(value) => props.cb.onAnswer(value)}
      />
    </div>
  );
}
