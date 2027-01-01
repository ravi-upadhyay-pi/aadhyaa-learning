import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import type { ClipManifest } from "@aadhyaa/core";
import {
  activePhraseIndex,
  createSession,
  discoveredHotspotCount,
  goToScene,
  hostAvatarPath,
  isCountGroupComplete,
  nextScene,
  nextStoryId,
  prevScene,
  recordHotspotDiscovery,
  setPlaying,
  toggleAutoAdvance,
  toggleCaptions,
  totalHotspotCount,
  validateStory,
} from "../model/engine";
import type { StoryCatalog, StoryDef } from "../model/types";

const STATIC_ROOT = path.dirname(new URL(import.meta.url).pathname);
const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
const MAX_COVER_BYTES = 250 * 1024;

function resolveAssetPath(relative: string): string {
  const clean = relative.replace(/^\.\//, "");
  const candidates = [
    path.join(STATIC_ROOT, clean),
    path.join(STATIC_ROOT, "storytime_theater", clean),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(`Missing test asset ${relative} under ${STATIC_ROOT}`);
}

function assetExists(relative: string): boolean {
  const clean = relative.replace(/^\.\//, "");
  return (
    fs.existsSync(path.join(STATIC_ROOT, clean)) ||
    fs.existsSync(path.join(STATIC_ROOT, "storytime_theater", clean))
  );
}

function readJson<T>(relative: string): T {
  return JSON.parse(fs.readFileSync(resolveAssetPath(relative), "utf8")) as T;
}

function walkFiles(dir: string, prefix: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) results.push(...walkFiles(path.join(dir, entry.name), rel));
    else results.push(rel);
  }
  return results;
}

function readWebpSize(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  assert.equal(buf.toString("ascii", 0, 4), "RIFF", `${filePath}: missing RIFF header`);
  assert.equal(buf.toString("ascii", 8, 12), "WEBP", `${filePath}: missing WEBP signature`);
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8X") {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height };
  }
  if (chunk === "VP8 ") {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { width, height };
  }
  if (chunk === "VP8L") {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  throw new Error(`${filePath}: unsupported WebP chunk ${chunk}`);
}

test("catalog_allFourFlagshipStories_haveDistinctArtStylesValidMetadataAndExistingCovers", () => {
  // Arrange: load v3 catalog and inspect uniqueness and cover media
  const catalog = readJson<StoryCatalog>("stories/catalog.json");
  const artStyles = new Set<string>();

  // Act + Assert: verify 4 stories, 4 distinct art styles, metadata, host portrait, and cover WebPs
  assert.equal(catalog.schema_version, 3);
  assert.equal(catalog.stories.length, 4);
  assert.ok(assetExists(hostAvatarPath(".")), "missing clean-matted Barnaby avatar");
  for (const item of catalog.stories) {
    assert.ok(item.title.trim().length > 0, `${item.id}: missing title`);
    assert.ok(item.subtitle.trim().length > 0, `${item.id}: missing subtitle`);
    assert.ok(item.art_style_label.trim().length > 0, `${item.id}: missing art_style_label`);
    assert.ok(item.duration_label.trim().length > 0, `${item.id}: missing duration_label`);
    assert.equal(item.scene_count, 6, `${item.id}: expected 6 scenes`);
    artStyles.add(item.art_style);
    const coverPath = resolveAssetPath(item.cover_image);
    const bytes = fs.statSync(coverPath).size;
    assert.ok(bytes <= MAX_COVER_BYTES, `${item.id}: cover ${bytes} bytes exceeds ${MAX_COVER_BYTES}`);
    const dims = readWebpSize(coverPath);
    assert.ok(dims.width >= 1280 && dims.height >= 720, `${item.id}: cover ${dims.width}x${dims.height} too small`);
  }
  assert.equal(artStyles.size, 4, "expected 4 distinct art styles across flagship stories");
});

test("allStories_everyScene_passesSchemaCameraAndSafeHotspotBoundsValidation", () => {
  // Arrange: load catalog and all 4 flagship story definitions
  const catalog = readJson<StoryCatalog>("stories/catalog.json");

  // Act + Assert: strict validateStory passes cleanly for every story
  for (const item of catalog.stories) {
    const story = readJson<StoryDef>(`stories/${item.id}.json`);
    assert.deepEqual(validateStory(story), [], `validation failed for ${item.id}`);
    assert.equal(story.scenes.length, 6);
    for (const scene of story.scenes) {
      assert.ok(scene.hotspots.length >= 2 && scene.hotspots.length <= 4);
      assert.ok(scene.camera.startScale >= 0.95 && scene.camera.startScale <= 1.25);
      assert.ok(scene.camera.endScale >= 0.95 && scene.camera.endScale <= 1.25);
      assert.ok(scene.camera.focalX >= 0 && scene.camera.focalX <= 100);
      assert.ok(scene.camera.focalY >= 0 && scene.camera.focalY <= 100);
    }
  }
});

test("allStories_phraseTimings_areMonotonicWithinSceneDuration", () => {
  // Arrange: load catalog
  const catalog = readJson<StoryCatalog>("stories/catalog.json");

  // Act + Assert: every scene phrase is non-empty, monotonic, non-overlapping, and within duration_ms
  for (const item of catalog.stories) {
    const story = readJson<StoryDef>(`stories/${item.id}.json`);
    for (const scene of story.scenes) {
      assert.ok(scene.phrases.length > 0, `${item.id}/${scene.id}: missing phrases`);
      let prevEnd = 0;
      for (const phrase of scene.phrases) {
        assert.ok(phrase.text.trim().length > 0, `${item.id}/${scene.id}/${phrase.id}: empty text`);
        assert.ok(phrase.startMs >= prevEnd, `${item.id}/${scene.id}/${phrase.id}: overlap or out-of-order`);
        assert.ok(phrase.endMs > phrase.startMs, `${item.id}/${scene.id}/${phrase.id}: endMs <= startMs`);
        assert.ok(phrase.endMs <= scene.duration_ms, `${item.id}/${scene.id}/${phrase.id}: exceeds duration_ms`);
        prevEnd = phrase.endMs;
      }
    }
  }
});

test("storyAssets_allImagesMusicAndNarrationClips_existWithoutOrphansAndMeetSizeBudget", () => {
  // Arrange: collect all files under img/ and audio/ plus catalog, stories, and manifest
  const catalog = readJson<StoryCatalog>("stories/catalog.json");
  const manifest = readJson<ClipManifest>("audio/manifest.json");
  const imgFiles = walkFiles(resolveAssetPath("img"), "img");
  const audioFiles = walkFiles(resolveAssetPath("audio"), "audio").filter((f) => f.endsWith(".mp3"));
  const referencedImages = new Set<string>([hostAvatarPath(".").replace(/^\.\//, "")]);
  const referencedAudio = new Set<string>();

  // Act: mark all images, music tracks, and manifest clips referenced by stories and catalog
  assert.ok(manifest.clips?.[catalog.host_welcome_key], "missing host_welcome_key in manifest");
  for (const [key, rel] of Object.entries(manifest.clips ?? {})) {
    assert.ok(assetExists(rel), `manifest clip ${key} missing file ${rel}`);
    referencedAudio.add(rel);
  }
  for (const item of catalog.stories) {
    assert.ok(manifest.clips?.[item.title_audio_key], `missing title clip ${item.title_audio_key}`);
    referencedImages.add(item.cover_image);
    const story = readJson<StoryDef>(`stories/${item.id}.json`);
    assert.ok(assetExists(story.cover_image), `${item.id}: missing cover_image`);
    assert.ok(assetExists(story.music_track), `${item.id}: missing music_track`);
    assert.ok(manifest.clips?.[story.finale_audio_key], `${item.id}: missing finale_audio_key`);
    referencedAudio.add(story.music_track);
    for (const scene of story.scenes) {
      assert.ok(assetExists(scene.image), `${item.id}/${scene.id}: missing image`);
      assert.ok(manifest.clips?.[scene.audio_key], `${item.id}/${scene.id}: missing audio_key ${scene.audio_key}`);
      referencedImages.add(scene.image);
      if (scene.word_sparkle?.audio_en) {
        assert.ok(manifest.clips?.[scene.word_sparkle.audio_en], `missing ${scene.word_sparkle.audio_en}`);
      }
      const dims = readWebpSize(resolveAssetPath(scene.image));
      assert.ok(dims.width >= 1280 && dims.height >= 720, `${scene.image}: ${dims.width}x${dims.height} < 1280x720`);
    }
  }
  const totalBytes = [...imgFiles, ...audioFiles, "audio/manifest.json"].reduce(
    (sum, rel) => sum + fs.statSync(resolveAssetPath(rel)).size,
    0,
  );

  // Assert: zero orphan images or MP3s and total media stays under 10 MB
  for (const img of imgFiles) assert.ok(referencedImages.has(img), `orphan image on disk: ${img}`);
  for (const mp3 of audioFiles) assert.ok(referencedAudio.has(mp3), `orphan MP3 on disk: ${mp3}`);
  assert.ok(totalBytes <= MAX_MEDIA_BYTES, `media size ${totalBytes} exceeds ${MAX_MEDIA_BYTES}`);
});

test("activePhraseIndex_acrossPlaybackTimeline_highlightsExactPhrase", () => {
  // Arrange: load tara_monsoon scene 2 with 3 phrases
  const story = readJson<StoryDef>("stories/tara_monsoon.json");
  const scene = story.scenes[1];

  // Act + Assert: verify start, mid-phrase, inter-phrase gap, and end timestamps
  assert.equal(activePhraseIndex(scene, 0), 0);
  assert.equal(activePhraseIndex(scene, 2000), 0);
  assert.equal(activePhraseIndex(scene, scene.phrases[0].endMs + 100), 0);
  assert.equal(activePhraseIndex(scene, scene.phrases[1].startMs), 1);
  assert.equal(activePhraseIndex(scene, scene.phrases[1].endMs - 1), 1);
  assert.equal(activePhraseIndex(scene, scene.phrases[2].startMs + 50), 2);
  assert.equal(activePhraseIndex(scene, scene.duration_ms + 500), 2);
});

test("theaterSession_navigationPauseAutoAdvanceAndHotspots_transitionDeterministically", () => {
  // Arrange: create session on tara_monsoon and load catalog
  const catalog = readJson<StoryCatalog>("stories/catalog.json");
  const story = readJson<StoryDef>("stories/tara_monsoon.json");
  let state = createSession(story);

  // Act: test navigation clamping, pause/play, toggles, hotspot deduplication, count group, and finale
  state = prevScene(state);
  assert.equal(state.sceneIndex, 0);
  state = goToScene(state, 3);
  assert.equal(state.sceneIndex, 3);
  const rapids = story.scenes[3];
  state = recordHotspotDiscovery(state, rapids.id, "stone_1");
  state = recordHotspotDiscovery(state, rapids.id, "stone_1");
  assert.equal(discoveredHotspotCount(state), 1);
  assert.equal(isCountGroupComplete(state, rapids, "stones"), false);
  state = recordHotspotDiscovery(state, rapids.id, "stone_2");
  state = recordHotspotDiscovery(state, rapids.id, "stone_3");
  assert.equal(isCountGroupComplete(state, rapids, "stones"), true);
  assert.equal(totalHotspotCount(story), 18);
  state = setPlaying(state, false);
  assert.equal(state.phase, "paused");
  state = toggleAutoAdvance(toggleCaptions(state));
  assert.equal(state.autoAdvance, false);
  assert.equal(state.showCaptions, false);
  state = goToScene(state, 5);
  state = nextScene(state);

  // Assert: finale reached, setPlaying stays on finale, and nextStoryId cycles cleanly
  assert.equal(state.phase, "finale");
  assert.equal(setPlaying(state, true).phase, "finale");
  assert.equal(nextStoryId(catalog, "tara_monsoon"), "bram_kite");
  assert.equal(nextStoryId(catalog, "mochi_bakery"), "tara_monsoon");
});
