import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { BIOME, EV, FRAME, LETTER, LISTS, MODE, PHASE, REQ, WORLD } from '../shared/bridge.ts';
import { STORIES, STORY_PROBLEMS } from '../shared/stories.ts';
import { HEART_TILE, LETTERS, readTile } from '../shared/tiles.ts';
import { CRITTER_WORDS, HEART_WORDS, WORD_BANK, splitSounds } from '../shared/words.ts';
import { startRules } from './load_rules.ts';

const root = new URL('.', import.meta.url);
const readRule = (name: string) => readFile(new URL(`rules/${name}`, root), 'utf8');

const snakeToCamel = (s: string): string =>
  s.toLowerCase().replace(/_([a-z0-9])/g, (_, ch: string) => ch.toUpperCase());

function parseBloodConsts(source: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const match of source.matchAll(/^pub\s+const\s+([A-Z0-9_]+)\s*:\s*(?:u32|i32|u64)\s*=\s*(0x[0-9A-Fa-f]+|\d+)(?:u32|u64)?/gm)) {
    out[match[1]] = Number(match[2]);
  }
  return out;
}

// 1. Blood <-> TypeScript parity across ids, memory, word_lists, heart_words, story, and story_math.
const [idsBlood, memoryBlood, layoutBlood, wordListsBlood, heartWordsBlood, storyBlood, storyMathBlood] = await Promise.all([
  readRule('ids.blood'),
  readRule('memory.blood'),
  readRule('layout.blood'),
  readRule('word_lists.blood'),
  readRule('heart_words.blood'),
  readRule('story.blood'),
  readRule('story_math.blood'),
]);

// 1a. ids.blood <-> BIOME / MODE / PHASE / EV / REQ
{
  const ids = parseBloodConsts(idsBlood);
  const groups: Record<string, Record<string, number>> = { BIOME, MODE, PHASE, EV, REQ };
  const seenBlood = new Set<string>();
  for (const [prefix, table] of Object.entries(groups)) {
    for (const [name, val] of Object.entries(ids)) {
      if (!name.startsWith(`${prefix}_`)) continue;
      seenBlood.add(name);
      const jsName = snakeToCamel(name.slice(prefix.length + 1));
      assert.equal(table[jsName], val, `ids.blood ${name} (${val}) != ${prefix}.${jsName} (${table[jsName]})`);
    }
    for (const [jsName, val] of Object.entries(table)) {
      if (prefix === 'REQ' && jsName === 'none') continue;
      const bloodName = `${prefix}_${jsName.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()}`;
      assert.equal(ids[bloodName], val, `${prefix}.${jsName} (${val}) != ids.blood ${bloodName} (${ids[bloodName]})`);
    }
  }
  assert.equal(seenBlood.size, Object.keys(ids).length, 'Unchecked constants in ids.blood');
}

// 1b. memory.blood + layout.blood <-> FRAME / LETTER / WORLD / cove.layout
{
  const mem = parseBloodConsts(memoryBlood);
  const lay = parseBloodConsts(layoutBlood);
  const cove = await startRules();
  assert.equal(cove.layout.fLen, mem.STATE_F32_LEN);
  assert.equal(cove.layout.uLen, mem.STATE_U32_LEN);
  assert.equal(cove.layout.eventCap, mem.EVENT_CAP);
  assert.equal(cove.layout.eventStride, mem.EVENT_STRIDE);
  assert.equal(cove.layout.letter, mem.LETTER);
  assert.equal(cove.layout.letterCap, mem.LETTER_CAP);
  assert.equal(cove.layout.letterStride, mem.LETTER_STRIDE);
  assert.equal(cove.layout.stageLayoutLen, lay.LAYOUT_OUT_LEN);

  assert.equal(LETTER.state, mem.LETTER_STATE);
  assert.equal(LETTER.id, mem.LETTER_ID);
  assert.equal(LETTER.age, mem.LETTER_AGE);
  assert.equal(LETTER.hint, mem.LETTER_HINT);
  assert.equal(LETTER.wobble, mem.LETTER_WOBBLE);

  for (const [name, offset] of Object.entries(FRAME)) {
    const key = `F_${name.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()}`;
    assert.equal(mem[key], offset, `FRAME.${name} (${offset}) != memory.blood ${key} (${mem[key]})`);
  }

  const worldAlias: Record<string, string> = { hatched: 'U_COUNT', cursor: 'CURSOR_LETTER' };
  for (const [name, offset] of Object.entries(WORLD)) {
    const upper = name.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase();
    const candidates = [worldAlias[name], `U_${upper}`, upper].filter(Boolean) as string[];
    const match = candidates.find((k) => k in mem);
    assert.ok(match, `WORLD.${name} has no matching constant in memory.blood`);
    assert.equal(mem[match], offset, `WORLD.${name} (${offset}) != memory.blood ${match} (${mem[match]})`);
    const len = name in LISTS ? LISTS[name as keyof typeof LISTS] : 1;
    assert.ok(offset + len <= mem.STATE_U32_LEN, `WORLD.${name} overflows STATE_U32_LEN`);
  }
}

// 1c. word_lists.blood <-> WORD_BANK / CRITTER_WORDS / tiles
{
  const wl = parseBloodConsts(wordListsBlood);
  assert.equal(CRITTER_WORDS.length, wl.CRITTER_WORDS);
  assert.equal(WORD_BANK.length, wl.ALL_WORDS);
  assert.equal(HEART_WORDS.length, wl.HEART_WORDS);
  assert.equal(STORIES.length, wl.STORY_COUNT);
  assert.equal(HEART_TILE, wl.TOK_HEART);
  for (const [tok, sound] of [
    ['TOK_SH', 'sh'], ['TOK_CH', 'ch'], ['TOK_TH', 'th'], ['TOK_CK', 'ck'], ['TOK_NG', 'ng'], ['TOK_AI', 'ai'],
  ] as const) {
    assert.deepEqual(readTile(wl[tok]), { sound });
  }

  const resolveTok = (expr: string): string => {
    const trimmed = expr.trim();
    if (trimmed in wl) return readTile(wl[trimmed]).sound!;
    const idx = Number(trimmed);
    return LETTERS[idx];
  };

  // word_letters(0..23)
  const wordLettersBody = wordListsBlood.match(/pub fn word_letters[\s\S]*?^\}/m)?.[0] ?? '';
  for (const m of wordLettersBody.matchAll(/(\d+|_)\s*=>\s*\((\d+),\s*(\d+),\s*(\d+)\)/g)) {
    const w = m[1] === '_' ? 23 : Number(m[1]);
    const spelled = LETTERS[Number(m[2])] + LETTERS[Number(m[3])] + LETTERS[Number(m[4])];
    assert.equal(WORD_BANK[w], spelled, `word_letters(${w}) spelled ${spelled}, expected ${WORD_BANK[w]}`);
  }

  // all_word_start(24..71)
  const wordStartBody = wordListsBlood.match(/pub fn all_word_start[\s\S]*?^\}/m)?.[0] ?? '';
  for (const m of wordStartBody.matchAll(/(\d+|_)\s*=>\s*(\d+)/g)) {
    const w = m[1] === '_' ? 71 : Number(m[1]);
    assert.equal(WORD_BANK[w][0], LETTERS[Number(m[2])], `all_word_start(${w})`);
  }

  // word_tokens(24..71)
  const wordTokensBody = wordListsBlood.match(/pub fn word_tokens[\s\S]*?^\}/m)?.[0] ?? '';
  for (const m of wordTokensBody.matchAll(/(\d+)\s*=>\s*\((\d+),\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/g)) {
    const w = Number(m[1]);
    const len = Number(m[2]);
    const tokens = [m[3], m[4], m[5], m[6]].slice(0, len).map(resolveTok);
    assert.deepEqual(tokens, splitSounds(WORD_BANK[w]), `word_tokens(${w}) mismatch for ${WORD_BANK[w]}`);
  }
}

// 1d. heart_words.blood <-> HEART_WORDS
{
  const wl = parseBloodConsts(wordListsBlood);
  const resolveTok = (expr: string): string => {
    const trimmed = expr.trim();
    if (trimmed in wl) return readTile(wl[trimmed]).sound!;
    return LETTERS[Number(trimmed)];
  };
  const body = heartWordsBlood.match(/pub fn heart_word_meta[\s\S]*?^\}/m)?.[0] ?? '';
  const seen = new Set<number>();
  for (const m of body.matchAll(/(\d+|_)\s*=>\s*\((\d+),\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*(\d+)\)/g)) {
    const id = m[1] === '_' ? HEART_WORDS.length - 1 : Number(m[1]);
    seen.add(id);
    const len = Number(m[2]);
    const mask = Number(m[7]);
    const spelled = [m[3], m[4], m[5], m[6]].slice(0, len).map(resolveTok).join('');
    assert.equal(HEART_WORDS[id].word, spelled, `heart_word_meta(${id}) word mismatch`);
    assert.equal(HEART_WORDS[id].mask, mask, `heart_word_meta(${id}) mask mismatch`);
  }
  assert.equal(seen.size, HEART_WORDS.length);
}

// 1e. story.blood <-> STORIES
{
  const body = storyBlood.match(/pub fn story_meta[\s\S]*?^\}/m)?.[0] ?? '';
  const seen = new Set<number>();
  for (const m of body.matchAll(/(\d+|_)\s*=>\s*\((\d+)u32,\s*(\d+),\s*([^,]+),\s*(\d+)\)/g)) {
    const id = m[1] === '_' ? STORIES.length - 1 : Number(m[1]);
    seen.add(id);
    const stageMin = Number(m[2]);
    const wordCount = Number(m[3]);
    const correctScene = Number(m[5]);
    assert.equal(STORIES[id].stage, stageMin, `story_meta(${id}) stage`);
    assert.equal(STORIES[id].lines.flat().length, wordCount, `story_meta(${id}) word_count`);
    assert.equal(STORIES[id].correctScene, correctScene, `story_meta(${id}) correctScene`);
  }
  assert.equal(seen.size, STORIES.length);
}

// 1f. story_math.blood <-> STORY_PROBLEMS
{
  const body = storyMathBlood.match(/pub fn story_cove_meta[\s\S]*?^\}/m)?.[0] ?? '';
  const seen = new Set<number>();
  for (const m of body.matchAll(/(\d+|_)\s*=>\s*\((true|false),\s*(\d+),\s*(\d+),\s*(\d+)\)/g)) {
    const id = m[1] === '_' ? STORY_PROBLEMS.length - 1 : Number(m[1]);
    seen.add(id);
    const isSub = m[2] === 'true';
    const a = Number(m[3]);
    const b = Number(m[4]);
    const ans = Number(m[5]);
    assert.equal(STORY_PROBLEMS[id].isSub, isSub, `story_cove_meta(${id}) isSub`);
    assert.equal(STORY_PROBLEMS[id].a, a, `story_cove_meta(${id}) a`);
    assert.equal(STORY_PROBLEMS[id].b, b, `story_cove_meta(${id}) b`);
    assert.equal(isSub ? a - b : a + b, ans, `story_cove_meta(${id}) answer`);
  }
  assert.equal(seen.size, STORY_PROBLEMS.length);
}

// 2. Safari 15.6 guard: 0 WASM SIMD instructions in cove.wasm (and built dist/cove.wasm).
const CODE_SECTION = 10;
const V128_TYPE = 0x7b;
const SIMD_PREFIX = 0xfd;

const SINGLE_LEB = new Set<number>([
  0x02, 0x03, 0x04, 0x0c, 0x0d, 0x10, 0x12,
  0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26,
  0x3f, 0x40, 0x41, 0x42, 0xd0, 0xd2,
]);
const DOUBLE_LEB = new Set<number>([0x11, 0x13]);
for (let op = 0x28; op < 0x3f; op++) DOUBLE_LEB.add(op);
const BULK_LEB: Record<number, number> = {
  8: 2, 9: 1, 10: 2, 11: 1, 12: 2, 13: 1, 14: 2, 15: 1, 16: 1, 17: 1,
};

function wasmUsesSimd(moduleBytes: Uint8Array): boolean {
  assert.equal(Buffer.from(moduleBytes.subarray(0, 4)).toString('ascii'), '\0asm', 'invalid wasm magic');
  let pos = 8;
  const byte = (): number => moduleBytes[pos++];
  const leb = (): number => {
    let value = 0;
    let shift = 0;
    for (;;) {
      const b = byte();
      value |= (b & 0x7f) << shift;
      shift += 7;
      if (b < 0x80) return value >>> 0;
    }
  };
  while (pos < moduleBytes.length) {
    const id = byte();
    const size = leb();
    if (id !== CODE_SECTION) {
      pos += size;
      continue;
    }
    const bodyCount = leb();
    for (let f = 0; f < bodyCount; f++) {
      const bodySize = leb();
      const end = pos + bodySize;
      const localDeclCount = leb();
      for (let l = 0; l < localDeclCount; l++) {
        leb();
        if (byte() === V128_TYPE) return true;
      }
      while (pos < end) {
        const opcode = byte();
        if (opcode === SIMD_PREFIX) return true;
        if (opcode === 0x0e) {
          const count = leb() + 1;
          for (let i = 0; i < count; i++) leb();
        } else if (opcode === 0x1c) {
          const count = leb();
          for (let i = 0; i < count; i++) leb();
        } else if (opcode === 0xfc) {
          const count = BULK_LEB[leb()] ?? 0;
          for (let i = 0; i < count; i++) leb();
        } else if (opcode === 0x43) {
          pos += 4;
        } else if (opcode === 0x44) {
          pos += 8;
        } else {
          const count = SINGLE_LEB.has(opcode) ? 1 : DOUBLE_LEB.has(opcode) ? 2 : 0;
          for (let i = 0; i < count; i++) leb();
        }
      }
      assert.equal(pos, end, 'misaligned wasm instruction stream');
    }
    return false;
  }
  return false;
}

// Self-check decoder: detects real 0xfd SIMD opcode, ignores 0xfd inside i32.const LEB128 immediate.
{
  const makeWasm = (body: number[]): Uint8Array => {
    const fn = [0x00, ...body, 0x0b];
    const sec = [0x01, fn.length, ...fn];
    return new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, CODE_SECTION, sec.length, ...sec]);
  };
  assert.equal(wasmUsesSimd(makeWasm([0xfd, 0x00])), true);
  assert.equal(wasmUsesSimd(makeWasm([0x41, 0xfd, 0x01, 0x1a])), false);
}

for (const wasmPath of ['cove.wasm', 'dist/cove.wasm']) {
  const bytes = await readFile(new URL(wasmPath, root));
  assert.equal(wasmUsesSimd(bytes), false, `${wasmPath} contains WASM SIMD instructions unsupported by Safari 15.6`);
}

// 3. Safari 15.6 guard: 0 RegExp lookbehinds in built production JS bundles.
const distDir = new URL('dist/', root);
const distEntries = await readdir(distDir);
const builtJs = distEntries.filter((name) => name.endsWith('.mjs') || name.endsWith('.js'));
assert.ok(builtJs.includes('app.mjs'), 'dist/app.mjs missing');
const posLookbehind = '(' + '?<=';
const negLookbehind = '(' + '?<!';
for (const file of builtJs) {
  const code = await readFile(new URL(file, distDir), 'utf8');
  assert.equal(code.includes(posLookbehind), false, `${file} contains positive RegExp lookbehind`);
  assert.equal(code.includes(negLookbehind), false, `${file} contains negative RegExp lookbehind`);
}
