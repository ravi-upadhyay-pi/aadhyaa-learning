import type { VoiceLine, VoicePart } from "../sound/voice.ts";
import type { FeedbackEvent, GameRound } from "./types.ts";

function joinWordsSpoken(words: readonly string[]): string {
  if (words.length === 0) return "";
  if (words.length === 1) return words[0];
  if (words.length === 2) return `${words[0]} and ${words[1]}`;
  return `${words.slice(0, -1).join(", ")}, and ${words[words.length - 1]}`;
}

/** Formats Story Spotter sight-word targets into one spoken instruction. */
export function describeStorySpotPrompt(targetWords: readonly string[]): string {
  return `Tap every ${joinWordsSpoken(targetWords)}!`;
}

/** Joins tokenized story lines into natural sentence-paced spoken text. */
function formatStoryLines(lines: readonly (readonly string[])[]): string {
  return lines.map((line) => line.join(" ")).join(" ").trim();
}

/** Formats the Story Spotter picture-match prompt with title and story text. */
export function describeStoryScenePrompt(title: string, lines: readonly (readonly string[])[]): string {
  const body = formatStoryLines(lines);
  return body ? `${title}. ${body} Which picture matches?` : `${title}. Which picture matches?`;
}

function storyScenePromptParts(title: string, lines: readonly (readonly string[])[], prefix?: string): VoicePart[] {
  const parts: VoicePart[] = prefix ? [{ say: prefix }, { gap: 180 }] : [];
  parts.push({ say: `${title}.` }, { gap: 200 });
  const body = formatStoryLines(lines);
  if (body) parts.push({ say: body }, { gap: 220 });
  parts.push({ say: "Which picture matches?" });
  return parts;
}

/** Composes the spoken opening instruction for `round`, fading spoilers at higher tiers. */
export function promptForRound(round: GameRound): VoiceLine {
  switch (round.kind) {
    case "safari": {
      const parts: VoicePart[] = [
        { say: "Find the letter that says" },
        { gap: 100 },
        { sound: round.targetLetter.toLowerCase() },
      ];
      if (round.anchorCued) parts.push({ gap: 160 }, { say: "like" }, { word: round.anchorWord });
      return { kind: "prompt", parts };
    }
    case "spell": {
      const parts: VoicePart[] = [{ say: "Let's spell" }, { word: round.word }];
      if (round.cueFirstSound) {
        parts.push({ gap: 160 }, { say: "Tap the first sound:" }, { sound: round.sounds[round.filledCount] ?? round.sounds[0] });
      }
      return { kind: "prompt", parts };
    }
    case "missing": {
      const parts: VoicePart[] = [{ say: "Which sound is missing in" }, { word: round.word }];
      if (round.cueTargetSound) parts.push({ gap: 140 }, { sound: round.targetSound });
      return { kind: "prompt", parts };
    }
    case "decode":
      return {
        kind: "prompt",
        parts: [{ say: "Sound out the word and tap the matching picture!" }],
      };
    case "heart":
      return {
        kind: "prompt",
        parts: [
          { say: round.bannerMode === "cloze" ? "Find the heart word:" : "Remember this heart word:" },
          { gap: 100 },
          { say: round.word },
          { gap: 180 },
          { say: round.sentence },
          { gap: 180 },
          { say: `Tap ${round.word}!` },
        ],
      };
    case "story":
      return round.step === "scene"
        ? { kind: "prompt", parts: storyScenePromptParts(round.title, round.lines) }
        : { kind: "prompt", parts: [{ say: describeStorySpotPrompt(round.targetWords) }] };
    case "counting":
      return {
        kind: "prompt",
        parts: [{ say: "How many glowing stars do you see? Tap the stars to count!" }],
      };
    case "rocket":
      return {
        kind: "prompt",
        parts: [{ number: round.partA }, { say: "and what number make" }, { number: round.whole }],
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
          { gap: 450 },
          { number: round.takeAway },
          { say: "splash away! How many fish are left?" },
        ],
      };
    case "story_math":
      return { kind: "prompt", parts: [{ say: round.spoken }] };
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
          { sound: round.targetLetter.toLowerCase() },
          { say: "like" },
          { word: round.anchorWord },
        ],
      };
    case "spell": {
      const nextSound = round.sounds[round.filledCount] ?? round.sounds[0];
      return {
        kind: "prompt",
        parts: [{ say: "We are spelling" }, { word: round.word }, { say: "Next, tap the tile that says" }, { sound: nextSound }],
      };
    }
    case "missing":
      return {
        kind: "prompt",
        parts: [{ say: "Say" }, { word: round.word }, { say: "slowly! Tap the missing sound:" }, { sound: round.targetSound }],
      };
    case "decode":
      return {
        kind: "prompt",
        parts: [{ say: "Tap each letter to hear its sound:" }, { blend: round.sounds }],
      };
    case "heart":
      return { kind: "prompt", parts: [{ say: `Find the card that says ${round.word}!` }] };
    case "story":
      return round.step === "spot"
        ? { kind: "prompt", parts: [{ say: describeStorySpotPrompt(round.targetWords) }] }
        : { kind: "prompt", parts: storyScenePromptParts(round.title, round.lines) };
    case "counting":
      return {
        kind: "prompt",
        parts: [{ say: "Tap each star to count out loud, then tap the matching number below!" }],
      };
    case "rocket":
      return {
        kind: "prompt",
        parts: [{ say: "Count the empty rocket spots to make" }, { number: round.whole }],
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
      return { kind: "prompt", parts: [{ say: "Count the fish still sitting on the raft!" }] };
    case "story_math":
      return { kind: "prompt", parts: [{ say: round.spoken }] };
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
        parts: [{ sound: feedback.letter.toLowerCase() }, { gap: 100 }, { word: feedback.anchor }, { say: "Yay!" }],
      };
    case "safari_wrong":
      return {
        kind: "correction",
        parts: [
          { say: "That says" },
          { sound: feedback.picked.toLowerCase() },
          { gap: 100 },
          { say: "Try finding" },
          { sound: feedback.target.toLowerCase() },
        ],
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
    case "story_word_hit":
    case "story_word_read":
      return { kind: "answer", parts: [{ say: feedback.word }] };
    case "story_pick_scene":
      return { kind: "prompt", parts: storyScenePromptParts(feedback.title, feedback.lines, "Awesome!") };
    case "story_good":
      return { kind: "celebration", parts: [{ say: `Hooray! You read ${feedback.title}!` }] };
    case "story_scene_wrong":
      return { kind: "correction", parts: storyScenePromptParts(feedback.title, feedback.lines, "Try another picture!") };
    case "counting_good":
      return { kind: "celebration", parts: [{ number: feedback.count }, { say: "stars! Awesome counting!" }] };
    case "rocket_good":
      return {
        kind: "celebration",
        parts: [
          { number: feedback.partA },
          { say: "and" },
          { number: feedback.partB },
          { say: "make" },
          { number: feedback.whole },
          { say: "Blast off!" },
        ],
      };
    case "rocket_wrong":
      return {
        kind: "correction",
        parts: [{ number: feedback.picked }, { say: "is close! Count the empty spots to reach" }, { number: feedback.whole }],
      };
    case "dino_good":
      return {
        kind: "celebration",
        parts: [{ number: feedback.left }, { say: "and" }, { number: feedback.right }, { say: "You got it!" }],
      };
    case "dino_wrong":
      return {
        kind: "correction",
        parts: [
          { say: "That tray has" },
          { number: feedback.pickedCount },
          { say: feedback.askMore ? "Let's find MORE!" : "Let's find FEWER!" },
        ],
      };
    case "pattern_good":
      return { kind: "celebration", parts: [{ say: "Spot on! That completes the pattern!" }] };
    case "pattern_wrong":
      return { kind: "correction", parts: [{ say: "Not quite! Look at how the pattern repeats!" }] };
    case "subtraction_good":
      return {
        kind: "celebration",
        parts: [{ number: feedback.remaining }, { say: "left on the raft! Great job!" }],
      };
    case "story_math_good":
      return {
        kind: "celebration",
        parts: [{ number: feedback.answer }, { say: `${feedback.noun}! Wonderful!` }],
      };
    case "math_wrong":
      return {
        kind: "correction",
        parts: [{ number: feedback.picked }, { say: "Try counting one more time!" }],
      };
  }
}
