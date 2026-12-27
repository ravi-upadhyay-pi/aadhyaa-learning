import { For, Show, createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import { NumberChoiceRow } from "../components/NumberChoiceRow";
import type { SubtractionRound } from "../engine/types";
import layout from "./BoardLayout.module.css";
import styles from "./SubtractionBoard.module.css";
import type { BoardProps, MathBoardCallbacks } from "./types";

/** Clownfish log-raft subtraction board with animated splashing fish and clean 0-fish handling. */
export function SubtractionBoard(props: BoardProps<SubtractionRound, MathBoardCallbacks>): JSX.Element {
  const remaining = createMemo(() => props.round.remaining);
  const takeAway = createMemo(() => props.round.takeAway);
  const raftFish = createMemo(() => Array.from({ length: remaining() }, (_, idx) => idx));
  const splashFish = createMemo(() => Array.from({ length: takeAway() }, (_, idx) => idx));
  return (
    <div class={layout.board} data-testid="board-subtraction">
      <div class={styles.lagoonStage}>
        <div class={styles.raftArea} aria-label={`${props.round.remaining} fish remaining on raft`}>
          <div class={styles.raftFishRow}>
            <Show
              when={props.round.remaining > 0}
              fallback={
                <span class={styles.emptyRaftBadge} data-testid="raft-empty">
                  0 left!
                </span>
              }
            >
              <For each={raftFish()}>
                {() => (
                  <img
                    class={styles.clownfish}
                    src="./img/stage_reef/prop_clownfish.webp"
                    alt=""
                    draggable={false}
                  />
                )}
              </For>
            </Show>
          </div>
          <img class={styles.raftImg} src="./img/stage_reef/prop_log_raft.webp" alt="" draggable={false} />
        </div>
        <div class={styles.splashArea} aria-label={`${props.round.takeAway} fish splashing away`}>
          <div class={styles.splashBadge}>− {props.round.takeAway} splash!</div>
          <div class={styles.splashFishRow}>
            <For each={splashFish()}>
              {(idx) => (
                <img
                  class={[styles.clownfish, styles.splashing]}
                  style={{ "animation-delay": `${idx * 0.22}s` }}
                  src="./img/stage_reef/prop_clownfish.webp"
                  alt=""
                  draggable={false}
                />
              )}
            </For>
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
