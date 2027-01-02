import { createSignal, Repeat, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import { NumberChoiceRow } from "../components/NumberChoiceRow";
import type { SubtractionRound } from "../engine/types";
import { coveAsset } from "../shared/assets";
import layout from "./BoardLayout.module.css";
import styles from "./SubtractionBoard.module.css";
import type { BoardProps, MathBoardCallbacks } from "./types";
import { prefersReducedMotion, staggerStepMs, useStagePhases } from "./useStagePhases";
import { useTapCounter } from "./useTapCounter";

type RaftPhase = "gather" | "leave" | "ask";

const GATHER_MS = 1800;
const LEAP_MS = 680;

/** Animated clownfish log-raft subtraction board: all fish gather, leaving fish leap off with splashes, then child counts leftovers. */
export function SubtractionBoard(props: BoardProps<SubtractionRound, MathBoardCallbacks>): JSX.Element {
  const assetBase = useCoveAssetBase();
  const clownfishSrc = coveAsset("img/stage_reef/prop_clownfish.webp", assetBase);
  const [replayTick, setReplayTick] = createSignal(0);
  const roundId = () => `${props.round.startCount}-${props.round.takeAway}`;
  const counter = useTapCounter(roundId, () => props.round.solved);
  const staggerMs = () => staggerStepMs(props.round.takeAway, 1300, 180, 380);
  const phase = useStagePhases<RaftPhase>(
    () => `${roundId()}-${replayTick()}`,
    "gather",
    () => [
      { delayMs: GATHER_MS, phase: "leave" },
      { delayMs: GATHER_MS + Math.max(0, props.round.takeAway - 1) * staggerMs() + LEAP_MS, phase: "ask" },
    ],
    () => prefersReducedMotion() || props.round.solved || props.round.takeAway === 0,
  );
  const isCompact = () => props.round.startCount > 8;
  const replay = (): void => {
    setReplayTick((n) => n + 1);
    props.cb.onReplay();
  };
  return (
    <div class={layout.board} data-testid="board-subtraction" data-phase={phase()}>
      <div class={styles.topRow}>
        <Show when={props.round.showEquation}>
          <div class={styles.eqPill} data-testid="subtraction-equation">
            {props.round.startCount} − {props.round.takeAway} = {props.round.solved ? props.round.remaining : "?"}
          </div>
        </Show>
        <Show when={props.round.takeAway > 0}>
          <div
            class={styles.miniStrip}
            data-visible={phase() === "ask" ? "true" : undefined}
            data-testid="subtraction-mini"
            aria-hidden="true"
          >
            <div class={styles.miniFishRow}>
              <Repeat count={props.round.remaining}>
                {() => <img class={styles.miniFish} src={clownfishSrc} alt="" draggable={false} />}
              </Repeat>
              <Repeat count={props.round.takeAway}>
                {() => <img class={[styles.miniFish, styles.miniGone]} src={clownfishSrc} alt="" draggable={false} />}
              </Repeat>
            </div>
            <span class={styles.miniTag}>{props.round.startCount}</span>
          </div>
        </Show>
      </div>
      <div class={styles.lagoonStage} data-phase={phase()} data-compact={isCompact() ? "true" : undefined}>
        <div
          class={styles.raftArea}
          aria-label={
            phase() === "ask"
              ? `${props.round.remaining} fish remaining on raft`
              : `${props.round.startCount} fish starting on raft`
          }
        >
          <div class={styles.raftFishRow}>
            <Show
              when={props.round.remaining > 0 || phase() !== "ask"}
              fallback={
                <span class={styles.emptyRaftBadge} data-testid="raft-empty">
                  Empty raft!
                </span>
              }
            >
              <Repeat count={props.round.remaining}>
                {(idx) => {
                  const tapNum = () => counter.orderOf(idx);
                  return (
                    <button
                      type="button"
                      class={styles.fishBtn}
                      data-tapped={tapNum() > 0 ? "true" : undefined}
                      data-testid={`raft-fish-${idx}`}
                      aria-label={`Fish ${idx + 1}`}
                      onClick={() => counter.tap(idx, (count) => props.cb.onSpeakNumber?.(count))}
                    >
                      <img class={styles.clownfish} src={clownfishSrc} alt="" draggable={false} />
                      <Show when={tapNum() > 0}>
                        <span class={styles.tapBadge}>{tapNum()}</span>
                      </Show>
                    </button>
                  );
                }}
              </Repeat>
              <Show when={phase() !== "ask"}>
                <Repeat count={props.round.takeAway}>
                  {(idx) => (
                    <span
                      class={[styles.leavingSlot, { [styles.leaving]: phase() === "leave" }]}
                      style={{ "--leap-delay": `${idx * staggerMs()}ms` }}
                      data-testid={`raft-leaving-fish-${idx}`}
                      aria-hidden="true"
                    >
                      <img class={styles.clownfish} src={clownfishSrc} alt="" draggable={false} />
                      <span class={styles.splashRing} />
                    </span>
                  )}
                </Repeat>
              </Show>
            </Show>
          </div>
          <img class={styles.raftImg} src={coveAsset("img/stage_reef/prop_log_raft.webp", assetBase)} alt="" draggable={false} />
        </div>
        <button
          type="button"
          class={styles.splashArea}
          data-phase={phase()}
          data-testid="subtraction-replay"
          aria-label={`Watch ${props.round.takeAway} fish splash away again`}
          onClick={replay}
        >
          <div class={styles.splashBadge}>
            <span>− {props.round.takeAway} splash!</span>
            <span class={styles.replayGlyph} aria-hidden="true">↻</span>
          </div>
          <div class={styles.splashFishRow}>
            <Show
              when={phase() === "ask"}
              fallback={<div class={styles.waterRipples} aria-hidden="true" />}
            >
              <Repeat count={props.round.takeAway}>
                {(idx) => (
                  <img
                    class={[styles.clownfish, styles.splashing]}
                    style={{ "animation-delay": `${idx * 0.22}s` }}
                    data-testid={`splash-fish-${idx}`}
                    src={clownfishSrc}
                    alt=""
                    draggable={false}
                  />
                )}
              </Repeat>
            </Show>
          </div>
        </button>
      </div>
      <div class={styles.choiceWrap} data-ready={phase() === "ask" ? "true" : undefined}>
        <NumberChoiceRow
          choices={props.round.choices}
          target={props.round.remaining}
          wrongPicked={props.round.wrongPicked}
          solved={props.round.solved}
          misses={props.misses}
          onSelect={(value) => props.cb.onAnswer(value)}
        />
      </div>
    </div>
  );
}
