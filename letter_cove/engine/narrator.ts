import type { VoiceLine } from "../sound/voice.ts";
import type { FeedbackEvent, GameRound } from "./types.ts";

/** Composes the spoken opening instruction for `round`. */
export function promptForRound(round: GameRound): VoiceLine {
  switch (round.kind) {
    case "safari":
      return {
        kind: "prompt",
        parts: [
          { say: "Find the letter that says" },
          { gap: 100 },
          { sound: round.targetLetter },
          { gap: 160 },
          { say: "like" },
          { word: round.anchorWord },
        ],
      };
  }
}

/** Composes the Barnaby hint spoken when the child taps the helper avatar. */
export function helpForRound(round: GameRound): VoiceLine {
  switch (round.kind) {
    case "safari":
      return {
        kind: "prompt",
        parts: [
          { say: "Listen closely! Tap the letter that makes the sound" },
          { sound: round.targetLetter },
          { say: "like" },
          { word: round.anchorWord },
        ],
      };
  }
}

/** Composes spoken praise or correction feedback after a player tap, or `null` when silent. */
export function voiceForFeedback(feedback: FeedbackEvent): VoiceLine | null {
  switch (feedback.kind) {
    case "noop":
      return null;
    case "safari_good":
      return {
        kind: "celebration",
        parts: [{ sound: feedback.letter }, { gap: 100 }, { word: feedback.anchor }, { say: "Yay!" }],
      };
    case "safari_wrong":
      return {
        kind: "correction",
        parts: [{ say: "That says" }, { sound: feedback.picked }, { gap: 100 }, { say: "Try finding" }, { sound: feedback.target }],
      };
  }
}
