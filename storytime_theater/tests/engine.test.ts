import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ClipBank, type ClipManifest } from "@aadhyaa/core";
import {
  advanceSession,
  backdropAssetPath,
  collectStoryAssets,
  completeRewind,
  createSession,
  pickChoice,
  propAssetPath,
  puppetAssetPath,
  puppetImageByName,
  storyProgress,
  validateStory,
} from "../model/engine";
import {
  defaultTravelFor,
  diffActors,
  diffProps,
  inferClouds,
  inferTimeOfDay,
  travelDurationMs,
  type RenderedActor,
  type RenderedProp,
} from "../model/stageDiff";
import type { CloudMood, StoryCatalog, StoryDef, TimeOfDay } from "../model/types";

const STATIC_ROOT = path.dirname(new URL(import.meta.url).pathname);
const VALID_TIMES_OF_DAY = new Set<TimeOfDay>([
  "sunrise",
  "morning",
  "afternoon",
  "sunset",
  "twilight",
  "night",
]);
const VALID_CLOUD_MOODS = new Set<CloudMood>(["none", "fluffy", "rain"]);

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
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8")) as T;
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

function listMp3Files(dir: string, prefix: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      results.push(...listMp3Files(path.join(dir, entry.name), rel));
    } else if (entry.name.endsWith(".mp3")) {
      results.push(rel);
    }
  }
  return results;
}

function assertStageCoord(value: number | undefined, label: string): void {
  assert.ok(typeof value === "number", `${label}: missing numeric coordinate`);
  assert.ok(Number.isFinite(value) && value >= 0 && value <= 100, `${label}: out-of-range ${value}`);
}

function advanceToPause(story: StoryDef, targetPauseId: string) {
  let session = createSession(story);
  for (let steps = 0; steps < 40 && session.nodeId !== targetPauseId; steps++) {
    if (session.phase === "pause") {
      const wise = session.node.choices.find((choice) => choice.outcome === "wise")!;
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
  assert.ok(assetExists(puppetImageByName(catalog.host, ".")));
  for (const propFile of propFiles) {
    const propId = propFile.replace(/\.webp$/, "");
    assert.ok(catalog.prop_reactions?.[propId], `missing prop_reactions entry for ${propId}`);
  }

  // Act + Assert: validate every story graph and referenced asset via collectStoryAssets
  const usedBackdrops = new Set<string>();
  const usedProps = new Set<string>();
  for (const item of catalog.stories) {
    assert.ok(assetExists(backdropAssetPath(item.backdrop, ".")), `missing ${item.backdrop}`);
    assert.ok(assetExists(puppetImageByName(item.hero_puppet, ".")), `missing ${item.hero_puppet}`);
    assert.ok(assetExists(puppetImageByName(item.co_puppet, ".")), `missing ${item.co_puppet}`);
    assert.ok(assetExists(propAssetPath(item.prop_icon, ".")), `missing ${item.prop_icon}`);

    const story = readJson<StoryDef>(`stories/${item.id}.json`);
    assert.deepEqual(validateStory(story), [], `graph errors in ${item.id}`);
    const assets = collectStoryAssets(story);
    for (const bg of assets.backdrops) {
      usedBackdrops.add(bg);
      assert.ok(assetExists(backdropAssetPath(bg, ".")), `${item.id}: missing ${bg}`);
    }
    for (const puppet of assets.puppets) {
      assert.ok(assetExists(puppetImageByName(puppet, ".")), `${item.id}: missing ${puppet}`);
    }
    for (const prop of assets.props) {
      usedProps.add(prop);
      assert.ok(assetExists(propAssetPath(prop, ".")), `${item.id}: missing ${prop}`);
    }
    for (const node of Object.values(story.nodes)) {
      if (node.kind === "beat") {
        for (const puppet of node.stage.puppets) {
          assert.ok(assetExists(puppetAssetPath(puppet, ".")), `${item.id}: missing puppet ${puppet.id}`);
        }
      }
    }
  }
  assert.equal(usedBackdrops.size, 10, "expected all 10 backdrops referenced across stories");
  assert.equal(usedProps.size, 16, "expected all 16 props referenced across stories");
});

test("allEightStories_livingStoryboardV2Invariants_haveTwoPausesDistinctChoicesAndValidCues", () => {
  // Arrange: load story catalog
  const catalog = readJson<StoryCatalog>("stories/catalog.json");

  // Act + Assert: verify graph validity, pause cadence, distinct choice art, and beat staging cues
  for (const item of catalog.stories) {
    const story = readJson<StoryDef>(`stories/${item.id}.json`);
    assert.deepEqual(validateStory(story), [], `graph errors in ${item.id}`);
    const pauses = Object.entries(story.nodes).filter(([, node]) => node.kind === "pause");
    assert.equal(pauses.length, 2, `${item.id}: expected exactly 2 pauses, got ${pauses.length}`);
    for (const [pauseId, node] of pauses) {
      if (node.kind !== "pause") continue;
      assert.equal(node.choices.length, 2, `${item.id}/${pauseId}: expected exactly 2 choices`);
      const seenArt = new Set<string>();
      for (const choice of node.choices) {
        assert.ok(
          Boolean(choice.art.puppet || choice.art.prop),
          `${item.id}/${pauseId}/${choice.id}: choice art must include a puppet or prop`,
        );
        const artKey = `${choice.art.puppet ?? ""}|${choice.art.prop ?? ""}`;
        assert.ok(!seenArt.has(artKey), `${item.id}/${pauseId}: duplicate choice art ${artKey}`);
        seenArt.add(artKey);
        if (choice.next) {
          assert.notEqual(
            story.nodes[choice.next]?.kind,
            "pause",
            `${item.id}/${pauseId}/${choice.id}: back-to-back pause ${choice.next}`,
          );
        }
        if (choice.uhoh_node) {
          assert.notEqual(
            story.nodes[choice.uhoh_node]?.kind,
            "pause",
            `${item.id}/${pauseId}/${choice.id}: uhoh_node cannot be a pause`,
          );
        }
      }
    }
    for (const [nodeId, node] of Object.entries(story.nodes)) {
      if (node.kind !== "beat") continue;
      assert.ok(
        node.time_of_day !== undefined && VALID_TIMES_OF_DAY.has(node.time_of_day),
        `${item.id}/${nodeId}: invalid time_of_day ${node.time_of_day}`,
      );
      assert.ok(
        node.clouds !== undefined && VALID_CLOUD_MOODS.has(node.clouds),
        `${item.id}/${nodeId}: invalid clouds ${node.clouds}`,
      );
      for (const puppet of node.stage.puppets) {
        assertStageCoord(puppet.x, `${item.id}/${nodeId}/puppet:${puppet.id}.x`);
        assertStageCoord(puppet.y, `${item.id}/${nodeId}/puppet:${puppet.id}.y`);
      }
      for (const prop of node.stage.props ?? []) {
        assertStageCoord(prop.x, `${item.id}/${nodeId}/prop:${prop.id}.x`);
        assertStageCoord(prop.y, `${item.id}/${nodeId}/prop:${prop.id}.y`);
      }
    }
  }
});

test("audioManifest_allEntries_referenceExistingMp3ClipsWithoutOrphans", () => {
  // Arrange: load audio manifest and scan all MP3 files on disk under audio/
  const manifest = readJson<ClipManifest>("audio/manifest.json");
  const diskMp3s = listMp3Files(resolveAssetDir("audio"), "audio");
  const referenced = new Set<string>();

  // Act + Assert: all manifest entries point to existing MP3s and zero unreferenced MP3s remain
  assert.equal(
    manifest.clips?.["words/word_tiger_en"],
    "audio/baked/milo_tiger/s3_real_alarm_wp_tiger.mp3",
  );
  assert.equal(manifest.clips?.["shared/crank_prompt"], "audio/baked/shared/crank_default.mp3");
  for (const [key, rel] of Object.entries(manifest.clips ?? {})) {
    referenced.add(rel);
    assert.ok(rel.startsWith("audio/") && rel.endsWith(".mp3"), `invalid clip path ${rel}`);
    assert.ok(assetExists(rel), `manifest clip ${key} missing file ${rel}`);
  }
  for (const [key, rel] of Object.entries(manifest.textClips ?? {})) {
    referenced.add(rel);
    assert.ok(rel.startsWith("audio/") && rel.endsWith(".mp3"), `invalid textClip path ${rel}`);
    assert.ok(assetExists(rel), `manifest textClip ${key} missing file ${rel}`);
  }
  for (const file of diskMp3s) {
    assert.ok(referenced.has(file), `orphaned unreferenced MP3 on disk: ${file}`);
  }
});

test("audioManifest_everyCatalogAndStoryLine_resolvesToExistingMp3File", () => {
  // Arrange: load catalog and initialize ClipBank with audio/manifest.json
  const catalog = readJson<StoryCatalog>("stories/catalog.json");
  const manifest = readJson<ClipManifest>("audio/manifest.json");
  const bank = new ClipBank({ manifestUrl: "./audio/manifest.json" });
  bank.setManifest(manifest);
  const assertBaked = (
    lookup: { speaker?: string; text?: string; audioKey?: string },
    label: string,
  ): void => {
    const rel = bank.resolvePath(lookup);
    assert.ok(rel, `missing audio manifest entry for ${label}: ${JSON.stringify(lookup)}`);
    assert.ok(rel.startsWith("audio/") && rel.endsWith(".mp3"), `invalid mp3 path ${rel} for ${label}`);
    assert.ok(assetExists(rel), `missing mp3 on disk ${rel} for ${label}`);
  };

  // Act + Assert: every catalog reaction, spoken title, and story speech line resolves to disk
  assertBaked(
    {
      speaker: "barnaby",
      text: "Welcome to Storytime, Aadhyaa! Tap any storybook adventure to jump right in!",
    },
    "shared/welcome",
  );
  assertBaked({ speaker: "barnaby", audioKey: "shared/crank_prompt" }, "shared/crank_prompt");
  for (const [puppetId, line] of Object.entries(catalog.puppet_reactions)) {
    assertBaked({ speaker: puppetId, text: line }, `catalog.puppet_reactions.${puppetId}`);
  }
  for (const [propId, line] of Object.entries(catalog.prop_reactions ?? {})) {
    assertBaked({ speaker: "barnaby", text: line }, `catalog.prop_reactions.${propId}`);
  }
  for (const item of catalog.stories) {
    assertBaked({ speaker: "barnaby", text: item.spoken_title }, `catalog.${item.id}.spoken_title`);
    const story = readJson<StoryDef>(`stories/${item.id}.json`);
    for (const [nodeId, node] of Object.entries(story.nodes)) {
      if (node.kind === "beat") {
        assertBaked(
          { speaker: node.speaker, text: node.text, audioKey: node.audio_key },
          `${item.id}/${nodeId}`,
        );
        if (node.word_pop) {
          assertBaked(
            { speaker: "barnaby", text: node.word_pop.text, audioKey: node.word_pop.audio_en },
            `${item.id}/${nodeId}/word_pop`,
          );
        }
        if (node.rewind_to) {
          assertBaked(
            node.rewind_prompt
              ? { speaker: "barnaby", text: node.rewind_prompt }
              : { speaker: "barnaby", audioKey: "shared/crank_prompt" },
            `${item.id}/${nodeId}/rewind_prompt`,
          );
        }
      } else if (node.kind === "pause") {
        assertBaked(
          { speaker: "barnaby", text: node.prompt, audioKey: node.audio_key },
          `${item.id}/${nodeId}/prompt`,
        );
        for (const choice of node.choices) {
          assertBaked(
            { speaker: "barnaby", text: choice.spoken },
            `${item.id}/${nodeId}/${choice.id}/spoken`,
          );
          if (choice.reply) {
            assertBaked(
              { speaker: "barnaby", text: choice.reply, audioKey: choice.reply_audio_key },
              `${item.id}/${nodeId}/${choice.id}/reply`,
            );
          }
        }
      } else {
        assertBaked(
          { speaker: "barnaby", text: node.takeaway_rhyme, audioKey: node.audio_key },
          `${item.id}/${nodeId}/curtain_call`,
        );
      }
    }
  }
});

test("miloTiger_twoBeatUhOhChain_rewindsAndRestoresBackdropAtmosphereAndStage", () => {
  // Arrange: advance milo_tiger to p2_decide
  const story = readJson<StoryDef>("stories/milo_tiger.json");
  const session = advanceToPause(story, "p2_decide");
  assert.equal(session.nodeId, "p2_decide");
  assert.equal(session.phase, "pause");
  const backdropBefore = session.backdrop;
  const atmosphereBefore = session.atmosphere;
  const timeOfDayBefore = session.timeOfDay;
  const puppetsBefore = session.puppets;
  const propsBefore = session.props;
  const progressAtPause = storyProgress(session);

  // Act: walk purple_hippo_fib -> s4_uhoh_fib_1 -> s4_uhoh_fib_2 -> rewind -> completeRewind
  const uhoh1 = pickChoice(session, "purple_hippo_fib")!.session;
  const progressUhoh1 = storyProgress(uhoh1);
  const uhoh2 = advanceSession(uhoh1);
  const progressUhoh2 = storyProgress(uhoh2);
  const crank = advanceSession(uhoh2);
  const restored = completeRewind(crank);

  // Assert: multi-beat uhoh stays in uhoh phase, excludes uhoh structurally, and restores snapshot
  assert.equal(uhoh1.phase, "uhoh");
  assert.equal(uhoh1.nodeId, "s4_uhoh_fib_1");
  assert.equal(uhoh2.phase, "uhoh");
  assert.equal(uhoh2.nodeId, "s4_uhoh_fib_2");
  assert.deepEqual(progressUhoh1, progressAtPause);
  assert.deepEqual(progressUhoh2, progressAtPause);
  assert.equal(crank.phase, "rewind");
  assert.equal(restored.phase, "pause");
  assert.equal(restored.nodeId, "p2_decide");
  assert.equal(restored.backdrop, backdropBefore);
  assert.equal(restored.atmosphere, atmosphereBefore);
  assert.equal(restored.timeOfDay, timeOfDayBefore);
  assert.deepEqual(restored.puppets, puppetsBefore);
  assert.deepEqual(restored.props, propsBefore);
  assert.deepEqual(restored.triedByPause["p2_decide"], ["purple_hippo_fib"]);

  // Act + Assert: tell_truth finishes at curtain_call
  let finish = pickChoice(restored, "tell_truth")!.session;
  for (let steps = 0; steps < 10 && finish.phase !== "curtain_call"; steps++) {
    finish = advanceSession(finish);
  }
  assert.equal(finish.phase, "curtain_call");
});

test("completeRewind_afterBackdropAndAtmosphereChangeInUhOh_restoresPrePauseSnapshot", () => {
  // Arrange: kiki_brave_no p2_decide (bg_treehouse, petals) -> join_dare shifts to (bg_park, sunbeams)
  const story = readJson<StoryDef>("stories/kiki_brave_no.json");
  const pauseSession = advanceToPause(story, "p2_decide");
  assert.equal(pauseSession.backdrop, "bg_treehouse");
  assert.equal(pauseSession.atmosphere, "petals");

  // Act: step through both uh-oh beats into rewind and restore
  const uhoh1 = pickChoice(pauseSession, "join_dare")!.session;
  const uhoh2 = advanceSession(uhoh1);
  assert.equal(uhoh2.backdrop, "bg_park");
  assert.equal(uhoh2.atmosphere, "sunbeams");
  const crank = advanceSession(uhoh2);
  const restored = completeRewind(crank);

  // Assert: pre-pause backdrop, atmosphere, and timeOfDay are restored cleanly
  assert.equal(restored.phase, "pause");
  assert.equal(restored.backdrop, "bg_treehouse");
  assert.equal(restored.atmosphere, "petals");
  assert.equal(restored.timeOfDay, pauseSession.timeOfDay);
});

test("diffActors_enteringActors_spawnsOffscreenWithSpeciesDefaultsAndNextFrameTarget", () => {
  // Arrange: empty previous stage and three entering characters (left walk, right swoop, species defaults)
  const prev: Record<string, RenderedActor> = {};

  // Act: diff entering cues
  const diff = diffActors(prev, [
    { id: "kiki", x: 24, y: 0, facing: "left", motion: "wave" },
    { id: "nani", x: 80, y: 36, facing: "left", enter: "swoop_right", motion: "talk_bob" },
    { id: "toto", x: 45, y: 0, motion: "enter_slide_l" },
  ]);

  // Assert: species default gaits, off-screen spawns, next-frame arrival, and resting settle poses
  assert.equal(defaultTravelFor("kiki"), "hop");
  assert.equal(defaultTravelFor("toto"), "waddle");
  assert.equal(defaultTravelFor("nani"), "swoop");
  assert.equal(defaultTravelFor("babu"), "walk");
  assert.deepEqual(diff.ids, ["kiki", "nani", "toto"]);
  assert.equal(diff.immediate.kiki.x, -18);
  assert.equal(diff.immediate.kiki.lifecycle, "entering");
  assert.equal(diff.immediate.kiki.travel, "hop");
  assert.equal(diff.nextFrame.kiki.x, 24);
  assert.equal(diff.nextFrame.kiki.facing, "right");
  assert.equal(diff.immediate.nani.x, 116);
  assert.ok(diff.immediate.nani.y >= 78, "expected swoop spawn high in sky");
  assert.equal(diff.nextFrame.nani.x, 80);
  assert.equal(diff.nextFrame.nani.y, 36);
  assert.equal(diff.immediate.toto.travel, "waddle");
  const settledKiki = diff.settle.find((step) => step.id === "kiki")!.settled;
  assert.equal(diff.immediate.kiki.moveMs, 0);
  assert.equal(settledKiki.lifecycle, "present");
  assert.equal(settledKiki.moving, false);
  assert.equal(settledKiki.moveMs, 360);
  assert.equal(settledKiki.facing, "left");
  assert.equal(settledKiki.motion, "wave");
});

test("diffActors_movingAcrossStage_autoFacesDirectionWithProportionalDuration", () => {
  // Arrange: milo currently resting at x=25 and babu at x=75
  const initial = diffActors({}, [
    { id: "milo", x: 25, y: 0, facing: "left", motion: "idle_breathe" },
    { id: "babu", x: 75, y: 0, facing: "right", motion: "idle_breathe" },
  ]);
  const seated: Record<string, RenderedActor> = {};
  for (const step of initial.settle) seated[step.id] = step.settled;

  // Act: move milo right (25 -> 68) and babu left (75 -> 20)
  const moved = diffActors(seated, [
    { id: "milo", x: 68, y: 0, facing: "left", travel: "hop", motion: "hop_happy" },
    { id: "babu", x: 20, y: 0, facing: "right", motion: "talk_bob" },
  ]);

  // Assert: auto-faces direction of travel while moving, uses clamped distance duration, restores rest facing
  assert.equal(moved.immediate.milo.moving, true);
  assert.equal(moved.immediate.milo.facing, "right");
  assert.equal(moved.immediate.milo.moveMs, travelDurationMs(25, 0, 68, 0));
  assert.equal(moved.immediate.babu.moving, true);
  assert.equal(moved.immediate.babu.facing, "left");
  assert.equal(moved.immediate.babu.moveMs, travelDurationMs(75, 0, 20, 0));
  assert.equal(moved.settle.find((s) => s.id === "milo")!.settled.facing, "left");
  assert.equal(moved.settle.find((s) => s.id === "babu")!.settled.facing, "right");
  assert.equal(travelDurationMs(0, 0, 1, 0), 450);
  assert.equal(travelDurationMs(0, 0, 200, 0), 1400);
});

test("diffActors_exitingAndReentering_keepsMountedUntilPruneAndCancelsOnReenter", () => {
  // Arrange: babu and nani currently seated on stage
  const start = diffActors({}, [
    { id: "babu", x: 22, y: 0, exit: "walk_left", motion: "idle_breathe" },
    { id: "nani", x: 80, y: 32, exit: "swoop_up", travel: "swoop", motion: "wave" },
  ]);
  const seated: Record<string, RenderedActor> = {};
  for (const step of start.settle) seated[step.id] = step.settled;

  // Act: remove both actors -> exiting; then re-enter babu before prune finishes
  const exiting = diffActors(seated, []);
  const reentered = diffActors(exiting.immediate, [
    { id: "babu", x: 35, y: 0, facing: "right", motion: "talk_bob" },
  ]);

  // Assert: exiting keeps actors mounted with off-screen targets & prune steps; re-enter flips back to present
  assert.deepEqual(exiting.ids, ["babu", "nani"]);
  assert.equal(exiting.immediate.babu.lifecycle, "exiting");
  assert.equal(exiting.immediate.babu.x, -20);
  assert.equal(exiting.immediate.babu.facing, "left");
  assert.equal(exiting.immediate.nani.lifecycle, "exiting");
  assert.ok(exiting.immediate.nani.y > 90);
  assert.equal(exiting.prune.length, 2);
  assert.equal(reentered.immediate.babu.lifecycle, "present");
  assert.equal(reentered.immediate.babu.x, 35);
  assert.equal(reentered.immediate.babu.moving, true);
  assert.equal(reentered.immediate.nani.lifecycle, "exiting");
  assert.equal(reentered.prune.length, 0, "already-exiting actor must not schedule duplicate prune");
});

test("diffProps_enterMoveAndExit_reconcilesByStableId", () => {
  // Arrange: empty prop map
  const prev: Record<string, RenderedProp> = {};

  // Act: enter rolling wagon, move it across stage, then remove it
  const entered = diffProps(prev, [{ id: "prop_red_wagon", x: 28, y: 0, motion: "roll_in" }]);
  const settled = { prop_red_wagon: entered.settle[0].settled };
  const moved = diffProps(settled, [{ id: "prop_red_wagon", x: 64, y: 0, motion: "idle" }]);
  const exited = diffProps(moved.immediate, []);

  // Assert: roll_in spawns off-screen with moveMs=0, settled carries 360ms for pauseLift, exit prunes
  assert.equal(entered.immediate.prop_red_wagon.x, -16);
  assert.equal(entered.immediate.prop_red_wagon.moveMs, 0);
  assert.equal(entered.settle[0].settled.moveMs, 360);
  assert.equal(entered.nextFrame.prop_red_wagon.x, 28);
  assert.equal(moved.immediate.prop_red_wagon.x, 64);
  assert.equal(moved.immediate.prop_red_wagon.lifecycle, "present");
  assert.equal(exited.immediate.prop_red_wagon.lifecycle, "exiting");
  assert.equal(exited.immediate.prop_red_wagon.opacity, 0);
  assert.equal(exited.prune.length, 1);
});

test("inferTimeOfDayAndClouds_legacyAndExplicitCues_resolveExpectedSkyStates", () => {
  // Arrange + Act + Assert: explicit overrides and legacy backdrop/atmosphere inference
  assert.equal(inferTimeOfDay("bg_hillside", "sunbeams", "sunset"), "sunset");
  assert.equal(inferTimeOfDay("bg_starry_camp", "stars"), "night");
  assert.equal(inferTimeOfDay("bg_twilight_hill", "fireflies"), "twilight");
  assert.equal(inferTimeOfDay("bg_twilight_hill", "sunbeams"), "sunset");
  assert.equal(inferTimeOfDay("bg_brook", "fireflies"), "twilight");
  assert.equal(inferTimeOfDay("bg_hillside", "sunbeams"), "morning");
  assert.equal(inferTimeOfDay("bg_hillside", "petals"), "sunrise");
  assert.equal(inferTimeOfDay("bg_rainy_garden", "raindrops"), "afternoon");

  assert.equal(inferClouds("bg_hillside", "sunbeams", "morning"), "fluffy");
  assert.equal(inferClouds("bg_rainy_garden", "raindrops", "afternoon"), "rain");
  assert.equal(inferClouds("bg_cozy_kitchen", "sunbeams", "morning"), "none");
  assert.equal(inferClouds("bg_starry_camp", "stars", "night"), "none");
  assert.equal(inferClouds("bg_twilight_hill", "fireflies", "sunset", "fluffy"), "fluffy");
});

test("storyProgress_uhOhIdsWithoutSubstring_excludesUhOhStructurally", () => {
  // Arrange: story whose uh-oh node IDs have no "_uhoh_" substring
  const story: StoryDef = {
    schema_version: 1,
    id: "custom_ids",
    title: "Custom",
    entry: "start",
    nodes: {
      start: {
        kind: "beat",
        backdrop: "bg_hillside",
        speaker: "milo",
        text: "Start",
        stage: { puppets: [{ id: "milo", x: 30, motion: "wave" }] },
        next: "decide",
      },
      decide: {
        kind: "pause",
        pause_kind: "decide",
        prompt: "Choose",
        choices: [
          { id: "oops", outcome: "tricky_rewind", spoken: "Oops", art: {}, uhoh_node: "detour_a" },
          { id: "good", outcome: "wise", spoken: "Good", art: {}, reply: "Yay", next: "finale" },
        ],
      },
      detour_a: {
        kind: "beat",
        branch: "uhoh",
        speaker: "milo",
        text: "Detour 1",
        stage: { puppets: [{ id: "milo", x: 30, motion: "wobble_uhoh" }] },
        next: "detour_b",
      },
      detour_b: {
        kind: "beat",
        speaker: "milo",
        text: "Detour 2",
        stage: { puppets: [{ id: "milo", x: 30, motion: "droop_sad" }] },
        rewind_to: "decide",
      },
      finale: { kind: "curtain_call", takeaway_rhyme: "Done!" },
    },
  };

  // Act: advance into pause, then walk both non-substring uh-oh beats and rewind
  const atPause = advanceSession(createSession(story));
  const atDetourA = pickChoice(atPause, "oops")!.session;
  const atDetourB = advanceSession(atDetourA);
  const atRewind = advanceSession(atDetourB);

  // Assert: main path has 3 nodes (start, decide, finale) and detour maps back to decide
  assert.deepEqual(storyProgress(atPause), { current: 2, total: 3 });
  assert.deepEqual(storyProgress(atDetourA), { current: 2, total: 3 });
  assert.deepEqual(storyProgress(atDetourB), { current: 2, total: 3 });
  assert.deepEqual(storyProgress(atRewind), { current: 2, total: 3 });
});

test("collectStoryAssets_storyWithoutPreload_derivesBackdropsPuppetsAndPropsFromNodes", () => {
  // Arrange: story with no manual preload list
  const story: StoryDef = {
    schema_version: 1,
    id: "derived",
    title: "Derived",
    entry: "open",
    nodes: {
      open: {
        kind: "beat",
        backdrop: "bg_twilight_hill",
        speaker: "milo",
        text: "Hi",
        stage: {
          props: [{ id: "prop_lantern", x: 50 }],
          puppets: [{ id: "milo", x: 30, expr: "worried", motion: "wave" }],
        },
        next: "p1",
      },
      p1: {
        kind: "pause",
        pause_kind: "decide",
        prompt: "Pick",
        choices: [
          {
            id: "a",
            outcome: "wise",
            spoken: "A",
            art: { puppet: "babu", prop: "prop_mango_pie" },
            reply: "Nice",
            next: "end",
          },
        ],
      },
      end: { kind: "curtain_call", takeaway_rhyme: "End" },
    },
  };

  // Act: collect assets structurally
  const assets = collectStoryAssets(story);

  // Assert: worried puppet variant, backdrop, choice art puppet, and all props are derived
  assert.deepEqual(assets.backdrops, ["bg_twilight_hill"]);
  assert.deepEqual(assets.puppets.sort(), ["babu", "milo_worried"]);
  assert.deepEqual(assets.props.sort(), ["prop_lantern", "prop_mango_pie"]);
});

test("validateStory_duplicatePuppetOrPropIdsInBeat_reportsErrors", () => {
  // Arrange: story beat with duplicate puppet and prop IDs
  const story: StoryDef = {
    schema_version: 1,
    id: "dup_ids",
    title: "Duplicate IDs",
    entry: "open",
    nodes: {
      open: {
        kind: "beat",
        backdrop: "bg_hillside",
        speaker: "milo",
        text: "Hello",
        stage: {
          puppets: [
            { id: "milo", x: 30, motion: "wave" },
            { id: "milo", x: 60, motion: "idle_breathe" },
          ],
          props: [
            { id: "prop_lantern", x: 40 },
            { id: "prop_lantern", x: 70 },
          ],
        },
        next: "end",
      },
      end: { kind: "curtain_call", takeaway_rhyme: "Done" },
    },
  };

  // Act
  const errors = validateStory(story);

  // Assert
  assert.ok(errors.some((e) => e.includes("duplicate puppet id milo")));
  assert.ok(errors.some((e) => e.includes("duplicate prop id prop_lantern")));
});
