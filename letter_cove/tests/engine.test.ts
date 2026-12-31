import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeProgress } from "../engine/session.ts";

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
