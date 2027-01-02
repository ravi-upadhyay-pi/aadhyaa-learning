/** Every word the game teaches. The rules name a word by its place in `WORD_BANK`. */
import { TWO_LETTER_SOUNDS } from './tiles.ts';

export const WORD_BANK: readonly string[] = [
  'cat', 'hat', 'bat', 'van', 'dog', 'fox', 'pot', 'sun', 'bug', 'bus',
  'cup', 'pig', 'wig', 'bin', 'hen', 'bed', 'jet', 'net',
  'map', 'pen', 'mop', 'rug', 'box', 'cap',
  'apple', 'ball', 'boat', 'cake', 'car', 'drum', 'duck', 'egg',
  'fish', 'frog', 'gift', 'goat', 'grapes', 'heart', 'igloo', 'jam',
  'jar', 'key', 'king', 'kite', 'leaf', 'lion', 'lollipop', 'moon',
  'nest', 'octopus', 'queen', 'ring', 'rocket', 'sock', 'star', 'tent',
  'turtle', 'umbrella', 'vase', 'vest', 'web', 'whale', 'yo-yo', 'zebra',
  'ship', 'chin', 'moth', 'sat', 'sip', 'mat', 'man', 'rat',
];

/** Spelling one of these words for the first time hatches its critter. */
export const CRITTER_WORDS: readonly string[] = WORD_BANK.slice(0, 18);

/** A word that starts with each letter, or ends with it for x. */
export const ANCHORS: Record<string, string> = {
  a: 'apple', b: 'bug', c: 'cat', d: 'dog', e: 'egg', f: 'fox', g: 'gift', h: 'hat', i: 'igloo', j: 'jet',
  k: 'kite', l: 'lollipop', m: 'moon', n: 'net', o: 'octopus', p: 'pig', q: 'queen', r: 'ring', s: 'sun',
  t: 'turtle', u: 'umbrella', v: 'van', w: 'wig', x: 'box', y: 'yo-yo', z: 'zebra',
};

export interface HeartWord {
  word: string;
  mask: number;
  sentence: string;
}

/** Sight words. Bit `n` of `mask` is set when sound `n` has to be remembered. */
export const HEART_WORDS: readonly HeartWord[] = [
  { word: 'the', mask: 2, sentence: 'The sun is up.' },
  { word: 'is', mask: 2, sentence: 'Pat is on a mat.' },
  { word: 'a', mask: 1, sentence: 'See a bug on a cap.' },
  { word: 'and', mask: 0, sentence: 'A cat and a dog sat.' },
  { word: 'can', mask: 0, sentence: 'A frog can hop!' },
  { word: 'see', mask: 2, sentence: 'We can see the ship.' },
  { word: 'my', mask: 2, sentence: 'My red hat is here.' },
  { word: 'to', mask: 2, sentence: 'We go to the van.' },
  { word: 'we', mask: 2, sentence: 'We like to dig.' },
  { word: 'like', mask: 8, sentence: 'We like the green frog.' },
  { word: 'said', mask: 2, sentence: 'Sam said the tent is fun.' },
  { word: 'was', mask: 6, sentence: 'The bug was on the rug.' },
  { word: 'here', mask: 8, sentence: 'Here we go!' },
  { word: 'go', mask: 2, sentence: 'We go to the van.' },
  { word: 'have', mask: 8, sentence: 'The frogs have a gift.' },
  { word: 'you', mask: 6, sentence: 'Can you see the king?' },
];

export const lettersOnly = (text: string): string => text.toLowerCase().replace(/[^a-z]/g, '');

/** Splits a word into its sounds: `fish` gives `f`, `i`, `sh`. */
export function splitSounds(word: string): string[] {
  const letters = lettersOnly(word);
  const sounds: string[] = [];
  for (let i = 0; i < letters.length; ) {
    const pair = letters.slice(i, i + 2);
    const sound = TWO_LETTER_SOUNDS.has(pair) ? pair : letters[i];
    sounds.push(sound);
    i += sound.length;
  }
  return sounds;
}

export function firstSound(word: string): string {
  return lettersOnly(word).startsWith('qu') ? 'qu' : splitSounds(word)[0];
}

const SPOKEN_AS: Record<string, string> = { c: 'k', q: 'kw', x: 'ks' };

/** How a sound is written between slashes for a grown-up. */
export const spokenAs = (sound: string): string => SPOKEN_AS[sound] ?? sound;

export const capitalize = (word: string): string => word[0].toUpperCase() + word.slice(1);

/**
 * Where two words differ, as a place in each word. When neither word has a sound that the other
 * lacks, `place` says where to look.
 */
export function findDifference(word: string, otherWord: string, place: number): { place: number; otherPlace: number } {
  const [sounds, otherSounds] = [splitSounds(word), splitSounds(otherWord)];
  const missing = sounds.findIndex((sound) => !otherSounds.includes(sound));
  const extra = otherSounds.findIndex((sound) => !sounds.includes(sound));
  return {
    place: missing >= 0 ? missing : Math.max(0, Math.min(place, sounds.length - 1)),
    otherPlace: extra >= 0 ? extra : Math.max(0, Math.min(place, otherSounds.length - 1)),
  };
}
