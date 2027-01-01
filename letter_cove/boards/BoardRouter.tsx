import { Match, Switch } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { GameRound } from "../engine/types";
import { CountingBoard } from "./CountingBoard";
import { DecodeBoard } from "./DecodeBoard";
import { DinoBoard } from "./DinoBoard";
import { HeartBoard } from "./HeartBoard";
import { MissingBoard } from "./MissingBoard";
import { PatternBoard } from "./PatternBoard";
import { RocketBoard } from "./RocketBoard";
import { SafariBoard } from "./SafariBoard";
import { SpellBoard } from "./SpellBoard";
import { StoryBoard } from "./StoryBoard";
import { StoryMathBoard } from "./StoryMathBoard";
import { SubtractionBoard } from "./SubtractionBoard";
import { matchRound, type MathBoardCallbacks, type ReadingBoardCallbacks } from "./types";

export interface BoardRouterProps {
  round: GameRound;
  misses: number;
  usedHelp?: boolean;
  reading: ReadingBoardCallbacks;
  math: MathBoardCallbacks;
}

/** Routes each discriminated GameRound variant to its dedicated board component. */
export function BoardRouter(props: BoardRouterProps): JSX.Element {
  return (
    <Switch>
      <Match when={matchRound(props.round, "safari")}>
        {(round) => <SafariBoard round={round()} misses={props.misses} cb={props.reading} />}
      </Match>
      <Match when={matchRound(props.round, "spell")}>
        {(round) => <SpellBoard round={round()} misses={props.misses} cb={props.reading} />}
      </Match>
      <Match when={matchRound(props.round, "missing")}>
        {(round) => <MissingBoard round={round()} misses={props.misses} cb={props.reading} />}
      </Match>
      <Match when={matchRound(props.round, "decode")}>
        {(round) => <DecodeBoard round={round()} misses={props.misses} cb={props.reading} />}
      </Match>
      <Match when={matchRound(props.round, "heart")}>
        {(round) => <HeartBoard round={round()} misses={props.misses} cb={props.reading} />}
      </Match>
      <Match when={matchRound(props.round, "story")}>
        {(round) => <StoryBoard round={round()} misses={props.misses} usedHelp={props.usedHelp} cb={props.reading} />}
      </Match>
      <Match when={matchRound(props.round, "counting")}>
        {(round) => <CountingBoard round={round()} misses={props.misses} cb={props.math} />}
      </Match>
      <Match when={matchRound(props.round, "rocket")}>
        {(round) => <RocketBoard round={round()} misses={props.misses} cb={props.math} />}
      </Match>
      <Match when={matchRound(props.round, "dino")}>
        {(round) => <DinoBoard round={round()} misses={props.misses} cb={props.math} />}
      </Match>
      <Match when={matchRound(props.round, "patterns")}>
        {(round) => <PatternBoard round={round()} misses={props.misses} cb={props.math} />}
      </Match>
      <Match when={matchRound(props.round, "subtraction")}>
        {(round) => <SubtractionBoard round={round()} misses={props.misses} cb={props.math} />}
      </Match>
      <Match when={matchRound(props.round, "story_math")}>
        {(round) => <StoryMathBoard round={round()} misses={props.misses} cb={props.math} />}
      </Match>
    </Switch>
  );
}
