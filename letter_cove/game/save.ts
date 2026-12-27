/** Keeps a child's progress between visits. */
import { type Cove, EV, REQ, WORLD, type WorldKey, readState } from '../shared/bridge.ts';
import { forgetSaved, readSaved, writeSaved } from '../shared/storage.ts';
import { CRITTER_WORDS } from '../shared/words.ts';

const SAVE_KEY = 'letter-cove-v2';
const FIRST_SAVE_KEY = 'letter-cove-v1';

/** What is saved, by its name in `WORLD`. */
const SAVED = [
  'diff', 'stage', 'mathSkill', 'heartUnlockedMask', 'unlockedPages', 'agePreset',
  'stageAudio', 'stageEncode', 'stageDecode', 'mathMastery',
] as const satisfies readonly WorldKey[];

interface SavedProgress {
  v?: number;
  hatched: number;
  cursor: number;
  diff?: number;
  stage?: number;
  mathSkill?: number;
  heartUnlockedMask?: number;
  unlockedPages?: number;
  agePreset?: number;
  stageAudio?: number[];
  stageEncode?: number[];
  stageDecode?: number[];
  mathMastery?: number[];
}

/** The events after which there is something new to save. */
export const PROGRESS_EVENTS = new Set<number>([
  EV.askLetter, EV.askHeart, EV.hatch, EV.decodeGood, EV.heartGood, EV.numGood, EV.patternGood,
  EV.storyCoveGood, EV.unlockPage, EV.biome, EV.diff,
]);

export function saveProgress(cove: Pick<Cove, 'F' | 'U'>): void {
  const state = readState(cove);
  const hatched = CRITTER_WORDS.reduce((mask, _, i) => mask | (cove.U[WORLD.unlocked + i] << i), 0);
  // The cursor already points past the letter that is being asked for.
  const progress: Record<string, unknown> = { v: 2, hatched, cursor: Math.max(state.cursor - 1, 0) };
  for (const name of SAVED) progress[name] = state[name];
  writeSaved(SAVE_KEY, JSON.stringify(progress));
}

/** Continues from the saved progress, if there is any. */
export function restoreProgress(cove: Cove): void {
  const raw = readSaved(SAVE_KEY) ?? readSaved(FIRST_SAVE_KEY);
  const progress = raw ? parse(raw) : null;
  if (!progress) return;
  cove.step(1 / 60, REQ.restore, (progress.hatched & 0x3ffff) | ((progress.cursor & 0xfff) << 18));
  // Older saves have fewer names.
  for (const name of SAVED) {
    const value = progress[name];
    if (value !== undefined) cove.U.set(Array.isArray(value) ? value : [value], WORLD[name]);
  }
  if (progress.diff !== undefined) cove.U[WORLD.effDiff] = progress.diff;
}

export function forgetProgress(): void {
  forgetSaved(SAVE_KEY);
  forgetSaved(FIRST_SAVE_KEY);
}

/** Returns null for a save that was cut short or changed by hand. */
function parse(text: string): SavedProgress | null {
  try {
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as SavedProgress) : null;
  } catch {
    return null;
  }
}
