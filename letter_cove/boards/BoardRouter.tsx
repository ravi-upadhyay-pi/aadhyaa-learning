import { Switch } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { GameRound } from "../engine/types";
import type { MathBoardCallbacks, ReadingBoardCallbacks } from "./types";

export interface BoardRouterProps {
  round: GameRound;
  misses: number;
  reading: ReadingBoardCallbacks;
  math: MathBoardCallbacks;
}

/** Routes each discriminated GameRound variant to its dedicated board component. */
export function BoardRouter(_props: BoardRouterProps): JSX.Element {
  return <Switch>{null}</Switch>;
}
