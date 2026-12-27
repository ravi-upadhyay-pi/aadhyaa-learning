/**
 * Pure-JS alphabet & Material Separation Pact color constants for Letter Cove.
 */
export const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const VOWELS = 'aeiou';
const HEART_BADGE_ID = 220;

const CONSONANT_INK = '#1B568A';
const VOWEL_INK = '#C92F46';
const DIGRAPH_INK = '#63349E';
const NUMERAL_INK = '#1E2E4A';
const HEART_INK = '#E02D4B';

export const ROD_COLORS = [
  0xE84A38, // 1
  0xF48C25, // 2
  0xFFC636, // 3
  0x3CB049, // 4
  0x20A8A0, // 5
  0x8B5CF6, // 6
  0xEC4899, // 7
  0x3B66D4, // 8
  0x64748B, // 9
  0xFFF6E3, // 10
];

export const letterColor = (id) => {
  if (id === HEART_BADGE_ID) return HEART_INK;
  if (id >= 301 && id <= 310) return `#${ROD_COLORS[id - 301].toString(16).padStart(6, '0')}`;
  if (id >= 200 && id <= 219) return DIGRAPH_INK;
  if (id >= 100 && id <= 150) return NUMERAL_INK;
  return VOWELS.includes(LETTERS[id]) ? VOWEL_INK : CONSONANT_INK;
};
