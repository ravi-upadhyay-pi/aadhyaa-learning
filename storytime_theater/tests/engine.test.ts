import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import type { ClipManifest } from "@aadhyaa/core";
import {
  MIN_SCENE_COUNT,
  RESPONSIVE_WIDTHS,
  activeWordCue,
  createSession,
  discoveredHotspotCount,
  enterChoicePhase,
  goToScene,
  goToSceneId,
  hostAvatarPath,
  nextScene,
  nextStoryId,
  pickResponsiveWidth,
  prevScene,
  projectHotspot,
  recordHotspotDiscovery,
  resolveSceneAudio,
  resolveWordPlacement,
  resolveWordVariant,
  resolveWordWindows,
  responsiveImageRel,
  responsiveSrcSet,
  setPlaying,
  toggleAutoAdvance,
  validateStory,
} from "../model/engine";
import type { StoryCatalog, StoryDef } from "../model/types";

const STATIC_ROOT = path.dirname(new URL(import.meta.url).pathname);
const MAX_MEDIA_BYTES = 45 * 1024 * 1024;

function resolveAssetPath(relative: string): string {
  const clean = relative.replace(/^\.\//, "");
  for (const candidate of [
    path.join(STATIC_ROOT, clean),
    path.join(STATIC_ROOT, "storytime_theater", clean),
  ]) {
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
    return {
      width: 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)),
      height: 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)),
    };
  }
  if (chunk === "VP8 ") {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === "VP8L") {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  throw new Error(`${filePath}: unsupported WebP chunk ${chunk}`);
}

function cloneRamStory(): StoryDef {
  return structuredClone(readJson<StoryDef>("stories/ram_hanuman.json"));
}

test("catalog_allStories_meetV4SchemaAndHaveAtLeast50ScenesAndResponsiveCovers", () => {
  // Arrange: load v4 catalog
  const catalog = readJson<StoryCatalog>("stories/catalog.json");

  // Act & Assert: every story has >= 50 scenes and all responsive cover tiers exist
  assert.equal(catalog.schema_version, 4);
  assert.ok(catalog.stories.length >= 4, `expected >= 4 stories, got ${catalog.stories.length}`);
  assert.ok(assetExists(hostAvatarPath(".")), "missing clean-matted Barnaby avatar");
  for (const item of catalog.stories) {
    assert.ok(item.title.trim().length > 0, `${item.id}: missing title`);
    assert.ok(item.scene_count >= MIN_SCENE_COUNT, `${item.id}: scene_count ${item.scene_count} < ${MIN_SCENE_COUNT}`);
    for (const width of RESPONSIVE_WIDTHS) {
      const rel = responsiveImageRel(item.cover_base, width);
      assert.ok(assetExists(rel), `${item.id}: missing cover tier ${rel}`);
      const dims = readWebpSize(resolveAssetPath(rel));
      assert.equal(dims.width, width, `${rel}: expected width ${width}, got ${dims.width}`);
    }
  }
});

test("allStories_everyScene_passesSchemaCameraWordTimingChoiceAndHotspotValidation", () => {
  // Arrange: load catalog and all story definitions
  const catalog = readJson<StoryCatalog>("stories/catalog.json");
  const stories = catalog.stories.map((item) => readJson<StoryDef>(`stories/${item.id}.json`));

  // Act: run validateStory on each story
  const results = stories.map((story) => ({ id: story.id, errors: validateStory(story), count: story.scenes.length }));

  // Assert: zero errors and >= 50 scenes per story with matching catalog scene_count
  for (let i = 0; i < results.length; i++) {
    assert.deepEqual(results[i].errors, [], `validation failed for ${results[i].id}`);
    assert.equal(results[i].count, catalog.stories[i].scene_count, `${results[i].id}: scene_count mismatch`);
    assert.ok(results[i].count >= MIN_SCENE_COUNT, `${results[i].id}: < ${MIN_SCENE_COUNT} scenes`);
  }
});

test("storyAssets_allResponsiveTiersSpritesMusicAndAudioClips_existWithoutOrphans", () => {
  // Arrange: walk img/ and audio/ on disk
  const catalog = readJson<StoryCatalog>("stories/catalog.json");
  const manifest = readJson<ClipManifest>("audio/manifest.json");
  const imgFiles = walkFiles(resolveAssetPath("img"), "img");
  const audioFiles = [
    ...walkFiles(resolveAssetPath("audio"), "audio"),
    ...(assetExists("audio_kn") ? walkFiles(resolveAssetPath("audio_kn"), "audio_kn") : []),
  ].filter((f) => f.endsWith(".mp3"));
  const referencedImages = new Set<string>([hostAvatarPath(".").replace(/^\.\//, "")]);
  const referencedAudio = new Set<string>();

  // Act: record every asset referenced by catalog, manifest, and stories
  assert.ok(manifest.clips?.[catalog.host_welcome_key], "missing host_welcome_key in manifest");
  for (const [key, rel] of Object.entries(manifest.clips ?? {})) {
    assert.ok(assetExists(rel), `manifest clip ${key} missing file ${rel}`);
    referencedAudio.add(rel);
  }
  for (const item of catalog.stories) {
    referencedImages.add(item.cover_image);
    for (const w of RESPONSIVE_WIDTHS) referencedImages.add(responsiveImageRel(item.cover_base, w));
    const story = readJson<StoryDef>(`stories/${item.id}.json`);
    assert.ok(assetExists(story.music_track), `${item.id}: missing music_track ${story.music_track}`);
    assert.ok(manifest.clips?.[story.finale_audio_key], `${item.id}: missing finale_audio_key`);
    referencedAudio.add(story.music_track);
    for (const scene of story.scenes) {
      assert.ok(manifest.clips?.[scene.audio_key], `${item.id}/${scene.id}: missing audio_key ${scene.audio_key}`);
      if (scene.audio_kn) {
        assert.ok(manifest.clips?.[scene.audio_kn], `${item.id}/${scene.id}: missing audio_kn ${scene.audio_kn}`);
        assert.ok((scene.duration_ms_kn ?? 0) > 0, `${item.id}/${scene.id}: audio_kn requires duration_ms_kn`);
      }
      for (const w of RESPONSIVE_WIDTHS) {
        const bgRel = responsiveImageRel(scene.bg, w);
        assert.ok(assetExists(bgRel), `${item.id}/${scene.id}: missing ${bgRel}`);
        referencedImages.add(bgRel);
      }
      for (const actor of scene.actors ?? []) {
        assert.ok(assetExists(actor.sprite), `${item.id}/${scene.id}: missing sprite ${actor.sprite}`);
        referencedImages.add(actor.sprite);
        for (const frame of actor.frames ?? []) {
          assert.ok(assetExists(frame.sprite), `${item.id}/${scene.id}: missing frame sprite ${frame.sprite}`);
          referencedImages.add(frame.sprite);
        }
      }
      for (const cue of scene.words) {
        if (cue.audioKey) assert.ok(manifest.clips?.[cue.audioKey], `missing word audioKey ${cue.audioKey}`);
      }
    }
  }
  const totalBytes = [...imgFiles, ...audioFiles, "audio/manifest.json"].reduce(
    (sum, rel) => sum + fs.statSync(resolveAssetPath(rel)).size,
    0,
  );

  // Assert: zero orphan images or MP3s and total media stays well within size budget
  for (const img of imgFiles) assert.ok(referencedImages.has(img), `orphan image on disk: ${img}`);
  for (const mp3 of audioFiles) assert.ok(referencedAudio.has(mp3), `orphan MP3 on disk: ${mp3}`);
  assert.ok(totalBytes <= MAX_MEDIA_BYTES, `media size ${totalBytes} exceeds ${MAX_MEDIA_BYTES}`);
});

test("responsiveWidth_viewportAndDpr_selectsAppropriateTierAndSrcSet", () => {
  // Arrange & Act: pick tiers for phone 1x/2x, iPad portrait 2x, desktop 1x/2x
  const phone1x = pickResponsiveWidth(390, 1);
  const phone2x = pickResponsiveWidth(390, 2);
  const ipad2x = pickResponsiveWidth(768, 2);
  const desktop2x = pickResponsiveWidth(1440, 2);
  const srcset = responsiveSrcSet("img/bg/ram_forest", "./stories");

  // Assert: exact smallest sufficient width tier
  assert.equal(phone1x, 800);
  assert.equal(phone2x, 800);
  assert.equal(ipad2x, 1600);
  assert.equal(desktop2x, 2400);
  assert.ok(srcset.includes("./stories/img/bg/ram_forest_800w.webp 800w"));
  assert.ok(srcset.includes("./stories/img/bg/ram_forest_1600w.webp 1600w"));
  assert.ok(srcset.includes("./stories/img/bg/ram_forest_2400w.webp 2400w"));
});

test("activeWordCue_shortAndAdjacentCues_extendsHoldAndAvoidsEarlyFlash", () => {
  // Arrange: grab a single-cue CVC scene and construct a tight adjacent pair (960ms apart)
  const story = cloneRamStory();
  const baseScene = story.scenes.find((s) => s.words.some((w) => w.mode === "cvc"))!;
  const single = {
    ...baseScene,
    words: [{ word: "hop", startMs: 500, endMs: 900, mode: "cvc" as const, anchor: { kind: "sky" as const } }],
  };
  const pair = {
    ...baseScene,
    words: [
      { word: "big", startMs: 1000, endMs: 1920, mode: "sight" as const, anchor: { kind: "sky" as const } },
      { word: "box", startMs: 1960, endMs: 2880, mode: "sight" as const, anchor: { kind: "sky" as const } },
    ],
  };

  // Act: sample single cue before start, past raw endMs, past min hold, with holdLast, and resolve pair windows
  const before = activeWordCue(single, "cvc", 499);
  const stillHeld = activeWordCue(single, "cvc", 1500);
  const afterHold = activeWordCue(single, "cvc", 3700);
  const heldAtEnd = activeWordCue(single, "cvc", 6000, true);
  const off = activeWordCue(single, "off", 1500);
  const windows = resolveWordWindows(pair, "sight");

  // Assert: short CVC cue stays readable for 3200ms, holdLast keeps it on screen, and adjacent sight cues keep >=1800ms spacing
  assert.equal(before, null);
  assert.equal(stillHeld?.word, "hop");
  assert.equal(afterHold, null);
  assert.equal(heldAtEnd?.word, "hop");
  assert.equal(off, null);
  assert.equal(windows.length, 2);
  assert.ok(windows[1].startMs - windows[0].startMs >= 1800);
  assert.ok(windows[0].endMs < windows[1].startMs);
});

test("validateStory_cameraEdgeBleedAndTooFewScenes_returnErrors", () => {
  // Arrange: clone story, induce edge bleed, and truncate below 50 scenes
  const story = cloneRamStory();
  story.scenes[0].camera = { ...story.scenes[0].camera, startScale: 1.02, startX: -2, focalX: 50 };
  story.scenes = story.scenes.slice(0, 10);

  // Act: validate story
  const errors = validateStory(story);

  // Assert: both errors reported
  assert.ok(errors.some((err) => err.includes("bleeds edge")), `expected edge bleed error, got ${errors}`);
  assert.ok(errors.some((err) => err.includes(`>= ${MIN_SCENE_COUNT}`)), `expected scene count error, got ${errors}`);
});

test("theaterSession_branchingChoiceAndHistory_navigatesDeterministically", () => {
  // Arrange: locate first choice scene in ram_hanuman
  const catalog = readJson<StoryCatalog>("stories/catalog.json");
  const story = cloneRamStory();
  const choiceIdx = story.scenes.findIndex((s) => (s.choices?.length ?? 0) >= 2);
  assert.ok(choiceIdx >= 0, "expected at least one choice scene");
  const choiceScene = story.scenes[choiceIdx];
  const riskChoice = choiceScene.choices!.find((c) => c.tone === "risk")!;

  // Act: enter choice phase, pick risk branch, then go back via prevScene history
  let state = createSession(story);
  state = goToScene(state, choiceIdx);
  state = enterChoicePhase(state);
  const inChoice = state.phase;
  state = goToSceneId(state, riskChoice.nextSceneId);
  const riskId = story.scenes[state.sceneIndex].id;
  state = prevScene(state);
  const backIdx = state.sceneIndex;
  state = recordHotspotDiscovery(state, choiceScene.id, "h1");
  state = toggleAutoAdvance(setPlaying(state, false));
  const atFinale = nextScene(goToScene(state, story.scenes.length - 1));

  // Assert: deterministic branch transitions, history rewind, and finale reachability
  assert.equal(inChoice, "choice");
  assert.equal(riskId, riskChoice.nextSceneId);
  assert.equal(backIdx, choiceIdx);
  assert.equal(discoveredHotspotCount(state), 1);
  assert.equal(state.phase, "paused");
  assert.equal(state.autoAdvance, false);
  assert.equal(atFinale.phase, "finale");
  assert.equal(nextStoryId(catalog, catalog.stories[catalog.stories.length - 1].id), catalog.stories[0].id);
});

test("projectHotspot_desktopTabletMobileViewports_mapsCoordsAndClipsOffscreen", () => {
  // Arrange & Act
  const desktop = projectHotspot(50, 50, 1280, 800, 50, 50);
  const clipped = projectHotspot(99, 50, 1024, 768, 0, 50);

  // Assert
  assert.ok(Math.abs(desktop.left - 640) < 0.5 && Math.abs(desktop.top - 400) < 0.5);
  assert.equal(clipped.visible, false);
});

test("optionE_variantRoutingAndPlacement_handlesAllModesAndTiers", () => {
  // Arrange: load ram_hanuman s4 (contains speaker Kannada cue BA!) and s38 (SFX burst)
  const story = cloneRamStory();
  const s4 = story.scenes.find((s) => s.id === "s4")!;
  const s38 = story.scenes.find((s) => s.id === "s38")!;
  const knCue = s4.words.find((w) => w.mode === "kannada")!;
  const sfxCue = s38.words.find((w) => w.isSfx)!;

  // Act: resolve variants, placements, and Kannada audio override
  const knVariant = resolveWordVariant(knCue);
  const sfxVariant = resolveWordVariant(sfxCue);
  const cvcVariant = resolveWordVariant({ word: "sun", startMs: 0, endMs: 1100, mode: "cvc" });
  const sightVariant = resolveWordVariant({ word: "brave", startMs: 0, endMs: 1100, mode: "sight" });
  const speakerPos = resolveWordPlacement(s4, knCue, 100);
  const skyPos = resolveWordPlacement(s38, { word: "bright", startMs: 0, endMs: 1100, mode: "sight" }, 100);
  const audioEn = resolveSceneAudio(s4, "sight");
  const audioKn = resolveSceneAudio(s4, "kannada");

  // Assert: exact Option E routing, tier placement, and spoken-Kannada audio switch
  assert.equal(knVariant, "bubble");
  assert.equal(sfxVariant, "burst");
  assert.equal(cvcVariant, "tiles");
  assert.equal(sightVariant, "sticker");
  assert.equal(speakerPos.tier, 1);
  assert.ok(speakerPos.tailDir === "left" || speakerPos.tailDir === "center" || speakerPos.tailDir === "right");
  assert.equal(skyPos.tier, 3);
  assert.equal(audioEn.isKannada, false);
  assert.equal(audioKn.isKannada, true);
  assert.equal(audioKn.audioKey, s4.audio_kn);
});
