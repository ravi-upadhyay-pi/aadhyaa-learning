import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTIVITIES } from "../engine/curriculum.ts";
import { helpForRound, promptForRound } from "../engine/narrator.ts";
import { createProgress, normalizeProgress, startActivity } from "../engine/session.ts";

test("startActivity_registeredActivities_generateValidRoundsAndPrompts", () => {
  // Arrange
  const progress = createProgress();

  // Act & Assert
  for (const meta of ACTIVITIES) {
    const session = startActivity(meta.id, progress, 12345);
    assert.equal(session.activity, meta.id);
    assert.equal(session.round.kind, meta.id);
    assert.equal(session.round.solved, false);
    const prompt = promptForRound(session.round);
    const help = helpForRound(session.round);
    assert.ok(prompt.parts.length > 0, `expected voice prompt for ${meta.id}`);
    assert.ok(help.parts.length > 0, `expected help voice for ${meta.id}`);
  }
});

test("normalizeProgress_partialAndCorruptArrays_preservesValidFieldsAndResetsBadLengths", () => {
  // Arrange: mix valid mastery array, corrupt short array, and valid critters
  const validAudio = [1, 2, 0, 0, 0, 0, 0, 0];
  const raw = {
    stars: 7,
    readingAudio: validAudio,
    mathMastery: [1, 2],
    hatchedCritters: ["cat"],
  };

  // Act: normalize untrusted storage payload
  const normalized = normalizeProgress(raw);

  // Assert: valid arrays are cloned, invalid length arrays fall back to defaults
  assert.equal(normalized.stars, 7);
  assert.deepEqual(normalized.readingAudio, validAudio);
  assert.notEqual(normalized.readingAudio, validAudio);
  assert.equal(normalized.mathMastery.length, 10);
  assert.deepEqual(normalized.hatchedCritters, ["cat"]);
  assert.deepEqual(normalized.completedStories, []);
});
