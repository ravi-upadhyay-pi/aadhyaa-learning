/**
 * Loads `cove.wasm` and exposes its memory as typed arrays. JavaScript never
 * copies simulation state: `F`, `U` and the event list are views onto the very
 * buffers Blood writes, and the particle block is uploaded to the GPU as is.
 */
const MAGIC = 0x434f5645;
const ABI_VERSION = 4;

export const BIOME = {
  reef: 0, city: 1, village: 2, space: 3, dino: 4, sanctuary: 5,
};
export const FRAME = {
  time: 0, eye: 2, look: 5, fov: 8, focusX: 9, focusZ: 10, phaseT: 11, joy: 12,
  beam: 13, hoverKind: 14, hoverId: 15, mark: 16, hint: 19, fly: 20,
  slotGlow: 24, slotHop: 27, gust: 31, idle: 42,
  seesawTilt: 47, rodOverflow: 48, clamOpen: 49, waveSweep: 50, travelT: 51,
  slotGlow3: 52, slotHop3: 53, choiceDim: 54, shutterOpen: 58, shutterAge: 59,
  inputLock: 60, bearPose: 61, bearPoseT: 62, enactT: 63,
};
export const WORLD = {
  frame: 2, mode: 3, phase: 4, target: 5, word: 6, filled: 7, matches: 10, hatched: 11, round: 12,
  cursor: 13, landed: 17, focus: 18, diff: 19, missCfg: 20, missSlot: 21,
  numKind: 22, numA: 23, numB: 24, numTheme: 25,
  huntCount: 26, huntMatchMask: 27, huntFoundMask: 28, streak: 29,
  unlocked: 64, huntWords: 82,
  biome: 89, prevBiome: 90, chapterStep: 91, chapterTotal: 92, pinnedMode: 93,
  stage: 94, stageOverride: 95, mathSkill: 96, mathOverride: 97, effDiff: 98,
  scaffoldStreak: 99, roundMisses: 100, scaffolded: 101,
  decodeTargetIdx: 102, decodeFlipIdx: 103, decodeFadeMask: 104, decodeDiffSlot: 105,
  peekCount: 106, gridFilledMask: 107, gridTargetVal: 108,
  rocketWhole: 109, rocketPartA: 110, rocketSubmode: 111,
  dinoSubmode: 112, dinoLeft: 113, dinoRight: 114,
  cpaStepdown: 115, waveReady: 116, grandWord: 117, grandStep: 118,
  decodeRollingBits: 119, biomeUpgrade: 120,
  stageAudio: 128, stageEncode: 136, stageDecode: 144, mathMastery: 152,
  heartUnlockedMask: 210, unlockedPages: 211, storyId: 212, storyPass: 213,
  storyTargetMask: 214, storyFoundMask: 215,
  agePreset: 219, trophyMask: 220, accMask: 221,
  wordLen: 226, heartId: 227, heartTokens: 228, heartMask: 229, wordToks: 230,
  storyClickCount: 234, patternKind: 235, patternMissingIdx: 236, patternLen: 237,
  patternSeq: 238, storyCoveId: 245, storyCovePhase: 246, storySceneCorrect: 247,
};
export const MODE = {
  title: 0, safari: 1, words: 2, home: 3, missing: 4, hunt: 5, numbers: 6,
  worlds: 7, decode: 8, heart: 9, story: 10, stargrid: 11, rocket: 12, dino: 13,
  pattern: 14, storyCove: 15,
};
export const PHASE = {
  play: 0, collect: 1, cheer: 2, blend: 3, hatch: 4, parade: 5, travel: 6, readyBlend: 7,
};
export const DIFF = { easy: 0, medium: 1, hard: 2 };
export const MISS_POS = { start: 0, middle: 1, end: 2, mix: 3 };
export const REQ = {
  none: 0, safari: 1, words: 2, home: 3, replay: 4, restore: 5,
  missing: 6, hunt: 7, numbers: 8, diff: 9, missPos: 10, huntPick: 11,
  adventure: 12, worlds: 13, enterBiome: 14, decode: 15, wavePlay: 16,
  cratePick: 17, stargrid: 18, rocket: 19, dino: 20, stage: 21, mathSkill: 22,
  pinMode: 23, peekAgain: 24, podCell: 25, seesawPick: 26, carClick: 27, nextChapter: 28,
  heart: 29, heartStamp: 30, story: 31, storyWord: 32, storyScene: 33,
  pattern: 34, storyCove: 35, preset: 36, reset: 37,
};
export const EV = {
  askLetter: 1, found: 2, anchor: 3, other: 4, askWord: 5, pick: 6, dock: 7, blend: 8, word: 9,
  hatch: 10, greet: 11, splash: 12, sail: 13, hint: 14, mode: 15, home: 16, next: 17, step: 18,
  askMissing: 19, askHunt: 20, huntGood: 21, huntWrong: 22, askNumbers: 23, numGood: 24, diff: 25,
  biome: 26, waveSweep: 27, askDecode: 28, crateFlip: 29, stretch: 30, rescue: 31, decodeGood: 32,
  askStargrid: 33, stargridPeek: 34, askRocket: 35, rodBounce: 36, askDino: 37, seesawHint: 38,
  travel: 39, chapterDone: 40, numStep: 41,
  heartStamp: 42, askHeart: 43, heartGood: 44, askStory: 45, storyWord: 46, unlockPage: 47,
  askPattern: 48, patternGood: 49, askStoryCove: 50, storyCoveGood: 51,
};
export const PROP = {
  active: 0, kind: 1, x: 2, y: 3, z: 4, scale: 5, colorGroup: 6, frameSlot: 7,
};
export const PROP_KIND = {
  starGemA: 0, starGemB: 1, rodUnit: 2, dinoBaby: 3, amberGem: 4,
  apple: 5, starfish: 6, crate: 7, snowglobe: 8, trophy: 9,
};
export const PTR = { down: 1, pressed: 2, inside: 4 };

export async function loadCove(url = './cove.wasm') {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`cove.wasm: HTTP ${res.status}`);
  const { instance } = await WebAssembly.instantiate(await res.arrayBuffer(), {});
  const wasm = instance.exports;
  wasm.__wasm_call_ctors?.();

  const alloc = (bytes) => {
    const ptr = wasm.blood_alloc(bytes, 16) >>> 0;
    if (!ptr) throw new Error(`cove.wasm: could not allocate ${bytes} bytes`);
    return ptr;
  };

  const layoutPtr = alloc(96);
  if (wasm.cove_layout(layoutPtr, 24) !== 24) throw new Error('cove.wasm: bad layout');
  const L = Array.from(new Uint32Array(wasm.memory.buffer, layoutPtr, 24));
  if (L[0] !== MAGIC || L[1] !== ABI_VERSION) throw new Error('cove.wasm: version mismatch, please rebuild');
  const layout = {
    fLen: L[2], uLen: L[3], eventCap: L[4], eventStride: L[5], boat: L[6],
    letter: L[7], letterCap: L[8], letterStride: L[9],
    critter: L[10], critterCap: L[11], critterStride: L[12],
    wild: L[13], wildCap: L[14], wildStride: L[15],
    part: L[16], partCap: L[17], partStride: L[18], inputLen: L[19],
    prop: L[20], propCap: L[21], propStride: L[22],
  };

  /** Runs a one-off bake into scratch memory and returns copies of its outputs. */
  function bake(fn, id, size, Type) {
    if (typeof fn !== 'function') throw new Error('cove.wasm: bake function unavailable');
    const n = size * size * 4;
    const bytes = n * Type.BYTES_PER_ELEMENT;
    const [a, b] = [alloc(bytes), alloc(bytes)];
    try {
      const args = id === null ? [size] : [id, size];
      if (fn(...args, a, n, b, n) < 0) throw new Error('cove.wasm: bake failed');
      return [a, b].map((p) => new Type(wasm.memory.buffer, p, n).slice());
    } finally {
      wasm.blood_free?.(a, bytes, 16);
      wasm.blood_free?.(b, bytes, 16);
    }
  }

  const ptr = {
    f: alloc(layout.fLen * 4),
    u: alloc(layout.uLen * 4),
    ev: alloc(layout.eventCap * layout.eventStride * 4),
    input: alloc(layout.inputLen * 4),
  };
  const cove = { layout, F: null, U: null, events: null, particles: null, props: null, generation: 0 };
  let buffer = null;
  function refresh() {
    if (wasm.memory.buffer === buffer) return;
    buffer = wasm.memory.buffer;
    cove.F = new Float32Array(buffer, ptr.f, layout.fLen);
    cove.U = new Uint32Array(buffer, ptr.u, layout.uLen);
    cove.events = new Int32Array(buffer, ptr.ev, layout.eventCap * layout.eventStride);
    cove.input = new Float32Array(buffer, ptr.input, layout.inputLen);
    cove.particles = cove.F.subarray(layout.part, layout.part + layout.partCap * layout.partStride);
    cove.props = cove.F.subarray(layout.prop, layout.prop + layout.propCap * layout.propStride);
    cove.generation++;
  }

  cove.bakeTerrain = (size) => {
    const [field, color] = bake(wasm.cove_bake_terrain, null, size, Float32Array);
    refresh();
    return { size, field, color };
  };
  cove.bakeMaterial = (id, size) => {
    const [rgba, orm] = bake(wasm.cove_bake_material, id, size, Uint8Array);
    refresh();
    return { size, rgba, orm };
  };
  cove.bakeTile = (id, size = 256) => {
    const [rgba, meta] = bake(wasm.cove_bake_tile, id, size, Uint8Array);
    refresh();
    return { size, rgba, meta };
  };
  cove.bakeMesh = (id) => {
    if (typeof wasm.cove_bake_mesh_info !== 'function' || typeof wasm.cove_bake_mesh_data !== 'function') {
      throw new Error('cove.wasm: mesh baking unavailable');
    }
    const countsBytes = 8;
    const countsPtr = alloc(countsBytes);
    try {
      const infoRc = wasm.cove_bake_mesh_info.length === 3
        ? wasm.cove_bake_mesh_info(id, countsPtr, 2)
        : wasm.cove_bake_mesh_info(id, countsPtr);
      if (infoRc < 0) throw new Error(`cove.wasm: bakeMesh(${id}) info failed (${infoRc})`);
      const counts = new Uint32Array(wasm.memory.buffer, countsPtr, 2);
      const vCount = counts[0] >>> 0;
      const iCount = counts[1] >>> 0;
      if (vCount === 0 || iCount === 0) {
        throw new Error(`cove.wasm: bakeMesh(${id}) returned empty mesh (${vCount}, ${iCount})`);
      }
      const specs = [
        [vCount * 3, Float32Array],
        [vCount * 3, Float32Array],
        [vCount * 3, Float32Array],
        [vCount * 2, Float32Array],
        [iCount, Uint32Array],
      ];
      const bufs = specs.map(([len, Type]) => {
        const bytes = len * Type.BYTES_PER_ELEMENT;
        return { len, bytes, ptr: alloc(bytes) };
      });
      try {
        const [posB, normB, colB, uvB, idxB] = bufs;
        const dataRc = wasm.cove_bake_mesh_data(
          id,
          posB.ptr, posB.len,
          normB.ptr, normB.len,
          colB.ptr, colB.len,
          uvB.ptr, uvB.len,
          idxB.ptr, idxB.len,
        );
        if (dataRc < 0) throw new Error(`cove.wasm: bakeMesh(${id}) data failed (${dataRc})`);
        const buf = wasm.memory.buffer;
        const out = {
          pos: new Float32Array(buf, posB.ptr, posB.len).slice(),
          norm: new Float32Array(buf, normB.ptr, normB.len).slice(),
          col: new Float32Array(buf, colB.ptr, colB.len).slice(),
          uv: new Float32Array(buf, uvB.ptr, uvB.len).slice(),
          idx: new Uint32Array(buf, idxB.ptr, idxB.len).slice(),
        };
        refresh();
        return out;
      } finally {
        for (const b of bufs) wasm.blood_free?.(b.ptr, b.bytes, 16);
      }
    } finally {
      wasm.blood_free?.(countsPtr, countsBytes, 16);
    }
  };
  cove.init = (seed) => {
    if (wasm.cove_init(seed >>> 0, ptr.f, layout.fLen, ptr.u, layout.uLen) !== 0) throw new Error('cove_init failed');
    refresh();
  };
  /** Advances one frame; returns how many events are waiting in `cove.events`. */
  cove.step = (dt, ray, flags, req, arg, aspect) => {
    cove.input[0] = dt;
    cove.input.set(ray, 1);
    cove.input[7] = aspect;
    const n = wasm.cove_step(
      ptr.input, layout.inputLen, flags, req, arg,
      ptr.f, layout.fLen, ptr.u, layout.uLen, ptr.ev, cove.events.length,
    );
    refresh();
    if (n < 0) throw new Error(`cove_step failed: ${n}`);
    return n;
  };
  refresh();
  return cove;
}
