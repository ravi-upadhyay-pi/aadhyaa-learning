/** What the rules' tile numbers mean, and the colors that go with them. */
export const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
export const HEART_TILE = 220;

const TWO_LETTER_TILES: Record<number, string> = { 200: 'sh', 201: 'ch', 202: 'th', 203: 'ck', 204: 'ng', 210: 'ai' };
export const TWO_LETTER_SOUNDS = new Set(Object.values(TWO_LETTER_TILES));

export interface TileMeaning {
  sound?: string;
  number?: number;
  block?: number;
  heart?: true;
}

/** Returns `{ sound }`, `{ number }`, `{ block }`, `{ heart }`, or `{}` when there is no tile. */
export function readTile(id: number): TileMeaning {
  if (id === HEART_TILE) return { heart: true };
  if (id > 300) return { block: id - 300 };
  if (id in TWO_LETTER_TILES) return { sound: TWO_LETTER_TILES[id] };
  if (id >= 100) return { number: id - 100 };
  return id >= 0 ? { sound: LETTERS[id] } : {};
}

export const TILE_INK = '#1F3654';
export const NUMBER_INK = '#1E2E4A';
const [VOWEL_INK, CONSONANT_INK, TWO_LETTER_INK] = ['#C92F46', '#1B568A', '#63349E'];

/** Vowels, consonants, and two-letter sounds each have their own color. */
export function soundInk(sound: string): string {
  if (sound.length === 2) return TWO_LETTER_INK;
  return 'aeiou'.includes(sound.toLowerCase()) ? VOWEL_INK : CONSONANT_INK;
}

/** The color of a number block, wrapping smoothly across 1 to 20. */
const BLOCK_COLORS = [
  '#E84A38', '#F48C25', '#FFC636', '#3CB049', '#20A8A0',
  '#8B5CF6', '#EC4899', '#3B66D4', '#64748B', '#0F766E',
];
export const blockColor = (length: number): string =>
  BLOCK_COLORS[(((length - 1) % BLOCK_COLORS.length) + BLOCK_COLORS.length) % BLOCK_COLORS.length];
