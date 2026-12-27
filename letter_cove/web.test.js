import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { Pictures, PHOTO_WORDS, SCENE_SLUGS, WORD_BANK, WORD_LIST } from './anchors.js';
import { LETTERS, ROD_COLORS, letterColor } from './blocks.js';
import { BIOME, EV, FRAME, MODE, PHASE, REQ, WORLD, loadCove } from './bridge.js';

// Ids shared with the Blood code must be distinct within each table.
for (const [name, table] of Object.entries({ BIOME, EV, FRAME, MODE, PHASE, REQ, WORLD })) {
  const ids = Object.values(table);
  assert.equal(new Set(ids).size, ids.length, `${name} has a repeated id`);
}

assert.equal(LETTERS, 'abcdefghijklmnopqrstuvwxyz');
assert.equal(ROD_COLORS.length, 10);
assert.notEqual(letterColor(LETTERS.indexOf('a')), letterColor(LETTERS.indexOf('b')));
assert.equal(letterColor(301), '#e84a38');

// Every picture the game can ask for exists, and unknown words have none.
const root = new URL('.', import.meta.url);
const pictures = new Pictures();
for (const word of [...PHOTO_WORDS, ...SCENE_SLUGS.map((slug) => `scene:${slug}`)]) {
  const bytes = await readFile(new URL(pictures.get(word), root));
  assert.equal(bytes.toString('latin1', 8, 12), 'WEBP', word);
}
assert.equal(pictures.get('not-a-word'), '');
assert.equal(pictures.get('scene:nowhere'), '');
for (const word of WORD_LIST) assert.ok(WORD_BANK.includes(word) && PHOTO_WORDS.has(word), word);

// Every recording that `phonemes.json` names exists.
const recordings = new Set(await readdir(new URL('audio/', root)));
const phonemes = await readFile(new URL('audio/phonemes.json', root), 'utf8');
const named = phonemes.match(/[\w-]+\.mp3/g);
assert.ok(named.length > 50);
for (const file of named) assert.ok(recordings.has(file), `audio/${file} is missing`);

// The JavaScript bridge and the compiled Blood code agree on their memory layout.
globalThis.fetch = async (url) => new Response(await readFile(new URL(url, root)));
const cove = await loadCove();
cove.init(7);
assert.equal(cove.U[WORLD.mode], MODE.title);
cove.step(1 / 60, [0, 0, 0, 0, 0, 0], 0, REQ.safari, 0, 16 / 9);
assert.equal(cove.U[WORLD.mode], MODE.safari);
