import { For, Repeat, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import { NumberChoiceRow } from "../components/NumberChoiceRow";
import type { StoryMathRound } from "../engine/types";
import { wordPicture } from "../shared/pictures";
import layout from "./BoardLayout.module.css";
import styles from "./StoryMathBoard.module.css";
import type { BoardProps, MathBoardCallbacks } from "./types";
import { useTapCounter } from "./useTapCounter";

/** Visual story-math board supporting tap-to-count animals, add/sub/missing-addend stories, and optional equations. */
export function StoryMathBoard(props: BoardProps<StoryMathRound, MathBoardCallbacks>): JSX.Element {
  const assetBase = useCoveAssetBase();
  const roundId = () => `${props.round.problemIndex}-${props.round.a}-${props.round.b}-${props.round.isSub}-${props.round.missingAddend}`;
  const primaryCounter = useTapCounter(roundId, () => props.round.solved);
  const leavingCounter = useTapCounter(roundId, () => props.round.solved);
  const animalSrc = () => wordPicture(props.round.noun, assetBase);
  const equationText = (): string => {
    const solvedVal = props.round.solved ? String(props.round.answer) : "?";
    if (props.round.missingAddend) return `${props.round.a} + ${solvedVal} = ${props.round.b}`;
    return `${props.round.a} ${props.round.isSub ? "−" : "+"} ${props.round.b} = ${solvedVal}`;
  };
  const secondTapNum = (idx: number): number =>
    props.round.isSub ? leavingCounter.orderOf(idx) : primaryCounter.orderOf(props.round.a + idx);
  const tapSecond = (idx: number): void => {
    if (props.round.isSub) leavingCounter.tap(idx, (count) => props.cb.onSpeakNumber?.(count));
    else primaryCounter.tap(props.round.a + idx, (count) => props.cb.onSpeakNumber?.(count));
  };
  const renderAnimal = (opts: { testId: string; label: string; tapNum: () => number; onTap: () => void }): JSX.Element => (
    <button
      type="button"
      class={styles.animalBtn}
      data-tapped={opts.tapNum() > 0 ? "true" : undefined}
      data-testid={opts.testId}
      aria-label={opts.label}
      onClick={opts.onTap}
    >
      <img class={styles.animalImg} src={animalSrc()} alt="" draggable={false} />
      <Show when={opts.tapNum() > 0}>
        <span class={styles.tapBadge}>{opts.tapNum()}</span>
      </Show>
    </button>
  );
  return (
    <div class={layout.board} data-testid="board-story-math">
      <section
        class={styles.storyCard}
        data-compact={props.round.a + (props.round.missingAddend ? 0 : props.round.b) > 10 ? "true" : undefined}
        data-testid="story-math-card"
        aria-label="Story math problem"
      >
        <Show when={props.round.showEquation}>
          <div class={styles.eqBadge} data-testid="story-math-equation">{equationText()}</div>
        </Show>
        <div class={styles.visualRow}>
          <div class={styles.animalGroup} role="group" aria-label={`First ${props.round.a} ${props.round.a === 1 ? props.round.noun : props.round.nounPlural}`}>
            <Repeat count={props.round.a}>
              {(idx) => renderAnimal({
                testId: `story-math-a-${idx}`,
                label: `${props.round.noun} ${idx + 1}`,
                tapNum: () => primaryCounter.orderOf(idx),
                onTap: () => primaryCounter.tap(idx, (count) => props.cb.onSpeakNumber?.(count)),
              })}
            </Repeat>
          </div>
          <span
            class={styles.opBadge}
            data-op={props.round.isSub ? "sub" : "add"}
            aria-label={props.round.isSub ? "minus" : "plus"}
          >
            {props.round.isSub ? "−" : "+"}
          </span>
          <Show
            when={!props.round.missingAddend}
            fallback={
              <>
                <span class={styles.mysteryBox} data-testid="story-math-missing">
                  {props.round.solved ? props.round.answer : "?"}
                </span>
                <span class={styles.eqSign}>=</span>
                <span class={styles.totalPill}>{props.round.b}</span>
              </>
            }
          >
            <div
              class={[styles.animalGroup, { [styles.leavingGroup]: props.round.isSub }]}
              role="group"
              aria-label={`${props.round.isSub ? "Leaving" : "Joining"} ${props.round.b} ${props.round.b === 1 ? props.round.noun : props.round.nounPlural}`}
            >
              <Repeat count={props.round.b}>
                {(idx) => renderAnimal({
                  testId: `story-math-b-${idx}`,
                  label: `${props.round.noun} ${props.round.isSub ? idx + 1 : props.round.a + idx + 1}`,
                  tapNum: () => secondTapNum(idx),
                  onTap: () => tapSecond(idx),
                })}
              </Repeat>
            </div>
          </Show>
        </div>
        <button
          type="button"
          class={styles.textBlock}
          data-testid="story-math-replay"
          aria-label="Hear story math problem again"
          onClick={() => props.cb.onReplay()}
        >
          <For each={props.round.lines}>
            {(line) => <p class={styles.storyLine}>{line.join(" ")}</p>}
          </For>
          <p class={styles.questionLine}>{props.round.question}</p>
        </button>
      </section>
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
