import type { VoiceLine, VoicePart } from "../sound/voice.ts";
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
    case "spell":
      return {
        kind: "prompt",
        parts: [
          { say: "Let's spell" },
          { word: round.word },
          { gap: 160 },
          { say: "Tap the first sound:" },
          { sound: round.sounds[round.filledCount] ?? round.sounds[0] },
        ],
      };
    case "missing":
      return {
        kind: "prompt",
        parts: [
          { say: "Which sound is missing in" },
          { word: round.word },
          { gap: 140 },
          { sound: round.targetSound },
        ],
      };
    case "decode":
      return {
        kind: "prompt",
        parts: [{ say: "Sound out the word and tap the matching picture!" }],
      };
    case "heart":
      return {
        kind: "prompt",
        parts: [
          { say: "Remember this heart word:" },
          { gap: 100 },
          { say: round.word },
          { gap: 180 },
          { say: round.sentence },
          { gap: 180 },
          { say: `Tap ${round.word}!` },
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
    case "spell": {
      const nextSound = round.sounds[round.filledCount] ?? round.sounds[0];
      return {
        kind: "prompt",
        parts: [
          { say: "We are spelling" },
          { word: round.word },
          { say: "Next, tap the tile that says" },
          { sound: nextSound },
        ],
      };
    }
    case "missing":
      return {
        kind: "prompt",
        parts: [
          { say: "Say" },
          { word: round.word },
          { say: "slowly! Tap the missing sound:" },
          { sound: round.targetSound },
        ],
      };
    case "decode":
      return {
        kind: "prompt",
        parts: [
          { say: "Tap each letter to hear its sound:" },
          { blend: round.sounds },
        ],
      };
    case "heart":
      return {
        kind: "prompt",
        parts: [{ say: `Find the card that says ${round.word}!` }],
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
    case "spell_dock":
      return { kind: "answer", parts: [{ sound: feedback.sound }] };
    case "spell_good": {
      const parts: VoicePart[] = [{ blend: feedback.sounds, word: feedback.word }];
      if (feedback.hatchedNew) parts.push({ gap: 120 }, { say: "New friend hatched!" });
      return { kind: "celebration", parts };
    }
    case "spell_wrong":
      return {
        kind: "correction",
        parts: [{ say: "That says" }, { sound: feedback.picked }, { gap: 90 }, { say: "Next sound is" }, { sound: feedback.expected }],
      };
    case "missing_good":
    case "decode_good":
      return { kind: "celebration", parts: [{ blend: feedback.sounds, word: feedback.word }] };
    case "missing_wrong":
      return {
        kind: "correction",
        parts: [{ say: "That says" }, { sound: feedback.picked }, { say: "Try" }, { sound: feedback.expected }],
      };
    case "decode_wrong":
      return {
        kind: "correction",
        parts: [{ say: "That is" }, { word: feedback.picked }, { say: "Look at the first sound:" }, { sound: feedback.first }],
      };
    case "heart_good":
      return { kind: "celebration", parts: [{ say: `${feedback.word}! Great job!` }] };
    case "heart_wrong":
      return { kind: "correction", parts: [{ say: `That says ${feedback.picked}. Find ${feedback.target}!` }] };
  }
}
