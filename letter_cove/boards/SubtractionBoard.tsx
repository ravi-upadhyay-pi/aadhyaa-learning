import { Repeat, Show, createEffect, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import { NumberChoiceRow } from "../components/NumberChoiceRow";
import type { SubtractionRound } from "../engine/types";
import { coveAsset } from "../shared/assets";
import layout from "./BoardLayout.module.css";
import styles from "./SubtractionBoard.module.css";
import type { BoardProps, MathBoardCallbacks } from "./types";

/** Clownfish log-raft subtraction board with tappable count-aloud fish, compact overflow layout, and optional equation pill. */
export function SubtractionBoard(props: BoardProps<SubtractionRound, MathBoardCallbacks>): JSX.Element {
  const assetBase = useCoveAssetBase();
  const clownfishSrc = coveAsset("img/stage_reef/prop_clownfish.webp", assetBase);
  const [tappedFish, setTappedFish] = createSignal<number[]>([]);
  createEffect(
    () => `${props.round.startCount}-${props.round.takeAway}`,
    () => {
      setTappedFish([]);
    },
  );
  const isCompact = () => props.round.startCount > 8;
  const handleTapFish = (idx: number): void => {
    if (props.round.solved) return;
    const prev = tappedFish();
    const next = prev.includes(idx) ? prev : [...prev, idx];
    setTappedFish(next);
    props.cb.onSpeakNumber?.(next.indexOf(idx) + 1);
  };
  return (
    <div class={layout.board} data-testid="board-subtraction">
      <Show when={props.round.showEquation}>
        <div class={styles.eqPill} data-testid="subtraction-equation">
          {props.round.startCount} − {props.round.takeAway} = {props.round.solved ? props.round.remaining : "?"}
        </div>
      </Show>
      <div class={styles.lagoonStage} data-compact={isCompact() ? "true" : undefined}>
        <div class={styles.raftArea} aria-label={`${props.round.remaining} fish remaining on raft`}>
          <div class={styles.raftFishRow}>
            <Show
              when={props.round.remaining > 0}
              fallback={
                <span class={styles.emptyRaftBadge} data-testid="raft-empty">
                  Empty raft!
                </span>
              }
            >
              <Repeat count={props.round.remaining}>
                {(idx) => {
                  const tapNum = () => tappedFish().indexOf(idx) + 1;
                  return (
                    <button
                      type="button"
                      class={styles.fishBtn}
                      data-tapped={tapNum() > 0 ? "true" : undefined}
                      data-testid={`raft-fish-${idx}`}
                      aria-label={`Fish ${idx + 1}`}
                      onClick={() => handleTapFish(idx)}
                    >
                      <img class={styles.clownfish} src={clownfishSrc} alt="" draggable={false} />
                      <Show when={tapNum() > 0}>
                        <span class={styles.tapBadge}>{tapNum()}</span>
                      </Show>
                    </button>
                  );
                }}
              </Repeat>
            </Show>
          </div>
          <img class={styles.raftImg} src={coveAsset("img/stage_reef/prop_log_raft.webp", assetBase)} alt="" draggable={false} />
        </div>
        <div class={styles.splashArea} aria-label={`${props.round.takeAway} fish splashing away`}>
          <div class={styles.splashBadge}>− {props.round.takeAway} splash!</div>
          <div class={styles.splashFishRow}>
            <Repeat count={props.round.takeAway}>
              {(idx) => (
                <img
                  class={[styles.clownfish, styles.splashing]}
                  style={{ "animation-delay": `${idx * 0.22}s` }}
                  src={clownfishSrc}
                  alt=""
                  draggable={false}
                />
              )}
            </Repeat>
          </div>
        </div>
      </div>
      <NumberChoiceRow
        choices={props.round.choices}
        target={props.round.remaining}
        wrongPicked={props.round.wrongPicked}
        solved={props.round.solved}
        misses={props.misses}
        onSelect={(value) => props.cb.onAnswer(value)}
      />
    </div>
  );
}
