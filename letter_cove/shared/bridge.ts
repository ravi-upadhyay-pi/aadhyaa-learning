/**
 * Loads `cove.wasm` and exposes its memory as typed arrays. JavaScript never
 * copies simulation state: `F`, `U` and the event list are views onto the very
 * buffers Blood writes.
 */
const MAGIC = 0x434f5645;
const ABI_VERSION = 8;
const LAYOUT_LENGTH = 10;
const STAGE_LAYOUT_LENGTH = 64;

export const BIOME = {
  reef: 0, city: 1, village: 2, space: 3, dino: 4, sanctuary: 5,
} as const;
export type BiomeId = (typeof BIOME)[keyof typeof BIOME];

/** Positions in `cove.F`. */
export const FRAME = {
  phaseT: 11, idle: 42, seesawTilt: 47, waveSweep: 50, choiceDim: 54, shutterOpen: 58,
  inputLock: 60, bearPose: 61, bearPoseT: 62,
} as const;

/** Fields of one letter, from `layout.letter + index * layout.letterStride` in `cove.F`. */
export const LETTER = { state: 0, id: 1, age: 2, hint: 4, wobble: 6 } as const;
export const LETTER_STATE = { hidden: 0, floating: 1, diving: 2, flying: 3, docked: 4, carried: 5 } as const;

export const WORLD = {
  frame: 2, mode: 3, phase: 4, target: 5, word: 6, filled: 7, matches: 10, hatched: 11, round: 12,
  cursor: 13, landed: 17, diff: 19, missCfg: 20, missSlot: 21,
  numKind: 22, numA: 23, numB: 24, numTheme: 25,
  huntCount: 26, huntMatchMask: 27, huntFoundMask: 28, streak: 29,
  unlocked: 64, huntWords: 82,
  biome: 89, helpTier: 91, helpRound: 92,
  stage: 94, stageOverride: 95, mathSkill: 96, mathOverride: 97, effDiff: 98,
  roundMisses: 100, scaffolded: 101,
  decodeTargetIdx: 102, decodeFlipIdx: 103, decodeFadeMask: 104, decodeDiffSlot: 105,
  peekCount: 106, gridFilledMask: 107, gridTargetVal: 108,
  rocketWhole: 109, rocketPartA: 110, rocketSubmode: 111,
  dinoSubmode: 112, dinoLeft: 113, dinoRight: 114,
  cpaStepdown: 115, waveReady: 116,
  stageAudio: 128, stageEncode: 136, stageDecode: 144, mathMastery: 152,
  heartUnlockedMask: 210, unlockedPages: 211, storyId: 212, storyPass: 213,
  storyTargetMask: 214, storyFoundMask: 215, stargridSubmode: 216,
  agePreset: 219,
  wordLen: 226, heartId: 227, heartMask: 229, wordToks: 230,
  patternKind: 235, patternMissingIdx: 236, patternLen: 237,
  patternSeq: 238, storyCoveId: 245, storyCovePhase: 246,
} as const;
export type WorldKey = keyof typeof WORLD;

export const MODE = {
  title: 0, safari: 1, words: 2, home: 3, missing: 4, hunt: 5,
  decode: 8, heart: 9, story: 10, stargrid: 11, rocket: 12, dino: 13,
  pattern: 14, storyCove: 15,
} as const;
export type ModeId = (typeof MODE)[keyof typeof MODE];
export type ModeName = keyof typeof MODE;

export const PHASE = {
  play: 0, collect: 1, cheer: 2, blend: 3, hatch: 4, parade: 5, readyBlend: 7,
} as const;
export type PhaseId = (typeof PHASE)[keyof typeof PHASE];

export const DIFF = { easy: 0, medium: 1, hard: 2 } as const;
export const MISS_POS = { start: 0, middle: 1, end: 2, mix: 3 } as const;

export const REQ = {
  none: 0, safari: 1, words: 2, home: 3, replay: 4, restore: 5,
  missing: 6, hunt: 7, diff: 9, missPos: 10, huntPick: 11,
  decode: 15, wavePlay: 16,
  cratePick: 17, stargrid: 18, rocket: 19, dino: 20, stage: 21, mathSkill: 22,
  peekAgain: 24, podCell: 25, seesawPick: 26, carClick: 27,
  heart: 29, heartStamp: 30, story: 31, storyWord: 32, storyScene: 33,
  pattern: 34, storyCove: 35, preset: 36, reset: 37, pickLetter: 38, helpTap: 39,
} as const;
export type ReqId = (typeof REQ)[keyof typeof REQ];

export const EV = {
  askLetter: 1, found: 2, anchor: 3, other: 4, askWord: 5, pick: 6, dock: 7, blend: 8, word: 9,
  hatch: 10, greet: 11, splash: 12, hint: 14, mode: 15, home: 16, next: 17, step: 18,
  askMissing: 19, askHunt: 20, huntGood: 21, huntWrong: 22, numGood: 24, diff: 25,
  biome: 26, waveSweep: 27, askDecode: 28, crateFlip: 29, stretch: 30, rescue: 31, decodeGood: 32,
  askStargrid: 33, stargridPeek: 34, askRocket: 35, rodBounce: 36, askDino: 37, seesawHint: 38,
  numStep: 41,
  heartStamp: 42, askHeart: 43, heartGood: 44, askStory: 45, storyWord: 46, unlockPage: 47,
  askPattern: 48, patternGood: 49, askStoryCove: 50, storyCoveGood: 51, helpCoach: 52,
} as const;
export type EvId = (typeof EV)[keyof typeof EV];

/** How many numbers follow in `cove.U` for the names in `WORLD` that are lists. */
export const LISTS = {
  unlocked: 18, huntWords: 6, stageAudio: 8, stageEncode: 8, stageDecode: 8, mathMastery: 10,
  wordToks: 4, patternSeq: 7,
} as const satisfies Partial<Record<WorldKey, number>>;
export type WorldListKey = keyof typeof LISTS;
export type WorldScalarKey = Exclude<WorldKey, WorldListKey>;

export interface CoveLayout {
  fLen: number;
  uLen: number;
  eventCap: number;
  eventStride: number;
  letter: number;
  letterCap: number;
  letterStride: number;
  stageLayoutLen: number;
}

export interface LayoutRect {
  x: number;
  y: number;
  width: number;
  height: number;
  isShown: boolean;
}

export interface PageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SeatLayout {
  x: number;
  y: number;
  width: number;
  carrierHeight: number;
  boxHeight: number;
  tilt: number;
}

export interface StageLayout {
  hero: LayoutRect;
  bubble: LayoutRect;
  book: LayoutRect;
  page: PageRect;
  board: LayoutRect;
  dino: PageRect;
  seats: SeatLayout[];
}

export type CoveEvent = [number, number, number, number];

export type CoveState = {
  shutterOpen: boolean;
  waveSweep: number;
  seesawTilt: number;
} & Record<WorldScalarKey, number> & Record<WorldListKey, number[]>;

export interface Cove {
  layout: CoveLayout;
  F: Float32Array;
  U: Uint32Array;
  stageLayout(
    width: number,
    height: number,
    world: number,
    mode: number,
    submode: number,
    choiceCount: number,
    areBlocks: boolean,
  ): StageLayout;
  init(seed: number): void;
  step(dt: number, req: number, arg: number): CoveEvent[];
}

interface WasmExports {
  memory: WebAssembly.Memory;
  __wasm_call_ctors?: () => void;
  blood_alloc: (bytes: number, align: number) => number;
  cove_layout: (outPtr: number, outLen: number) => number;
  cove_stage_layout: (
    vw: number,
    vh: number,
    world: number,
    mode: number,
    submode: number,
    choiceCount: number,
    areBlocks: number,
    outPtr: number,
    outLen: number,
  ) => number;
  cove_init: (seed: number, fPtr: number, fLen: number, uPtr: number, uLen: number) => number;
  cove_step: (
    dt: number,
    req: number,
    arg: number,
    fPtr: number,
    fLen: number,
    uPtr: number,
    uLen: number,
    evPtr: number,
    evLen: number,
  ) => number;
}

const LIST_KEYS = new Set<string>(Object.keys(LISTS));

/** Precomputed `cove.U` indices for every field in `readState()` except `WORLD.frame`. */
export const STATE_U_OFFSETS: readonly number[] = (() => {
  const offsets: number[] = [];
  for (const [name, at] of Object.entries(WORLD) as [WorldKey, number][]) {
    if (name === 'frame') continue;
    const count = LIST_KEYS.has(name) ? LISTS[name as WorldListKey] : 1;
    for (let i = 0; i < count; i++) offsets.push(at + i);
  }
  return offsets;
})();

/** Copies what the page shows out of the rules' memory, by the names in `WORLD`. */
export function readState({ F, U }: Pick<Cove, 'F' | 'U'>): CoveState {
  const state = {
    shutterOpen: F[FRAME.shutterOpen] >= 0.5,
    // Rounded, so that the page changes only when a child could see it.
    waveSweep: Math.round(F[FRAME.waveSweep] * 8) / 8,
    seesawTilt: Math.round(F[FRAME.seesawTilt] * 20) / 20,
  } as Record<string, boolean | number | number[]>;
  for (const [name, at] of Object.entries(WORLD) as [WorldKey, number][]) {
    state[name] = LIST_KEYS.has(name)
      ? Array.from(U.subarray(at, at + LISTS[name as WorldListKey]))
      : U[at];
  }
  return state as CoveState;
}

export async function loadCove(url = './cove.wasm'): Promise<Cove> {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`cove.wasm: HTTP ${res.status}`);
  const { instance } = await WebAssembly.instantiate(await res.arrayBuffer(), {});
  const wasm = instance.exports as unknown as WasmExports;
  wasm.__wasm_call_ctors?.();

  const alloc = (bytes: number): number => {
    const ptr = wasm.blood_alloc(bytes, 16) >>> 0;
    if (!ptr) throw new Error(`cove.wasm: could not allocate ${bytes} bytes`);
    return ptr;
  };

  const layoutPtr = alloc(LAYOUT_LENGTH * 4);
  if (wasm.cove_layout(layoutPtr, LAYOUT_LENGTH) !== LAYOUT_LENGTH) throw new Error('cove.wasm: bad layout');
  const L = Array.from(new Uint32Array(wasm.memory.buffer, layoutPtr, LAYOUT_LENGTH));
  if (L[0] !== MAGIC || L[1] !== ABI_VERSION || L[9] !== STAGE_LAYOUT_LENGTH) {
    throw new Error('cove.wasm: version mismatch, please rebuild');
  }
  const layout: CoveLayout = {
    fLen: L[2], uLen: L[3], eventCap: L[4], eventStride: L[5],
    letter: L[6], letterCap: L[7], letterStride: L[8],
    stageLayoutLen: L[9],
  };

  const ptr = {
    f: alloc(layout.fLen * 4),
    u: alloc(layout.uLen * 4),
    ev: alloc(layout.eventCap * layout.eventStride * 4),
    stageLayout: alloc(layout.stageLayoutLen * 4),
  };
  let buffer: ArrayBufferLike | null = null;
  let events: Int32Array;
  let stageLayoutOut: Float32Array;
  const cove: Cove = {
    layout,
    F: new Float32Array(0),
    U: new Uint32Array(0),
    stageLayout(width, height, world, mode, submode, choiceCount, areBlocks) {
      const n = wasm.cove_stage_layout(
        width, height, world, mode, submode, choiceCount, areBlocks ? 1 : 0,
        ptr.stageLayout, layout.stageLayoutLen,
      );
      refresh();
      if (n < 0) throw new Error(`cove_stage_layout failed: ${n}`);
      const s = stageLayoutOut;
      const seats: SeatLayout[] = [];
      for (let i = 0; i < 6; i++) {
        const o = 28 + i * 6;
        seats.push({ x: s[o], y: s[o + 1], width: s[o + 2], carrierHeight: s[o + 3], boxHeight: s[o + 4], tilt: s[o + 5] });
      }
      return {
        hero: { x: s[0], y: s[1], width: s[2], height: s[3], isShown: s[4] > 0.5 },
        bubble: { x: s[5], y: s[6], width: s[7], height: s[8], isShown: s[9] > 0.5 },
        book: { x: s[10], y: s[11], width: s[12], height: s[13], isShown: s[14] > 0.5 },
        page: { x: s[15], y: s[16], width: s[17], height: s[18] },
        board: { x: s[19], y: s[20], width: s[21], height: s[22], isShown: s[23] > 0.5 },
        dino: { x: s[24], y: s[25], width: s[26], height: s[27] },
        seats,
      };
    },
    init(seed) {
      if (wasm.cove_init(seed >>> 0, ptr.f, layout.fLen, ptr.u, layout.uLen) !== 0) {
        throw new Error('cove_init failed');
      }
      refresh();
    },
    step(dt, req, arg) {
      const n = wasm.cove_step(
        dt, req, arg,
        ptr.f, layout.fLen, ptr.u, layout.uLen, ptr.ev, events.length,
      );
      refresh();
      if (n < 0) throw new Error(`cove_step failed: ${n}`);
      const out: CoveEvent[] = [];
      for (let i = 0; i < n; i++) {
        const o = i * layout.eventStride;
        out.push([events[o], events[o + 1], events[o + 2], events[o + 3]]);
      }
      return out;
    },
  };

  function refresh(): void {
    if (wasm.memory.buffer === buffer) return;
    buffer = wasm.memory.buffer;
    cove.F = new Float32Array(buffer, ptr.f, layout.fLen);
    cove.U = new Uint32Array(buffer, ptr.u, layout.uLen);
    events = new Int32Array(buffer, ptr.ev, layout.eventCap * layout.eventStride);
    stageLayoutOut = new Float32Array(buffer, ptr.stageLayout, layout.stageLayoutLen);
  }

  refresh();
  return cove;
}
