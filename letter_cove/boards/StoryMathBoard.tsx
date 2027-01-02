import { createSignal, For, Repeat, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import { NumberChoiceRow } from "../components/NumberChoiceRow";
import type { StoryMathRound } from "../engine/types";
import { wordPicture } from "../shared/pictures";
import layout from "./BoardLayout.module.css";
import styles from "./StoryMathBoard.module.css";
import type { BoardProps, MathBoardCallbacks } from "./types";
import { prefersReducedMotion, staggerStepMs, useStagePhases } from "./useStagePhases";
import { useTapCounter } from "./useTapCounter";

type StoryPhase = "first" | "action" | "merged";

const FIRST_BEAT_MS = 1700;
const MERGE_HOLD_ADD_MS = 1200;
const MERGE_HOLD_SUB_MS = 900;

/** Animated story-math board: actors arrive or leave separately with motion, then settle into one big group with a compact split strip above. */
export function StoryMathBoard(props: BoardProps<StoryMathRound, MathBoardCallbacks>): JSX.Element {
  const assetBase = useCoveAssetBase();
  const [replayTick, setReplayTick] = createSignal(0);
  const roundId = () => `${props.round.problemIndex}-${props.round.a}-${props.round.b}-${props.round.isSub}-${props.round.missingAddend}`;
  const primaryCounter = useTapCounter(roundId, () => props.round.solved);
  const animalSrc = () => wordPicture(props.round.noun, assetBase);
  const staggerMs = () => staggerStepMs(props.round.b, 900, 120, 280);
  const stayCount = () => (props.round.isSub ? Math.max(0, props.round.a - props.round.b) : props.round.a);
  const phase = useStagePhases<StoryPhase>(
    () => `${roundId()}-${replayTick()}`,
    "first",
    () => [
      { delayMs: FIRST_BEAT_MS, phase: "action" },
      {
        delayMs:
          FIRST_BEAT_MS +
          Math.max(0, props.round.b - 1) * staggerMs() +
          (props.round.isSub ? MERGE_HOLD_SUB_MS : MERGE_HOLD_ADD_MS),
        phase: "merged",
      },
    ],
    () => prefersReducedMotion() || props.round.solved || props.round.missingAddend || props.round.b === 0,
  );
  const isCompact = () => {
    const shown = props.round.missingAddend || props.round.isSub ? props.round.a : props.round.a + props.round.b;
    return shown > 10;
  };
  const equationText = (): string => {
    const solvedVal = props.round.solved ? String(props.round.answer) : "?";
    if (props.round.missingAddend) return `${props.round.a} + ${solvedVal} = ${props.round.b}`;
    return `${props.round.a} ${props.round.isSub ? "−" : "+"} ${props.round.b} = ${solvedVal}`;
  };
  const nounOf = (n: number): string => (n === 1 ? props.round.noun : props.round.nounPlural);
  const replay = (): void => {
    setReplayTick((n) => n + 1);
    props.cb.onReplay();
  };
  const renderAnimal = (opts: {
    testId: string;
    label: () => string;
    group: "a" | "b";
    stepIdx?: number;
    entering?: () => boolean;
    tapNum: () => number;
    onTap: () => void;
  }): JSX.Element => (
    <button
      type="button"
      class={[styles.animalBtn, opts.group === "a" ? styles.groupAItem : styles.groupBItem, { [styles.hopIn]: Boolean(opts.entering?.()) }]}
      style={opts.stepIdx !== undefined ? { "--step-delay": `${opts.stepIdx * staggerMs()}ms` } : undefined}
      data-tapped={opts.tapNum() > 0 ? "true" : undefined}
      data-testid={opts.testId}
      aria-label={opts.label()}
      onClick={opts.onTap}
    >
      <img class={styles.animalImg} src={animalSrc()} alt="" draggable={false} />
      <span class={styles.groupDot} aria-hidden="true" />
      <Show when={opts.tapNum() > 0}>
        <span class={styles.tapBadge}>{opts.tapNum()}</span>
      </Show>
    </button>
  );
  return (
    <div class={layout.board} data-testid="board-story-math" data-phase={phase()}>
      <section
        class={styles.storyCard}
        data-compact={isCompact() ? "true" : undefined}
        data-phase={phase()}
        data-testid="story-math-card"
        aria-label="Story math problem"
      >
        <div class={styles.headerRow}>
          <Show when={props.round.showEquation}>
            <div class={styles.eqBadge} data-testid="story-math-equation">{equationText()}</div>
          </Show>
          <Show when={!props.round.missingAddend && props.round.b > 0}>
            <div
              class={styles.miniStrip}
              data-visible={phase() === "merged" ? "true" : undefined}
              data-testid="story-math-mini"
              aria-hidden="true"
            >
              <Show
                when={props.round.isSub}
                fallback={
                  <>
                    <span class={[styles.miniChip, styles.miniChipA]}>
                      <Repeat count={props.round.a}>
                        {() => <img class={styles.miniImg} src={animalSrc()} alt="" draggable={false} />}
                      </Repeat>
                      <span class={styles.miniCount}>{props.round.a}</span>
                    </span>
                    <span class={styles.miniOp}>+</span>
                    <span class={[styles.miniChip, styles.miniChipB]}>
                      <Repeat count={props.round.b}>
                        {() => <img class={styles.miniImg} src={animalSrc()} alt="" draggable={false} />}
                      </Repeat>
                      <span class={styles.miniCount}>{props.round.b}</span>
                    </span>
                  </>
                }
              >
                <span class={[styles.miniChip, styles.miniChipA]}>
                  <Repeat count={stayCount()}>
                    {() => <img class={styles.miniImg} src={animalSrc()} alt="" draggable={false} />}
                  </Repeat>
                  <Repeat count={props.round.b}>
                    {() => <img class={[styles.miniImg, styles.miniGone]} src={animalSrc()} alt="" draggable={false} />}
                  </Repeat>
                  <span class={styles.miniCount}>{props.round.a}</span>
                </span>
                <span class={[styles.miniOp, styles.miniOpSub]}>− {props.round.b}</span>
              </Show>
            </div>
          </Show>
        </div>
        <Show
          when={!props.round.missingAddend}
          fallback={
            <div class={styles.visualRow}>
              <div class={styles.animalGroup} role="group" aria-label={`First ${props.round.a} ${nounOf(props.round.a)}`}>
                <Repeat count={props.round.a}>
                  {(idx) =>
                    renderAnimal({
                      testId: `story-math-a-${idx}`,
                      label: () => `${props.round.noun} ${idx + 1}`,
                      group: "a",
                      tapNum: () => primaryCounter.orderOf(idx),
                      onTap: () => primaryCounter.tap(idx, (count) => props.cb.onSpeakNumber?.(count)),
                    })
                  }
                </Repeat>
              </div>
              <span class={styles.opBadge} data-op="add" aria-label="plus">+</span>
              <span class={styles.mysteryBox} data-testid="story-math-missing">
                {props.round.solved ? props.round.answer : "?"}
              </span>
              <span class={styles.eqSign}>=</span>
              <span class={styles.totalPill}>{props.round.b}</span>
            </div>
          }
        >
          <Show
            when={props.round.isSub}
            fallback={
              <div class={[styles.visualRow, styles.meadowStage]} data-mode="add" data-merged={phase() === "merged" ? "true" : undefined}>
                <div
                  class={[styles.animalGroup, styles.groupABox]}
                  role="group"
                  aria-label={`First ${props.round.a} ${nounOf(props.round.a)}`}
                >
                  <Show when={phase() !== "merged"}>
                    <span class={[styles.partPill, styles.partPillA]} aria-hidden="true">{props.round.a}</span>
                  </Show>
                  <Repeat count={props.round.a}>
                    {(idx) =>
                      renderAnimal({
                        testId: `story-math-a-${idx}`,
                        label: () => `${props.round.noun} ${idx + 1}`,
                        group: "a",
                        tapNum: () => primaryCounter.orderOf(idx),
                        onTap: () => primaryCounter.tap(idx, (count) => props.cb.onSpeakNumber?.(count)),
                      })
                    }
                  </Repeat>
                </div>
                <span
                  class={[styles.opBadge, styles.stageOp]}
                  data-op="add"
                  data-phase={phase()}
                  aria-label="plus"
                >
                  +
                </span>
                <div
                  class={[styles.animalGroup, styles.groupBBox]}
                  data-phase={phase()}
                  role="group"
                  aria-label={`Joining ${props.round.b} ${nounOf(props.round.b)}`}
                >
                  <Show when={phase() === "action"}>
                    <span class={[styles.partPill, styles.partPillB]} aria-hidden="true">{props.round.b}</span>
                  </Show>
                  <Repeat count={props.round.b}>
                    {(idx) =>
                      renderAnimal({
                        testId: `story-math-b-${idx}`,
                        label: () => `${props.round.noun} ${props.round.a + idx + 1}`,
                        group: "b",
                        stepIdx: idx,
                        entering: () => phase() === "action",
                        tapNum: () => primaryCounter.orderOf(props.round.a + idx),
                        onTap: () => primaryCounter.tap(props.round.a + idx, (count) => props.cb.onSpeakNumber?.(count)),
                      })
                    }
                  </Repeat>
                </div>
              </div>
            }
          >
            <div class={[styles.visualRow, styles.meadowStage]} data-mode="sub" data-merged="true">
              <div
                class={styles.animalGroup}
                role="group"
                aria-label={
                  phase() === "merged"
                    ? `${stayCount()} ${nounOf(stayCount())} left`
                    : `${props.round.a} ${nounOf(props.round.a)} to start`
                }
              >
                <Show
                  when={stayCount() > 0 || phase() !== "merged"}
                  fallback={<span class={styles.emptyBadge} data-testid="story-math-empty">All gone!</span>}
                >
                  <Repeat count={stayCount()}>
                    {(idx) =>
                      renderAnimal({
                        testId: `story-math-a-${idx}`,
                        label: () => `${props.round.noun} ${idx + 1}`,
                        group: "a",
                        tapNum: () => primaryCounter.orderOf(idx),
                        onTap: () => primaryCounter.tap(idx, (count) => props.cb.onSpeakNumber?.(count)),
                      })
                    }
                  </Repeat>
                  <Show when={phase() !== "merged"}>
                    <Repeat count={props.round.b}>
                      {(idx) => (
                        <span
                          class={[styles.leavingActor, { [styles.hopOut]: phase() === "action" }]}
                          style={{ "--step-delay": `${idx * staggerMs()}ms` }}
                          data-testid={`story-math-leaving-${idx}`}
                          aria-hidden="true"
                        >
                          <img class={styles.animalImg} src={animalSrc()} alt="" draggable={false} />
                        </span>
                      )}
                    </Repeat>
                  </Show>
                </Show>
              </div>
            </div>
          </Show>
        </Show>
        <button
          type="button"
          class={styles.textBlock}
          data-testid="story-math-replay"
          aria-label="Hear and watch story math problem again"
          onClick={replay}
        >
          <For each={props.round.lines}>
            {(line) => <p class={styles.storyLine}>{line.join(" ")}</p>}
          </For>
          <p class={styles.questionLine}>
            <span>{props.round.question}</span>
            <span class={styles.replayGlyph} aria-hidden="true">↻</span>
          </p>
        </button>
      </section>
      <div class={styles.choiceWrap} data-ready={phase() === "merged" ? "true" : undefined}>
        <NumberChoiceRow
          choices={props.round.choices}
          target={props.round.answer}
          wrongPicked={props.round.wrongPicked}
          solved={props.round.solved}
          misses={props.misses}
          onSelect={(value) => props.cb.onAnswer(value)}
        />
      </div>
    </div>
  );
}
