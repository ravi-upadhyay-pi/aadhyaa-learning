import { Repeat, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import { NumberChoiceRow } from "../components/NumberChoiceRow";
import type { SubtractionRound } from "../engine/types";
import { coveAsset } from "../shared/assets";
import layout from "./BoardLayout.module.css";
import styles from "./SubtractionBoard.module.css";
import type { BoardProps, MathBoardCallbacks } from "./types";

/** Clownfish log-raft subtraction board with animated splashing fish and clean 0-fish handling. */
export function SubtractionBoard(props: BoardProps<SubtractionRound, MathBoardCallbacks>): JSX.Element {
  const assetBase = useCoveAssetBase();
  const clownfishSrc = coveAsset("img/stage_reef/prop_clownfish.webp", assetBase);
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
              <Repeat count={props.round.remaining}>
                {() => (
                  <img
                    class={styles.clownfish}
                    src={clownfishSrc}
                    alt=""
                    draggable={false}
                  />
                )}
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
