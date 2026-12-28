import { Repeat, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { ChoiceTile, DinoEggIcon, resolveChoiceState, type ChoiceState } from "@aadhyaa/ui";
import { useCoveAssetBase } from "../components/AssetBaseContext";
import type { DinoRound } from "../engine/types";
import { coveAsset } from "../shared/assets";
import layout from "./BoardLayout.module.css";
import styles from "./DinoBoard.module.css";
import type { BoardProps, MathBoardCallbacks } from "./types";

interface DinoTrayProps {
  side: "left" | "right";
  count: number;
  theme: "dino" | "egg";
  state: ChoiceState;
  correct: boolean;
  disabled: boolean;
  onSelect: () => void;
}

/** Interactive tilting wooden seesaw comparing big baby dinos or spotted dino eggs. */
export function DinoBoard(props: BoardProps<DinoRound, MathBoardCallbacks>): JSX.Element {
  const correctSide = (): "left" | "right" => {
    const leftWins = props.round.askMore
      ? props.round.leftCount > props.round.rightCount
      : props.round.leftCount < props.round.rightCount;
    return leftWins ? "left" : "right";
  };
  const tiltDeg = (): number => {
    const heavierLeft = props.round.leftCount > props.round.rightCount;
    // Tip slightly steeper on solve so the heavier tray noticeably dips down.
    const magnitude = props.round.solved ? 5.5 : 3;
    return heavierLeft ? -magnitude : magnitude;
  };
  const trayState = (side: "left" | "right"): ChoiceState =>
    resolveChoiceState({
      isTarget: side === correctSide(),
      isWrong: props.round.wrongSide === side,
      solved: props.round.solved,
      misses: props.misses,
    });
  return (
    <div class={layout.board} data-testid="board-dino">
      <div
        class={styles.promptPill}
        data-mode={props.round.askMore ? "more" : "fewer"}
        data-testid="dino-prompt"
      >
        {props.round.askMore ? "▲ MORE" : "▼ FEWER"}
      </div>
      <div class={styles.seesawWrap}>
        <div class={styles.seesawAssembly} style={{ transform: `rotate(${tiltDeg()}deg)` }}>
          <div class={styles.traysRow} role="group" aria-label="Comparison trays">
            <DinoTray
              side="left"
              count={props.round.leftCount}
              theme={props.round.itemTheme}
              state={trayState("left")}
              correct={correctSide() === "left"}
              disabled={props.round.solved}
              onSelect={() => props.cb.onAnswer("left")}
            />
            <DinoTray
              side="right"
              count={props.round.rightCount}
              theme={props.round.itemTheme}
              state={trayState("right")}
              correct={correctSide() === "right"}
              disabled={props.round.solved}
              onSelect={() => props.cb.onAnswer("right")}
            />
          </div>
          <div class={styles.plank} aria-hidden="true" />
        </div>
        <div class={styles.fulcrum} aria-hidden="true" />
      </div>
    </div>
  );
}

function DinoTray(props: DinoTrayProps): JSX.Element {
  const assetBase = useCoveAssetBase();
  const noun = () => (props.theme === "egg" ? "dino eggs" : "baby dinos");
  return (
    <div class={styles.traySlot}>
      <ChoiceTile
        variant="tray"
        class={styles.dinoTray}
        state={props.state}
        correct={props.correct}
        disabled={props.disabled}
        testId={`dino-tray-${props.side}`}
        aria-label={`${props.side === "left" ? "Left" : "Right"} tray with ${props.count} ${noun()}`}
        onSelect={() => props.onSelect()}
      >
        <div class={styles.critterGrid} data-count={props.count}>
          <Repeat count={props.count}>
            {() => (
              <Show
                when={props.theme === "dino"}
                fallback={<DinoEggIcon class={styles.critterEgg} />}
              >
                <img
                  class={styles.critterImg}
                  src={coveAsset("img/stage_dino/prop_baby_dino.webp", assetBase)}
                  alt=""
                  draggable={false}
                />
              </Show>
            )}
          </Repeat>
        </div>
      </ChoiceTile>
    </div>
  );
}
