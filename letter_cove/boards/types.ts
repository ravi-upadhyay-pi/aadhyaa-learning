import type { GameRound } from "../engine/types";

export interface ReadingBoardCallbacks {
  onAnswer: (input: string | number) => void;
  onSpeakSound: (sound: string) => void;
  onSpeakWord: (word: string) => void;
  onSpeakText: (text: string) => void;
}

export interface MathBoardCallbacks {
  onAnswer: (input: string | number) => void;
  onTapStar: (index: number) => void;
  onReplay: () => void;
}

export interface BoardProps<R extends GameRound, C> {
  round: R;
  misses: number;
  cb: C;
}

/** Type-narrowing helper for Solid v2 Switch/Match without unsafe casts at call sites. */
export function matchRound<K extends GameRound["kind"]>(
  round: GameRound,
  kind: K,
): Extract<GameRound, { kind: K }> | undefined {
  return round.kind === kind ? (round as Extract<GameRound, { kind: K }>) : undefined;
}
