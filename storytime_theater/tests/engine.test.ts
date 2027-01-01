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
  projectHotspot,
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

function cloneTaraStory(): StoryDef {
  return structuredClone(readJson<StoryDef>("stories/tara_monsoon.json"));
}

test("catalog_allFourFlagshipStories_haveDistinctArtStylesValidMetadataAndExistingCovers", () => {
  // Arrange: load v3 catalog
  const catalog = readJson<StoryCatalog>("stories/catalog.json");
  const artStyles = new Set<string>();

  // Act: inspect every catalog story cover and metadata field
  const dimsByStory = catalog.stories.map((item) => {
    artStyles.add(item.art_style);
    const coverPath = resolveAssetPath(item.cover_image);
    return { item, bytes: fs.statSync(coverPath).size, dims: readWebpSize(coverPath) };
  });

  // Assert: 4 distinct art styles, host avatar present, covers sized >= 1280x720
  assert.equal(catalog.schema_version, 3);
  assert.equal(catalog.stories.length, 4);
  assert.ok(assetExists(hostAvatarPath(".")), "missing clean-matted Barnaby avatar");
  for (const { item, bytes, dims } of dimsByStory) {
    assert.ok(item.title.trim().length > 0, `${item.id}: missing title`);
    assert.ok(item.art_style_label.trim().length > 0, `${item.id}: missing art_style_label`);
    assert.ok(item.duration_label.trim().length > 0, `${item.id}: missing duration_label`);
    assert.equal(item.scene_count, 6, `${item.id}: expected 6 scenes`);
    assert.ok(bytes <= MAX_COVER_BYTES, `${item.id}: cover ${bytes} bytes exceeds ${MAX_COVER_BYTES}`);
    assert.ok(dims.width >= 1280 && dims.height >= 720, `${item.id}: cover ${dims.width}x${dims.height} too small`);
  }
  assert.equal(artStyles.size, 4, "expected 4 distinct art styles across flagship stories");
});

test("allStories_everyScene_passesSchemaCameraNoEdgeBleedAndHotspotBoundsValidation", () => {
  // Arrange: load catalog and all 4 flagship story definitions
  const catalog = readJson<StoryCatalog>("stories/catalog.json");
  const stories = catalog.stories.map((item) => readJson<StoryDef>(`stories/${item.id}.json`));

  // Act: run validateStory on every story
  const results = stories.map((story) => ({ id: story.id, errors: validateStory(story) }));

  // Assert: zero validation errors across all 24 scenes
  for (const result of results) {
    assert.deepEqual(result.errors, [], `validation failed for ${result.id}`);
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

test("validateStory_cameraEdgeBleed_returnsError", () => {
  // Arrange: clone valid story and push camera translation past scaled edge margin
  const story = cloneTaraStory();
  story.scenes[0].camera = {
    ...story.scenes[0].camera,
    startScale: 1.02,
    startX: -2,
    focalX: 50,
  };

  // Act: validate story
  const errors = validateStory(story);

  // Assert: camera edge bleed flagged
  assert.ok(errors.some((err) => err.includes("bleeds edge")), `expected edge bleed error, got ${errors}`);
});

test("validateStory_overlappingHotspots_returnsError", () => {
  // Arrange: place two hotspots closer than minimum separation
  const story = cloneTaraStory();
  story.scenes[0].hotspots[1] = {
    ...story.scenes[0].hotspots[1],
    x: story.scenes[0].hotspots[0].x + 3,
    y: story.scenes[0].hotspots[0].y + 2,
  };

  // Act: validate story
  const errors = validateStory(story);

  // Assert: proximity error reported
  assert.ok(errors.some((err) => err.includes("too close")), `expected too close error, got ${errors}`);
});

test("validateStory_outOfBoundsHotspot_returnsError", () => {
  // Arrange: move hotspot above safe upper margin
  const story = cloneTaraStory();
  story.scenes[0].hotspots[0] = { ...story.scenes[0].hotspots[0], y: 5 };

  // Act: validate story
  const errors = validateStory(story);

  // Assert: safe bounds violation reported
  assert.ok(errors.some((err) => err.includes("out of safe bounds")), `expected bounds error, got ${errors}`);
});

test("validateStory_nonMonotonicPhraseTimings_returnsError", () => {
  // Arrange: overlap phrase 2 start before phrase 1 end
  const story = cloneTaraStory();
  story.scenes[0].phrases[1] = {
    ...story.scenes[0].phrases[1],
    startMs: story.scenes[0].phrases[0].endMs - 250,
  };

  // Act: validate story
  const errors = validateStory(story);

  // Assert: overlap timing error reported
  assert.ok(errors.some((err) => err.includes("overlaps prior phrase")), `expected overlap error, got ${errors}`);
});

test("projectHotspot_desktopTabletMobileViewports_mapsCoordsAndClipsOffscreen", () => {
  // Arrange: pick image-space point at right edge (99%, 50%) and center (50%, 50%)
  const desktop = projectHotspot(50, 50, 1280, 800, 50, 50);
  const tablet = projectHotspot(50, 50, 1024, 768, 54, 50);
  const mobile = projectHotspot(50, 50, 390, Math.round((390 * 9) / 16), 50, 50);

  // Act: project clipped edge point on tablet 4:3 and zero-size fallback
  const clipped = projectHotspot(99, 50, 1024, 768, 0, 50);
  const fallback = projectHotspot(33, 66, 0, 0, 50, 50);

  // Assert: exact cover projection and edge clipping match viewport geometry
  assert.ok(Math.abs(desktop.left - 640) < 0.5 && Math.abs(desktop.top - 400) < 0.5);
  assert.ok(tablet.visible && Math.abs(tablet.top - 384) < 0.5);
  assert.ok(tablet.left < 512, `expected focalX=54 to shift center left on 4:3, got ${tablet.left}`);
  assert.ok(mobile.visible && Math.abs(mobile.leftPct - 50) < 0.5 && Math.abs(mobile.topPct - 50) < 0.5);
  assert.equal(clipped.visible, false);
  assert.equal(fallback.visible, true);
  assert.equal(fallback.leftPct, 33);
  assert.equal(fallback.topPct, 66);
});

test("activePhraseIndex_acrossPlaybackTimeline_highlightsExactPhrase", () => {
  // Arrange: load tara_monsoon scene 2 with 3 phrases
  const scene = cloneTaraStory().scenes[1];

  // Act: sample start, mid, gap, transitions, and end timestamps
  const samples = [
    activePhraseIndex(scene, 0),
    activePhraseIndex(scene, 2000),
    activePhraseIndex(scene, scene.phrases[0].endMs + 100),
    activePhraseIndex(scene, scene.phrases[1].startMs),
    activePhraseIndex(scene, scene.phrases[1].endMs - 1),
    activePhraseIndex(scene, scene.phrases[2].startMs + 50),
    activePhraseIndex(scene, scene.duration_ms + 500),
  ];

  // Assert: each timestamp maps cleanly to its expected phrase index
  assert.deepEqual(samples, [0, 0, 0, 1, 1, 2, 2]);
});

test("theaterSession_navigationPauseAutoAdvanceAndHotspots_transitionDeterministically", () => {
  // Arrange: create session on tara_monsoon and load catalog
  const catalog = readJson<StoryCatalog>("stories/catalog.json");
  const story = cloneTaraStory();
  let state = createSession(story);

  // Act: exercise nav clamping, hotspot dedupe, count group, toggles, and finale transition
  state = prevScene(state);
  const clampedStart = state.sceneIndex;
  state = goToScene(state, 3);
  const rapids = story.scenes[3];
  state = recordHotspotDiscovery(state, rapids.id, "stone_1");
  state = recordHotspotDiscovery(state, rapids.id, "stone_1");
  const afterOne = { count: discoveredHotspotCount(state), done: isCountGroupComplete(state, rapids, "stones") };
  state = recordHotspotDiscovery(state, rapids.id, "stone_2");
  state = recordHotspotDiscovery(state, rapids.id, "stone_3");
  const afterAll = isCountGroupComplete(state, rapids, "stones");
  state = toggleAutoAdvance(toggleCaptions(setPlaying(state, false)));
  const pausedToggles = { phase: state.phase, auto: state.autoAdvance, captions: state.showCaptions };
  state = nextScene(goToScene(state, 5));

  // Assert: deterministic state transitions and cyclic nextStoryId
  assert.equal(clampedStart, 0);
  assert.deepEqual(afterOne, { count: 1, done: false });
  assert.equal(afterAll, true);
  assert.equal(totalHotspotCount(story), 18);
  assert.deepEqual(pausedToggles, { phase: "paused", auto: false, captions: false });
  assert.equal(state.phase, "finale");
  assert.equal(setPlaying(state, true).phase, "finale");
  assert.equal(nextStoryId(catalog, "tara_monsoon"), "bram_kite");
  assert.equal(nextStoryId(catalog, "mochi_bakery"), "tara_monsoon");
});
