import type { VoiceLine } from "../sound/voice.ts";
import type { FeedbackEvent, GameRound } from "./types.ts";

/** Composes the spoken opening instruction for `round`. */
export function promptForRound(round: GameRound): VoiceLine {
  const exhaustive: never = round.kind;
  return exhaustive;
}

/** Composes the Barnaby hint spoken when the child taps the helper avatar. */
export function helpForRound(round: GameRound): VoiceLine {
  const exhaustive: never = round.kind;
  return exhaustive;
}

/** Composes spoken praise or correction feedback after a player tap, or `null` when silent. */
export function voiceForFeedback(feedback: FeedbackEvent): VoiceLine | null {
  switch (feedback.kind) {
    case "noop":
      return null;
  }
}
