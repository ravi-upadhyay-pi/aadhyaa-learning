import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  advanceSession,
  backdropAssetPath,
  completeRewind,
  createSession,
  pickChoice,
  propAssetPath,
  puppetAssetPath,
  puppetImageByName,
  storyProgress,
  validateStory,
} from "../model/engine";
import type { StoryCatalog, StoryDef } from "../model/types";

const STATIC_ROOT = path.dirname(new URL(import.meta.url).pathname);

function resolveAssetDir(relative: string): string {
  const candidates = [
    path.join(STATIC_ROOT, relative),
    path.join(STATIC_ROOT, "storytime_theater", relative),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  throw new Error(`Missing test asset directory ${relative} under ${STATIC_ROOT}`);
}

function readJson<T>(relative: string): T {
  const candidates = [
    path.join(STATIC_ROOT, relative),
    path.join(STATIC_ROOT, "storytime_theater", relative),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, "utf8")) as T;
    }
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

function advanceToPause(story: StoryDef, targetPauseId: string) {
  let session = createSession(story);
  for (let steps = 0; steps < 40 && session.nodeId !== targetPauseId; steps++) {
    if (session.phase === "pause") {
      const node = story.nodes[session.nodeId];
      assert.equal(node.kind, "pause");
      const wise = node.choices.find((c) => c.outcome === "wise")!;
      session = pickChoice(session, wise.id)!.session;
    } else {
      session = advanceSession(session);
    }
  }
  return session;
}

test("catalog_allEightStoriesAndAssets_passGraphValidationAndExistOnDisk", () => {
  // Arrange: load catalog and inspect backdrop/prop directories
  const catalog = readJson<StoryCatalog>("stories/catalog.json");
  const bgFiles = fs.readdirSync(resolveAssetDir("img/bg")).filter((f) => f.endsWith(".webp"));
  const propFiles = fs.readdirSync(resolveAssetDir("img/props")).filter((f) => f.endsWith(".webp"));

  // Assert: exact counts of 8 stories, 10 backdrops, 16 props, and prop reactions
  assert.equal(catalog.stories.length, 8);
  assert.equal(bgFiles.length, 10);
  assert.equal(propFiles.length, 16);
  assert.ok(assetExists(puppetImageByName(catalog.host)));
  for (const propFile of propFiles) {
    const propId = propFile.replace(/\.webp$/, "");
    assert.ok(catalog.prop_reactions?.[propId], `missing prop_reactions entry for ${propId}`);
  }

  // Act + Assert: validate every story graph and referenced asset
  const usedBackdrops = new Set<string>();
  const usedProps = new Set<string>();
  for (const item of catalog.stories) {
    assert.ok(assetExists(backdropAssetPath(item.backdrop)), `missing ${item.backdrop}`);
    assert.ok(assetExists(puppetImageByName(item.hero_puppet)), `missing ${item.hero_puppet}`);
    assert.ok(assetExists(puppetImageByName(item.co_puppet)), `missing ${item.co_puppet}`);
    assert.ok(assetExists(propAssetPath(item.prop_icon)), `missing ${item.prop_icon}`);

    const story = readJson<StoryDef>(`stories/${item.id}.json`);
    assert.deepEqual(validateStory(story), [], `graph errors in ${item.id}`);

    for (const bg of story.preload.backdrops) {
      usedBackdrops.add(bg);
      assert.ok(assetExists(backdropAssetPath(bg)), `${item.id}: missing ${bg}`);
    }
    for (const puppet of story.preload.puppets) {
      assert.ok(assetExists(puppetImageByName(puppet)), `${item.id}: missing ${puppet}`);
    }
    for (const prop of story.preload.props) {
      usedProps.add(prop);
      assert.ok(assetExists(propAssetPath(prop)), `${item.id}: missing ${prop}`);
    }
    for (const node of Object.values(story.nodes)) {
      if (node.kind === "beat") {
        if (node.backdrop) {
          assert.ok(assetExists(backdropAssetPath(node.backdrop)), `${item.id}: missing ${node.backdrop}`);
        }
        for (const puppet of node.stage.puppets) {
          assert.ok(assetExists(puppetAssetPath(puppet)), `${item.id}: missing puppet ${puppet.id}`);
        }
        for (const prop of node.stage.props ?? []) {
          assert.ok(assetExists(propAssetPath(prop.id)), `${item.id}: missing prop ${prop.id}`);
        }
      } else if (node.kind === "pause") {
        for (const choice of node.choices) {
          if (choice.art.puppet) {
            assert.ok(assetExists(puppetImageByName(choice.art.puppet)), `${item.id}: missing ${choice.art.puppet}`);
          }
          if (choice.art.prop) {
            assert.ok(assetExists(propAssetPath(choice.art.prop)), `${item.id}: missing ${choice.art.prop}`);
          }
        }
      }
    }
  }
  assert.equal(usedBackdrops.size, 10, "expected all 10 backdrops referenced across stories");
  assert.equal(usedProps.size, 16, "expected all 16 props referenced across stories");
});

test("audioManifest_allEntries_referenceExistingMp3Clips", () => {
  // Arrange + Act: load audio manifest
  const manifest = readJson<{ clips: Record<string, string>; textClips?: Record<string, string> }>(
    "audio/manifest.json",
  );

  // Assert: all declared clips and textClips reference existing MP3 files on disk
  assert.ok(Object.keys(manifest.clips).length >= 1);
  assert.equal(manifest.clips["words/word_tiger_en"], "audio/words/word_tiger_en.mp3");
  for (const [key, rel] of Object.entries(manifest.clips)) {
    assert.ok(assetExists(rel), `manifest clip ${key} missing file ${rel}`);
  }
  for (const [key, rel] of Object.entries(manifest.textClips ?? {})) {
    assert.ok(assetExists(rel), `manifest textClip ${key} missing file ${rel}`);
  }
});

test("miloTiger_twoBeatUhOhChain_rewindsAndRestoresBackdropAtmosphereAndStage", () => {
  // Arrange: advance milo_tiger to p4_decide
  const story = readJson<StoryDef>("stories/milo_tiger.json");
  const session = advanceToPause(story, "p4_decide");
  assert.equal(session.nodeId, "p4_decide");
  assert.equal(session.phase, "pause");
  const backdropBefore = session.backdrop;
  const atmosphereBefore = session.atmosphere;
  const puppetsBefore = session.puppets;
  const propsBefore = session.props;
  const progressAtPause = storyProgress(session);

  // Act: walk blame_bird -> s4_uhoh_fib_1 -> s4_uhoh_fib_2 -> rewind -> completeRewind
  const uhoh1 = pickChoice(session, "blame_bird")!.session;
  const progressUhoh1 = storyProgress(uhoh1);
  const uhoh2 = advanceSession(uhoh1);
  const progressUhoh2 = storyProgress(uhoh2);
  const crank = advanceSession(uhoh2);
  const restored = completeRewind(crank);

  // Assert: multi-beat uhoh stays in uhoh phase, excludes _uhoh_ from progress, and restores snapshot
  assert.equal(uhoh1.phase, "uhoh");
  assert.equal(uhoh1.nodeId, "s4_uhoh_fib_1");
  assert.equal(uhoh2.phase, "uhoh");
  assert.equal(uhoh2.nodeId, "s4_uhoh_fib_2");
  assert.deepEqual(progressUhoh1, progressAtPause);
  assert.deepEqual(progressUhoh2, progressAtPause);
  assert.equal(crank.phase, "rewind");
  assert.equal(restored.phase, "pause");
  assert.equal(restored.nodeId, "p4_decide");
  assert.equal(restored.backdrop, backdropBefore);
  assert.equal(restored.atmosphere, atmosphereBefore);
  assert.deepEqual(restored.puppets, puppetsBefore);
  assert.deepEqual(restored.props, propsBefore);
  assert.deepEqual(restored.triedByPause["p4_decide"], ["blame_bird"]);

  // Act + Assert: tell_truth finishes at curtain_call
  let finish = pickChoice(restored, "tell_truth")!.session;
  for (let steps = 0; steps < 10 && finish.phase !== "curtain_call"; steps++) {
    finish = advanceSession(finish);
  }
  assert.equal(finish.phase, "curtain_call");
});

test("completeRewind_afterBackdropAndAtmosphereChangeInUhOh_restoresPrePauseSnapshot", () => {
  // Arrange: kiki_brave_no p3_decide (bg_treehouse, petals) -> join_dare shifts to (bg_park, sunbeams)
  const story = readJson<StoryDef>("stories/kiki_brave_no.json");
  const pauseSession = advanceToPause(story, "p3_decide");
  assert.equal(pauseSession.backdrop, "bg_treehouse");
  assert.equal(pauseSession.atmosphere, "petals");

  // Act: step through both uh-oh beats into rewind and restore
  const uhoh1 = pickChoice(pauseSession, "join_dare")!.session;
  const uhoh2 = advanceSession(uhoh1);
  assert.equal(uhoh2.backdrop, "bg_park");
  assert.equal(uhoh2.atmosphere, "sunbeams");
  const crank = advanceSession(uhoh2);
  const restored = completeRewind(crank);

  // Assert: pre-pause backdrop and atmosphere are restored cleanly
  assert.equal(restored.phase, "pause");
  assert.equal(restored.backdrop, "bg_treehouse");
  assert.equal(restored.atmosphere, "petals");
});
