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
  validateStory,
} from "../model/engine";
import type { StoryCatalog, StoryDef } from "../model/types";

const STATIC_ROOT = path.dirname(new URL(import.meta.url).pathname);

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

test("catalog and all 5 stories pass graph validation and reference existing WebP assets", () => {
  const catalog = readJson<StoryCatalog>("stories/catalog.json");
  assert.equal(catalog.stories.length, 5);
  assert.ok(assetExists(puppetImageByName(catalog.host)));

  for (const item of catalog.stories) {
    assert.ok(assetExists(backdropAssetPath(item.backdrop)), `missing ${item.backdrop}`);
    assert.ok(assetExists(puppetImageByName(item.hero_puppet)), `missing ${item.hero_puppet}`);
    assert.ok(assetExists(puppetImageByName(item.co_puppet)), `missing ${item.co_puppet}`);
    assert.ok(assetExists(propAssetPath(item.prop_icon)), `missing ${item.prop_icon}`);

    const story = readJson<StoryDef>(`stories/${item.id}.json`);
    assert.deepEqual(validateStory(story), [], `graph errors in ${item.id}`);

    for (const bg of story.preload.backdrops) {
      assert.ok(assetExists(backdropAssetPath(bg)), `${item.id}: missing ${bg}`);
    }
    for (const puppet of story.preload.puppets) {
      assert.ok(assetExists(puppetImageByName(puppet)), `${item.id}: missing ${puppet}`);
    }
    for (const prop of story.preload.props) {
      assert.ok(assetExists(propAssetPath(prop)), `${item.id}: missing ${prop}`);
    }
    for (const node of Object.values(story.nodes)) {
      if (node.kind === "beat") {
        for (const p of node.stage.puppets) {
          assert.ok(assetExists(puppetAssetPath(p)), `${item.id}: missing puppet ${p.id}`);
        }
        for (const pr of node.stage.props ?? []) {
          assert.ok(assetExists(propAssetPath(pr.id)), `${item.id}: missing prop ${pr.id}`);
        }
      } else if (node.kind === "pause") {
        for (const c of node.choices) {
          if (c.art.puppet) {
            assert.ok(assetExists(puppetImageByName(c.art.puppet)), `${item.id}: missing ${c.art.puppet}`);
          }
          if (c.art.prop) {
            assert.ok(assetExists(propAssetPath(c.art.prop)), `${item.id}: missing ${c.art.prop}`);
          }
        }
      }
    }
  }
});

test("audio manifest only references existing MP3 clips", () => {
  const manifest = readJson<{ clips: Record<string, string> }>("audio/manifest.json");
  for (const [key, rel] of Object.entries(manifest.clips)) {
    assert.ok(assetExists(rel), `manifest clip ${key} missing file ${rel}`);
  }
});

test("tricky decide choice plays uhoh mini-scene and rewind restores pre-pause stage", () => {
  const story = readJson<StoryDef>("stories/milo_tiger.json");
  let session = createSession(story);

  // Advance through Story 1 until p4_decide
  for (let steps = 0; steps < 30 && session.nodeId !== "p4_decide"; steps++) {
    if (session.phase === "pause") {
      const node = story.nodes[session.nodeId];
      assert.equal(node.kind, "pause");
      const wise = node.choices.find((c) => c.outcome === "wise")!;
      session = pickChoice(session, wise.id)!.session;
    } else {
      session = advanceSession(session);
    }
  }
  assert.equal(session.nodeId, "p4_decide");
  assert.equal(session.phase, "pause");
  const puppetsBefore = session.puppets;

  // Pick tricky choice -> uhoh -> rewind -> restored pause with choice marked tried
  const tricky = pickChoice(session, "blame_bird")!;
  assert.equal(tricky.session.phase, "uhoh");
  assert.equal(tricky.session.nodeId, "s4_uhoh_fib");

  const crank = advanceSession(tricky.session);
  assert.equal(crank.phase, "rewind");

  const restored = completeRewind(crank);
  assert.equal(restored.phase, "pause");
  assert.equal(restored.nodeId, "p4_decide");
  assert.deepEqual(restored.puppets, puppetsBefore);
  assert.deepEqual(restored.triedByPause["p4_decide"], ["blame_bird"]);

  // Pick wise choice -> advances all the way to curtain_call
  let finish = pickChoice(restored, "tell_truth")!.session;
  for (let steps = 0; steps < 10 && finish.phase !== "curtain_call"; steps++) {
    finish = advanceSession(finish);
  }
  assert.equal(finish.phase, "curtain_call");
});
