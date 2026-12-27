import type { VoiceLine, VoicePart } from "../sound/voice.ts";
import type { FeedbackEvent, GameRound } from "./types.ts";

function joinWordsSpoken(words: readonly string[]): string {
  if (words.length === 0) return "";
  if (words.length === 1) return words[0];
  if (words.length === 2) return `${words[0]} and ${words[1]}`;
  return `${words.slice(0, -1).join(", ")}, and ${words[words.length - 1]}`;
}

export function describeStorySpotPrompt(targetWords: readonly string[]): string {
  return `Tap every ${joinWordsSpoken(targetWords)}!`;
}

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

    case "story":
      if (round.step === "scene") {
        return {
          kind: "prompt",
          parts: [{ say: "Great spotting! Which picture matches the story?" }],
        };
      }
      return {
        kind: "prompt",
        parts: [{ say: describeStorySpotPrompt(round.targetWords) }],
      };

    case "counting":
      return {
        kind: "prompt",
        parts: [{ say: "How many glowing stars do you see? Tap the stars to count!" }],
      };

    case "rocket":
      return {
        kind: "prompt",
        parts: [
          { number: round.partA },
          { say: "and what number make" },
          { number: round.whole },
        ],
      };

    case "dino": {
      const noun = round.itemTheme === "egg" ? "dino eggs" : "baby dinos";
      return {
        kind: "prompt",
        parts: [{ say: round.askMore ? `Tap the tray with MORE ${noun}!` : `Tap the tray with FEWER ${noun}!` }],
      };
    }

    case "patterns":
      return {
        kind: "prompt",
        parts: [{ say: "Look at the pattern train! What comes next?" }],
      };

    case "subtraction":
      return {
        kind: "prompt",
        parts: [
          { number: round.startCount },
          { say: "fish on the raft." },
          { number: round.takeAway },
          { say: "splash away! How many fish are left?" },
        ],
      };

    case "story_math":
      return {
        kind: "prompt",
        parts: [{ say: round.spoken }],
      };
  }
}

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
    case "story":
      return round.step === "spot"
        ? { kind: "prompt", parts: [{ say: describeStorySpotPrompt(round.targetWords) }] }
        : { kind: "prompt", parts: [{ say: "Tap the picture that shows what happened in the story!" }] };
    case "counting":
      return {
        kind: "prompt",
        parts: [{ say: "Tap each star to count out loud, then tap the matching number below!" }],
      };
    case "rocket":
      return {
        kind: "prompt",
        parts: [
          { say: "Count the empty rocket spots to make" },
          { number: round.whole },
        ],
      };
    case "dino": {
      const noun = round.itemTheme === "egg" ? "eggs" : "dinos";
      return {
        kind: "prompt",
        parts: [{ say: round.askMore ? `Count both sides and tap the tray with MORE ${noun}!` : `Count both sides and tap the tray with FEWER ${noun}!` }],
      };
    }
    case "patterns":
      return {
        kind: "prompt",
        parts: [{ say: "Say the train cars out loud in order to hear what comes next!" }],
      };
    case "subtraction":
      return {
        kind: "prompt",
        parts: [{ say: "Count the fish still sitting on the raft!" }],
      };
    case "story_math":
      return {
        kind: "prompt",
        parts: [{ say: round.spoken }],
      };
  }
}

export function voiceForFeedback(feedback: FeedbackEvent): VoiceLine | null {
  const d = feedback.data ?? {};
  switch (feedback.speechKey) {
    case "safari_good":
      return {
        kind: "celebration",
        parts: [
          { sound: String(d.letter) },
          { gap: 100 },
          { word: String(d.anchor) },
          { say: "Yay!" },
        ],
      };
    case "safari_wrong":
      return {
        kind: "correction",
        parts: [
          { say: "That says" },
          { sound: String(d.picked) },
          { gap: 100 },
          { say: "Try finding" },
          { sound: String(d.target) },
        ],
      };
    case "spell_dock":
      return { kind: "answer", parts: [{ sound: String(d.sound) }] };
    case "spell_good": {
      const sounds = Array.isArray(d.sounds) ? (d.sounds as string[]) : [];
      const parts: VoicePart[] = [{ blend: sounds, word: String(d.word) }];
      if (d.hatchedNew) parts.push({ gap: 120 }, { say: "New friend hatched!" });
      return { kind: "celebration", parts };
    }
    case "spell_wrong":
      return {
        kind: "correction",
        parts: [
          { say: "That says" },
          { sound: String(d.picked) },
          { gap: 90 },
          { say: "Next sound is" },
          { sound: String(d.expected) },
        ],
      };
    case "missing_good":
    case "decode_good": {
      const sounds = Array.isArray(d.sounds) ? (d.sounds as string[]) : [];
      return { kind: "celebration", parts: [{ blend: sounds, word: String(d.word) }] };
    }
    case "missing_wrong":
      return {
        kind: "correction",
        parts: [{ say: "That says" }, { sound: String(d.picked) }, { say: "Try" }, { sound: String(d.expected) }],
      };
    case "decode_wrong":
      return {
        kind: "correction",
        parts: [{ say: "That is" }, { word: String(d.picked) }, { say: "Look at the first sound:" }, { sound: String(d.first) }],
      };
    case "heart_good":
      return { kind: "celebration", parts: [{ say: `${String(d.word)}! Great job!` }] };
    case "heart_wrong":
      return { kind: "correction", parts: [{ say: `That says ${String(d.picked)}. Find ${String(d.target)}!` }] };
    case "story_word_hit":
      return { kind: "answer", parts: [{ say: String(d.word) }] };
    case "story_word_read":
      return { kind: "answer", parts: [{ say: String(d.word) }] };
    case "story_pick_scene":
      return { kind: "prompt", parts: [{ say: "Awesome! Now tap the picture that matches the story!" }] };
    case "story_good":
      return { kind: "celebration", parts: [{ say: `Hooray! You read ${String(d.title)}!` }] };
    case "story_scene_wrong":
      return { kind: "correction", parts: [{ say: "Look closely at the story and try another picture!" }] };
    case "counting_good":
      return { kind: "celebration", parts: [{ number: Number(d.count) }, { say: "stars! Awesome counting!" }] };
    case "rocket_good":
      return {
        kind: "celebration",
        parts: [
          { number: Number(d.partA) },
          { say: "and" },
          { number: Number(d.partB) },
          { say: "make" },
          { number: Number(d.whole) },
          { say: "Blast off!" },
        ],
      };
    case "rocket_wrong":
      return {
        kind: "correction",
        parts: [
          { number: Number(d.picked) },
          { say: "is close! Count the empty spots to reach" },
          { number: Number(d.whole) },
        ],
      };
    case "dino_good":
      return {
        kind: "celebration",
        parts: [
          { number: Number(d.left) },
          { say: "and" },
          { number: Number(d.right) },
          { say: "You got it!" },
        ],
      };
    case "dino_wrong":
      return {
        kind: "correction",
        parts: [
          { say: "That tray has" },
          { number: Number(d.pickedCount) },
          { say: d.askMore ? "Let's find MORE!" : "Let's find FEWER!" },
        ],
      };
    case "pattern_good":
      return { kind: "celebration", parts: [{ say: "Spot on! That completes the pattern!" }] };
    case "pattern_wrong":
      return { kind: "correction", parts: [{ say: "Not quite! Look at how the pattern repeats!" }] };
    case "subtraction_good":
      return {
        kind: "celebration",
        parts: [{ number: Number(d.remaining) }, { say: "left on the raft! Great job!" }],
      };
    case "story_math_good":
      return {
        kind: "celebration",
        parts: [{ number: Number(d.answer) }, { say: `${String(d.noun)}! Wonderful!` }],
      };
    case "math_wrong":
      return {
        kind: "correction",
        parts: [{ number: Number(d.picked) }, { say: "Try counting one more time!" }],
      };
    default:
      return null;
  }
}
