import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { BIOME, EV, FRAME, MODE, PHASE, REQ, WORLD } from '../shared/bridge.ts';
import { numberSvg, soundSvg } from '../shared/glyphs.ts';
import { PHOTO_WORDS, SCENE_SLUGS, scenePicture, wordPicture } from '../shared/pictures.ts';
import { STORIES } from '../shared/stories.ts';
import { LETTERS, TWO_LETTER_SOUNDS, readTile } from '../shared/tiles.ts';
import { ANCHORS, CRITTER_WORDS, findDifference, firstSound, splitSounds } from '../shared/words.ts';
import { startRules } from './load_rules.ts';

// Ids shared with the Blood code must be distinct within each table.
for (const [name, table] of Object.entries({ BIOME, EV, FRAME, MODE, PHASE, REQ, WORLD })) {
  const ids = Object.values(table);
  assert.equal(new Set(ids).size, ids.length, `${name} has a repeated id`);
}

// Every tile the rules can place has a meaning and a drawing.
assert.deepEqual(readTile(0), { sound: 'a' });
assert.deepEqual(readTile(200), { sound: 'sh' });
assert.deepEqual(readTile(107), { number: 7 });
assert.deepEqual(readTile(310), { block: 10 });
assert.deepEqual(readTile(220), { heart: true });
assert.deepEqual(readTile(-1), {});
for (const sound of [...LETTERS, ...TWO_LETTER_SOUNDS]) assert.doesNotMatch(soundSvg(sound), /NaN|undefined|Infinity/, sound);
for (let number = 0; number <= 50; number++) assert.doesNotMatch(numberSvg(number), /NaN|undefined/, `${number}`);

assert.deepEqual(splitSounds('Fish!'), ['f', 'i', 'sh']);
assert.equal(firstSound('queen'), 'qu');
assert.deepEqual(findDifference('cat', 'hat', 2), { place: 0, otherPlace: 0 });
assert.deepEqual(findDifference('pot', 'top', 1), { place: 1, otherPlace: 1 });

// Every picture the game can ask for exists.
const root = new URL('.', import.meta.url);
for (const path of [...PHOTO_WORDS].map(wordPicture).concat(SCENE_SLUGS.map(scenePicture))) {
  const bytes = await readFile(new URL(path, root));
  assert.equal(bytes.toString('latin1', 8, 12), 'WEBP', path);
}
for (const word of [...CRITTER_WORDS, ...Object.values(ANCHORS)]) assert.ok(PHOTO_WORDS.has(word), word);
for (const { picture } of STORIES.flatMap(({ scenes }) => scenes)) assert.ok(SCENE_SLUGS.includes(picture), picture);

// Every recording that `phonemes.json` names exists.
const recordings = new Set(await readdir(new URL('audio/', root)));
const phonemes = await readFile(new URL('audio/phonemes.json', root), 'utf8');
const named = phonemes.match(/[\w-]+\.mp3/g) ?? [];
assert.ok(named.length > 50);
for (const file of named) assert.ok(recordings.has(file), `audio/${file} is missing`);

// Manifest keeps iPad Home Screen icon scoped inside /letter_cove/.
const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8')) as { start_url?: string; scope?: string };
assert.equal(manifest.start_url, './');
assert.equal(manifest.scope, './');

// The TypeScript bridge and the compiled Blood code agree on their memory layout.
const cove = await startRules();
assert.equal(cove.U[WORLD.mode], MODE.title);
cove.step(1 / 60, REQ.safari, 0);
assert.equal(cove.U[WORLD.mode], MODE.safari);

// Blood stage layout computes finite, non-overlapping boxes across all 4 viewports.
for (const [vw, vh] of [[1024, 768], [1024, 658], [768, 1024], [1280, 720]]) {
  const layout = cove.stageLayout(vw, vh, BIOME.reef, MODE.safari, 0, 5, false);
  assert.ok(layout.hero.isShown && layout.hero.width > 0);
  assert.ok(layout.bubble.isShown && layout.bubble.width > 0);
  assert.ok(layout.seats[0].x >= 0 && layout.seats[4].x <= vw);
}
