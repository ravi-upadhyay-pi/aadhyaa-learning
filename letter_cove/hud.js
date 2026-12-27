/**
 * Toybox Storybook HUD & Controls for Letter Cove (6-Biome Multi-World Edition).
 * Owns the 3-knob child dock, chapter beads, biome buoys, 2-second parent gate,
 * Grown-Up Harbor drawer, and mode-specific #fff6e3 boards & lower trays.
 */

export const BIOME = { reef: 0, city: 1, village: 2, space: 3, dino: 4, sanctuary: 5 };
export const MODE = {
  title: 0, safari: 1, words: 2, home: 3, missing: 4, hunt: 5, numbers: 6,
  worlds: 7, decode: 8, heart: 9, story: 10, stargrid: 11, rocket: 12,
  dino: 13, pattern: 14, storyCove: 15,
};
export const PHASE = {
  play: 0, collect: 1, cheer: 2, blend: 3, hatch: 4, parade: 5, travel: 6, readyBlend: 7,
};

const LETTERS_DEFAULT = 'abcdefghijklmnopqrstuvwxyz';
const VOWELS = 'aeiou';
const CONSONANT_PAINT = '#1B568A';
const VOWEL_PAINT = '#C92F46';
const DIGRAPH_PAINT = '#63349E';
const NUMERAL_PAINT = '#1E2E4A';
const ROD_HEX = [
  '#E84A38', '#F48C25', '#FFC636', '#3CB049', '#20A8A0',
  '#8B5CF6', '#EC4899', '#3B66D4', '#64748B', '#FFF6E3',
];
export const VALLEY_ICON_NAMES = ['Fern', 'Egg', 'Amber', 'Shell', 'Berry'];

const PHONEME_TEXT = { c: 'k', q: 'kw', x: 'ks' };

const DIGRAPH_STR = { 200: 'sh', 201: 'ch', 202: 'th', 203: 'ck', 204: 'ng', 210: 'ai' };
const TWO_LETTER_TOKENS = new Set(['sh', 'ch', 'th', 'ck', 'ng', 'ai']);

const WORD_BANK_FALLBACK = [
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

export const HEART_WORDS = [
  { word: 'the', toks: [202, 4], mask: 2, sentence: 'The sun is up.' },
  { word: 'is', toks: [8, 18], mask: 2, sentence: 'Pat is on a mat.' },
  { word: 'a', toks: [0], mask: 1, sentence: 'See a bug on a cap.' },
  { word: 'and', toks: [0, 13, 3], mask: 0, sentence: 'A cat and a dog sat.' },
  { word: 'can', toks: [2, 0, 13], mask: 0, sentence: 'A frog can hop!' },
  { word: 'see', toks: [18, 4, 4], mask: 2, sentence: 'We can see the ship.' },
  { word: 'my', toks: [12, 24], mask: 2, sentence: 'My red hat is here.' },
  { word: 'to', toks: [19, 14], mask: 2, sentence: 'We go to the van.' },
  { word: 'we', toks: [22, 4], mask: 2, sentence: 'We like to dig.' },
  { word: 'like', toks: [11, 8, 10, 4], mask: 8, sentence: 'We like the green frog.' },
  { word: 'said', toks: [18, 210, 3], mask: 2, sentence: 'Sam said the tent is fun.' },
  { word: 'was', toks: [22, 0, 18], mask: 6, sentence: 'The bug was on the rug.' },
  { word: 'here', toks: [7, 4, 17, 4], mask: 8, sentence: 'Here we go!' },
  { word: 'go', toks: [6, 14], mask: 2, sentence: 'We go to the van.' },
  { word: 'have', toks: [7, 0, 21, 4], mask: 8, sentence: 'The frogs have a gift.' },
  { word: 'you', toks: [24, 14, 20], mask: 6, sentence: 'Can you see the king?' },
];

export const STORY_CORPUS = [
  {
    id: 0, stage: 1, title: 'Pat and the Tin',
    text: 'Pat sat in a pit. A pin is in a tin.',
    lines: [
      ['Pat', 'sat', 'in', 'a', 'pit.'],
      ['A', 'pin', 'is', 'in', 'a', 'tin.'],
    ],
    targetMask: (1 << 3) | (1 << 5) | (1 << 7) | (1 << 9),
    correctScene: 0,
    scenes: [
      { key: 'scene:pat+pin+tin|meadow', label: 'Pat by tin and pin' },
      { key: 'scene:pat+bus|meadow', label: 'Pat in a bus' },
      { key: 'scene:dog+pot|meadow', label: 'Dog by a pot' },
    ],
  },
  {
    id: 1, stage: 2, title: 'Dog and Pig',
    text: 'The dog and the pig sit on a mat. Sam is on the map.',
    lines: [
      ['The', 'dog', 'and', 'the', 'pig'],
      ['sit', 'on', 'a', 'mat.'],
      ['Sam', 'is', 'on', 'the', 'map.'],
    ],
    targetMask: (1 << 2) | (1 << 10),
    correctScene: 0,
    scenes: [
      { key: 'scene:dog+pig+mat|meadow', label: 'Dog and pig on mat' },
      { key: 'scene:dog+pig+pot|meadow', label: 'Dog and pig by pot' },
      { key: 'scene:fox+hen+map|meadow', label: 'Fox and hen on map' },
    ],
  },
  {
    id: 2, stage: 3, title: 'My Red Hen',
    text: 'My red hen is in the pen. The fox can see my hen.',
    lines: [
      ['My', 'red', 'hen', 'is', 'in', 'the', 'pen.'],
      ['The', 'fox', 'can', 'see', 'my', 'hen.'],
    ],
    targetMask: (1 << 0) | (1 << 10) | (1 << 11),
    correctScene: 1,
    scenes: [
      { key: 'scene:pig+hat|meadow', label: 'Pig in a hat' },
      { key: 'scene:hen+fox|meadow', label: 'Fox sees red hen' },
      { key: 'scene:bug+bus|meadow', label: 'Bug on a bus' },
    ],
  },
  {
    id: 3, stage: 3, title: 'Bug on a Rug',
    text: 'A bug is on the rug. The cub can hop on the bus.',
    lines: [
      ['A', 'bug', 'is', 'on', 'the', 'rug.'],
      ['The', 'cub', 'can', 'hop', 'on', 'the', 'bus.'],
    ],
    targetMask: (1 << 0) | (1 << 2),
    correctScene: 2,
    scenes: [
      { key: 'scene:bug+cup|meadow', label: 'Bug in a cup' },
      { key: 'scene:hen+bed|meadow', label: 'Hen on a bed' },
      { key: 'scene:bug+rug+bus|meadow', label: 'Bug on rug & bus' },
    ],
  },
  {
    id: 4, stage: 4, title: 'To the Van',
    text: 'We go to the van. The fox and the dog can hop in.',
    lines: [
      ['We', 'go', 'to', 'the', 'van.'],
      ['The', 'fox', 'and', 'the', 'dog'],
      ['can', 'hop', 'in.'],
    ],
    targetMask: (1 << 0) | (1 << 1) | (1 << 2),
    correctScene: 0,
    scenes: [
      { key: 'scene:van+fox+dog|meadow', label: 'Fox & dog in van' },
      { key: 'scene:jet+cat|sky', label: 'Cat by a jet' },
      { key: 'scene:boat+pig|water', label: 'Pig in a boat' },
    ],
  },
  {
    id: 5, stage: 5, title: 'King on the Ship',
    text: 'The king can see a fish on the ship. The duck has a sock.',
    lines: [
      ['The', 'king', 'can', 'see', 'a', 'fish'],
      ['on', 'the', 'ship.'],
      ['The', 'duck', 'has', 'a', 'sock.'],
    ],
    targetMask: (1 << 0) | (1 << 3) | (1 << 7),
    correctScene: 1,
    scenes: [
      { key: 'scene:moth+hat|night', label: 'Moth on a hat' },
      { key: 'scene:king+fish+ship+duck+sock|water', label: 'King, fish, ship & duck' },
      { key: 'scene:frog+drum|meadow', label: 'Frog on a drum' },
    ],
  },
  {
    id: 6, stage: 6, title: 'Green Frog',
    text: 'We like the green frog on the drum. Sam said the tent is fun.',
    lines: [
      ['We', 'like', 'the', 'green', 'frog'],
      ['on', 'the', 'drum.'],
      ['Sam', 'said', 'the', 'tent', 'is', 'fun.'],
    ],
    targetMask: (1 << 1) | (1 << 9),
    correctScene: 0,
    scenes: [
      { key: 'scene:frog+drum+tent|meadow', label: 'Frog on drum by tent' },
      { key: 'scene:duck+sock+ship|water', label: 'Duck & sock on ship' },
      { key: 'scene:fox+box|meadow', label: 'Fox in a box' },
    ],
  },
  {
    id: 7, stage: 7, title: 'Gift in the Nest',
    text: 'Here we go! The frog and the duck have a gift in the nest.',
    lines: [
      ['Here', 'we', 'go!'],
      ['The', 'frog', 'and', 'the', 'duck'],
      ['have', 'a', 'gift', 'in', 'the', 'nest.'],
    ],
    targetMask: (1 << 0) | (1 << 8),
    correctScene: 2,
    scenes: [
      { key: 'scene:cat+mat|meadow', label: 'Cat on a mat' },
      { key: 'scene:king+ship|water', label: 'King on a ship' },
      { key: 'scene:frog+duck+gift+nest|meadow', label: 'Frog & duck with gift' },
    ],
  },
];

export const STORY_COVE_PROBLEMS = [
  {
    id: 0, isSub: false, a: 2, b: 1, ans: 3, noun: 'cat', nounPlural: 'cats',
    setupLines: [['2', 'cats', 'sit', 'in', 'the', 'sun.'], ['1', 'cat', 'hops', 'in.']],
    spoken: 'Two cats sit in the sun. One more cat hops in. How many cats in all?',
    question: 'How many cats in all?',
  },
  {
    id: 1, isSub: false, a: 3, b: 2, ans: 5, noun: 'pig', nounPlural: 'pigs',
    setupLines: [['3', 'pigs', 'sit', 'in', 'a', 'pen.'], ['2', 'pigs', 'trot', 'in.']],
    spoken: 'Three pigs sit in a pen. Two more pigs trot in. How many pigs in all?',
    question: 'How many pigs in all?',
  },
  {
    id: 2, isSub: true, a: 4, b: 2, ans: 2, noun: 'bug', nounPlural: 'bugs',
    setupLines: [['4', 'bugs', 'sit', 'on', 'a', 'log.'], ['2', 'bugs', 'hop', 'off.']],
    spoken: 'Four bugs sit on a log. Two bugs hop off. How many bugs now?',
    question: 'How many bugs now?',
  },
  {
    id: 3, isSub: false, a: 3, b: 2, ans: 5, noun: 'hen', nounPlural: 'hens',
    setupLines: [['3', 'red', 'hens', 'sit', 'in', 'the', 'sun.'], ['2', 'hens', 'hop', 'in.']],
    spoken: 'Three red hens sit in the sun. Two hens hop in. How many hens in all?',
    question: 'How many hens in all?',
  },
  {
    id: 4, isSub: true, a: 5, b: 2, ans: 3, noun: 'frog', nounPlural: 'frogs',
    setupLines: [['5', 'frogs', 'sit', 'on', 'a', 'mat.'], ['2', 'frogs', 'hop', 'off.']],
    spoken: 'Five green frogs sit on a mat. Two frogs hop off. How many frogs now?',
    question: 'How many frogs now?',
  },
  {
    id: 5, isSub: false, a: 4, b: 3, ans: 7, noun: 'duck', nounPlural: 'ducks',
    setupLines: [['4', 'ducks', 'swim', 'at', 'the', 'pond.'], ['3', 'ducks', 'swim', 'in.']],
    spoken: 'Four ducks swim at the pond. Three more ducks swim in. How many ducks in all?',
    question: 'How many ducks in all?',
  },
  {
    id: 6, isSub: true, a: 3, b: 3, ans: 0, noun: 'bug', nounPlural: 'bugs',
    setupLines: [['3', 'bugs', 'sit', 'on', 'a', 'cup.'], ['3', 'bugs', 'hop', 'off.']],
    spoken: 'Three bugs sit on a cup. Three bugs hop off. How many bugs now?',
    question: 'How many bugs now?',
  },
];

export function tokenizeWord(wordStr) {
  const s = String(wordStr || '').toLowerCase().replace(/[^a-z]/g, '');
  const out = [];
  for (let i = 0; i < s.length; ) {
    const pair = s.slice(i, i + 2);
    if (pair.length === 2 && TWO_LETTER_TOKENS.has(pair)) {
      out.push(pair);
      i += 2;
    } else {
      out.push(s[i]);
      i += 1;
    }
  }
  return out;
}

export function wordOnsetGrapheme(wordStr) {
  const toks = tokenizeWord(wordStr);
  if (!toks.length) return 'a';
  if (toks[0] === 'q' && String(wordStr).toLowerCase().startsWith('qu')) return 'qu';
  return toks[0];
}

function tokenToLabel(tok) {
  if (typeof tok === 'string') return tok;
  if (tok === 220) return '\u2764';
  if (DIGRAPH_STR[tok]) return DIGRAPH_STR[tok];
  if (tok >= 100 && tok <= 150) return tok - 100;
  if (tok >= 0 && tok < 26) return LETTERS_DEFAULT[tok];
  return '?';
}

const ANCHOR_WORDS = {
  a: 'apple', b: 'bug', c: 'cat', d: 'dog', e: 'egg', f: 'fox', g: 'gift',
  h: 'hat', i: 'igloo', j: 'jet', k: 'kite', l: 'lollipop', m: 'moon', n: 'net',
  o: 'octopus', p: 'pig', q: 'queen', r: 'ring', s: 'sun', t: 'turtle',
  u: 'umbrella', v: 'van', w: 'wig', x: 'box', y: 'yo-yo', z: 'zebra',
};

const ACTIVITY_META = {
  [MODE.safari]: { name: 'Letter Sounds', color: '#1f9a92' },
  [MODE.hunt]: { name: 'Starts With...', color: '#1f9a92' },
  [MODE.words]: { name: 'Spell the Word', color: '#e8503a' },
  [MODE.missing]: { name: 'Missing Letter', color: '#e8503a' },
  [MODE.decode]: { name: 'Read the Word', color: '#d0397c' },
  [MODE.heart]: { name: 'Sight Words', color: '#d0397c' },
  [MODE.story]: { name: 'Story Spotter', color: '#d0397c' },
  [MODE.numbers]: { name: 'Count & Numbers', color: '#3f62c4' },
  [MODE.stargrid]: { name: 'Count & Numbers', color: '#3f62c4' },
  [MODE.rocket]: { name: 'Number Blocks', color: '#3f62c4' },
  [MODE.dino]: { name: 'Compare & Story Math', color: '#dc8a12' },
  [MODE.pattern]: { name: 'Patterns', color: '#dc8a12' },
  [MODE.storyCove]: { name: 'Story Math', color: '#dc8a12' },
  [MODE.home]: { name: 'My Critters', color: '#24a86e' },
};

const BIOME_META = [
  { name: 'Letter Sounds', color: '#1f9a92' },
  { name: 'Spell the Word', color: '#e8503a' },
  { name: 'Read the Word', color: '#d0397c' },
  { name: 'Count & Numbers', color: '#3f62c4' },
  { name: 'Patterns & Math', color: '#dc8a12' },
  { name: 'My Critters', color: '#24a86e' },
];

const BIOME_BUOYS = [
  [
    { mode: MODE.safari, label: 'Letter Safari', icon: 'sail' },
    { mode: MODE.hunt, label: 'Bubble Hunt', icon: 'hunt' },
  ],
  [
    { mode: MODE.words, altMode: MODE.missing, label: 'Word Train', icon: 'train' },
    { mode: MODE.decode, label: 'Mystery Crates', icon: 'crate' },
  ],
  [
    { mode: MODE.heart, label: 'Heart Bakery', icon: 'heart' },
    { mode: MODE.story, label: 'Storybook', icon: 'book' },
  ],
  [
    { mode: MODE.stargrid, label: 'Star-Grid', icon: 'star' },
    { mode: MODE.rocket, label: 'Numberblocks', icon: 'rocket' },
  ],
  [
    { mode: MODE.dino, label: 'Dino Wagons', icon: 'dino' },
    { mode: MODE.pattern, label: 'Patterns', icon: 'pattern' },
  ],
];

const WORLD_CARDS = [
  { biome: BIOME.reef, name: 'Coral Reef', img: './img/world_reef.webp' },
  { biome: BIOME.city, name: 'Toy City', img: './img/world_city.webp' },
  { biome: BIOME.village, name: 'Village', img: './img/world_village.webp' },
  { biome: BIOME.space, name: 'Moonbase', img: './img/world_space.webp' },
  { biome: BIOME.dino, name: 'Dino Valley', img: './img/world_dino.webp' },
];

const READING_STAGES = [
  '0 · Oral Lagoon',
  '1 · s a t p i n',
  '2 · o m d g c k',
  '3 · e u r h b f l',
  '4 · j v w x y z qu',
  '5 · Digraphs',
  '6 · Blends',
  '7 · Fluency',
];

const MATH_SKILLS = [
  '0 · Subitize 1-5',
  '1 · 10-Frames',
  '2 · Compare Qty',
  '3 · Bonds to 5',
  '4 · Bonds to 10',
  '5 · Subtract & 0',
  '6 · Patterns',
  '7 · Skip 2/5/10',
  '8 · Teens 11-20',
  '9 · Story Cove',
];

const MASTERY_BADGES = [
  'Seed \u{1F331}',
  'Sprout \u{1F33F}',
  'Bloom \u{1F338}',
  'Star \u2B50',
];

// Ball-and-stick Montessori letterforms matching blocks.js (single-story a and g).
const arc = (cx, cy, rx, a, b, ry = rx) => Array.from({ length: 25 }, (_, i) => {
  const t = ((a + ((b - a) * i) / 24) * Math.PI) / 180;
  return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
});
const bowl = arc(0.5, 0.5, 0.5, 0, 360);
const hump = (x, r) => [[x, 0], [x, 1 - r], ...arc(x + r, 1 - r, r, 180, 0), [x + 2 * r, 0]];

const STROKES = {
  a: [bowl, [[1, 1], [1, 0]]],
  b: [[[0, 1.85], [0, 0]], bowl],
  c: [arc(0.5, 0.5, 0.5, 48, 312)],
  d: [bowl, [[1, 1.85], [1, 0]]],
  e: [[[0.02, 0.52], ...arc(0.5, 0.5, 0.5, 2, 312)]],
  f: [[...arc(0.6, 1.5, 0.35, 35, 180), [0.25, 0]], [[-0.1, 1], [0.66, 1]]],
  g: [bowl, [[1, 1], [1, -0.32], ...arc(0.5, -0.32, 0.5, 0, -145)]],
  h: [[[0, 1.85], [0, 0]], hump(0, 0.44)],
  i: [[[0, 1], [0, 0]], [[0, 1.5], [0, 1.5]]],
  j: [[[0.4, 1], [0.4, -0.4], ...arc(0.02, -0.4, 0.38, 0, -130)], [[0.4, 1.5], [0.4, 1.5]]],
  k: [[[0, 1.85], [0, 0]], [[0.74, 1], [0, 0.36]], [[0.27, 0.6], [0.8, 0]]],
  l: [[[0, 1.85], [0, 0]]],
  m: [[[0, 1], [0, 0]], hump(0, 0.36), hump(0.72, 0.36)],
  n: [[[0, 1], [0, 0]], hump(0, 0.44)],
  o: [bowl],
  p: [[[0, 1], [0, -0.8]], bowl],
  q: [bowl, [[1, 1], [1, -0.8], [1.24, -0.58]]],
  r: [[[0, 1], [0, 0]], [[0, 0.56], ...arc(0.44, 0.56, 0.44, 180, 48)]],
  s: [[...arc(0.4, 0.755, 0.33, 38, 270, 0.245), ...arc(0.4, 0.255, 0.36, 90, -142, 0.255)]],
  t: [[[0.3, 1.55], [0.3, 0]], [[-0.08, 1], [0.68, 1]]],
  u: [[[0, 1], [0, 0.44], ...arc(0.44, 0.44, 0.44, 180, 360), [0.88, 1]], [[0.88, 1], [0.88, 0]]],
  v: [[[0, 1], [0.44, 0], [0.88, 1]]],
  w: [[[0, 1], [0.34, 0], [0.68, 0.94], [1.02, 0], [1.36, 1]]],
  x: [[[0, 1], [0.84, 0]], [[0.84, 1], [0, 0]]],
  y: [[[0, 1], [0.45, 0.04]], [[0.9, 1], [0.12, -0.8]]],
  z: [[[0.02, 1], [0.8, 1], [0, 0], [0.84, 0]]],
};

const DIGITS = {
  0: [arc(0.42, 0.7, 0.4, 0, 360, 0.68)],
  1: [[[0.18, 1.1], [0.44, 1.38], [0.44, 0]], [[0.18, 0], [0.7, 0]]],
  2: [[[0.08, 1.05], ...arc(0.42, 1.04, 0.34, 165, -20, 0.34), [0.06, 0], [0.78, 0]]],
  3: [[...arc(0.40, 1.04, 0.33, 150, -90, 0.33)], [...arc(0.40, 0.36, 0.36, 90, -155, 0.36)]],
  4: [[[0.62, 0], [0.62, 1.38], [0.06, 0.44], [0.80, 0.44]]],
  5: [[[0.72, 1.36], [0.16, 1.36], [0.12, 0.82], ...arc(0.42, 0.44, 0.38, 125, -145, 0.44)]],
  6: [[...arc(0.46, 0.96, 0.38, 55, 195, 0.42), [0.08, 0.42], ...arc(0.44, 0.42, 0.36, 180, 540, 0.42)]],
  7: [[[0.08, 1.36], [0.76, 1.36], [0.28, 0]]],
  8: [[arc(0.42, 1.04, 0.30, 0, 360, 0.32)], [arc(0.42, 0.38, 0.36, 0, 360, 0.38)]].flat(),
  9: [[arc(0.42, 0.94, 0.35, 0, 360, 0.38)], [[[0.77, 0.94], [0.77, 0.42], ...arc(0.42, 0.38, 0.35, 0, -145, 0.38)]]].flat(),
};

function glyphColor(chOrNum) {
  if (typeof chOrNum === 'number') return NUMERAL_PAINT;
  const raw = String(chOrNum || '').toLowerCase();
  if (TWO_LETTER_TOKENS.has(raw) || raw.length === 2) return DIGRAPH_PAINT;
  if (VOWELS.includes(raw)) return VOWEL_PAINT;
  return LETTERS_DEFAULT.includes(raw) ? CONSONANT_PAINT : '#5b3a22';
}

function renderGlyphSvg(value) {
  if (value === 220 || value === '\u2764' || value === 'heart_badge') {
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 82S16 59 16 36a19 19 0 0 1 34-11A19 19 0 0 1 84 36c0 23-34 46-34 46z" fill="#e23c6c" stroke="#8a1a3d" stroke-width="5" stroke-linejoin="round"/></svg>';
  }
  if (typeof value === 'number') {
    const label = String(value);
    const glyphs = [...label].map((d) => DIGITS[d]).filter(Boolean);
    const gap = 0.24;
    const totalW = glyphs.length === 1 ? 0.85 : 1.94;
    const k = glyphs.length === 1 ? 44 : 33.5;
    const lw = glyphs.length === 1 ? 14.5 : 11.2;
    const ox = 50 - (totalW / 2) * k;
    const oy = 50 + 0.68 * k - 2;
    const color = glyphColor(value);
    const paths = [];
    glyphs.forEach((strokes, gi) => {
      const dx = gi * (0.85 + gap);
      for (const s of strokes) {
        const d = s.map(([x, y], i) => `${i ? 'L' : 'M'}${(ox + (x + dx) * k).toFixed(1)} ${(oy - y * k).toFixed(1)}`).join('');
        paths.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${lw}" stroke-linecap="round" stroke-linejoin="round"/>`);
      }
    });
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${paths.join('')}</svg>`;
  }

  const raw = String(value || '').toLowerCase();
  if (raw.length === 2 && STROKES[raw[0]] && STROKES[raw[1]]) {
    return `<svg viewBox="0 0 176 100" aria-hidden="true">${renderLetterPaths(raw[0], 44, DIGRAPH_PAINT)}${renderLetterPaths(raw[1], 132, DIGRAPH_PAINT)}</svg>`;
  }
  const strokes = STROKES[raw];
  if (!strokes) return '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${renderLetterPaths(raw, 50)}</svg>`;
}

function renderLetterPaths(ch, cx, colorOverride = null) {
  const strokes = STROKES[ch];
  if (!strokes) return '';
  const xs = strokes.flat().map((p) => p[0]);
  const ys = strokes.flat().map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min(48, 62 / Math.max(y1 - y0, 0.01), 62 / Math.max(x1 - x0, 0.01));
  const ox = cx - ((x0 + x1) / 2) * k;
  const oy = 48 + ((y0 + y1) / 2) * k;
  const lw = x1 - x0 > 1.1 ? 12.5 : 14.5;
  const color = colorOverride ?? glyphColor(ch);
  const parts = [];
  for (const s of strokes) {
    if (s.length === 2 && s[0][0] === s[1][0] && s[0][1] === s[1][1]) {
      const x = (ox + s[0][0] * k).toFixed(1);
      const y = (oy - s[0][1] * k).toFixed(1);
      parts.push(`<circle cx="${x}" cy="${y}" r="${(lw * 0.54).toFixed(1)}" fill="${color}"/>`);
    } else {
      const d = s.map(([x, y], i) => `${i ? 'L' : 'M'}${(ox + x * k).toFixed(1)} ${(oy - y * k).toFixed(1)}`).join('');
      parts.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${lw}" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
  }
  return parts.join('');
}

const PROP_SVGS = [
  // 0: Fern Leaf #2EA44F
  `<svg class="prop-ico" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 32V6" stroke="#1d6f33" stroke-width="2.4" stroke-linecap="round"/><path d="M18 7c-5 1-8 5-9 9 4-1 7-3 9-6 2 3 5 5 9 6-1-4-4-8-9-9z" fill="#2EA44F" stroke="#1d6f33" stroke-width="1.3" stroke-linejoin="round"/><path d="M18 14c-6 1-10 5-11 9 4-1 8-3 11-6 3 3 7 5 11 6-1-4-5-8-11-9z" fill="#3fc463" stroke="#1d6f33" stroke-width="1.3" stroke-linejoin="round"/><path d="M18 21c-5 1-9 4-10 8 4-1 7-2 10-5 3 3 6 4 10 5-1-4-5-7-10-8z" fill="#2EA44F" stroke="#1d6f33" stroke-width="1.3" stroke-linejoin="round"/></svg>`,
  // 1: Speckled Dino Egg #52C4B8
  `<svg class="prop-ico" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 4c-6.5 0-11 8.5-11 16.5C7 27.8 11.8 32 18 32s11-4.2 11-11.5C29 12.5 24.5 4 18 4z" fill="#52C4B8" stroke="#1e756c" stroke-width="1.8"/><circle cx="14" cy="14" r="2.1" fill="#fffdf5" opacity=".9"/><circle cx="21.5" cy="17" r="2.6" fill="#1e756c" opacity=".55"/><circle cx="15" cy="24" r="2.3" fill="#fffdf5" opacity=".85"/><circle cx="22" cy="25" r="1.6" fill="#1e756c" opacity=".5"/></svg>`,
  // 2: Amber Gem #F59E0B
  `<svg class="prop-ico" viewBox="0 0 36 36" aria-hidden="true"><polygon points="18,4 30,13 25,31 11,31 6,13" fill="#F59E0B" stroke="#9e5a04" stroke-width="1.8" stroke-linejoin="round"/><polygon points="18,4 24,14 18,31 12,14" fill="#ffd257" opacity=".72"/><polyline points="6,13 12,14 24,14 30,13" fill="none" stroke="#fff6d6" stroke-width="1.3"/></svg>`,
  // 3: Spiral Shell #F06578
  `<svg class="prop-ico" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 6c7.5 0 13 5.4 13 12.2C31 25.4 25.2 31 17.8 31 10.6 31 5 25.6 5 19c0-5.4 4.2-9.6 9.5-9.6 4.4 0 7.7 3.2 7.7 7.4 0 3.4-2.5 6-5.8 6-2.8 0-4.8-2-4.8-4.5" fill="#F06578" stroke="#9e2a3c" stroke-width="1.8" stroke-linecap="round"/><path d="M18 11c4.5 0 8 3.2 8 7.2 0 4.2-3.4 7.5-7.8 7.5" fill="none" stroke="#ffe1e6" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  // 4: Star Berry #8B5CF6
  `<svg class="prop-ico" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 5c1 2.2 3.2 3.8 5.6 4-1.5 2-2.2 3.2-5.6 3.2S13.9 11 12.4 9c2.4-.2 4.6-1.8 5.6-4z" fill="#2EA44F" stroke="#1d6f33" stroke-width="1.3" stroke-linejoin="round"/><circle cx="18" cy="21" r="10.5" fill="#8B5CF6" stroke="#4f29a8" stroke-width="1.8"/><path d="M18 14.5l1.6 3.4 3.7.5-2.7 2.6.7 3.7-3.3-1.8-3.3 1.8.7-3.7-2.7-2.6 3.7-.5z" fill="#ffe680" stroke="#a6680a" stroke-width="1" stroke-linejoin="round"/></svg>`,
];

const STAR_GEM_CORAL = `<svg class="prop-ico" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 3.2l4.4 9 9.9 1.4-7.2 7 1.7 9.9L18 25.8l-8.8 4.7 1.7-9.9-7.2-7 9.9-1.4z" fill="#ff7648" stroke="#a63112" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
const STAR_GEM_GOLD = `<svg class="prop-ico" viewBox="0 0 36 36" aria-hidden="true"><path d="M18 3.2l4.4 9 9.9 1.4-7.2 7 1.7 9.9L18 25.8l-8.8 4.7 1.7-9.9-7.2-7 9.9-1.4z" fill="#ffd247" stroke="#b5700f" stroke-width="1.8" stroke-linejoin="round"/></svg>`;

const ICON_SVGS = {
  sail: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M23 5v26H8C9 21 15 11 23 5z" fill="#fff6e3" stroke="#5b3a22" stroke-width="2.2" stroke-linejoin="round"/><path d="M27 11c7 4 11 11 12 20H27z" fill="#ffc23d" stroke="#5b3a22" stroke-width="2.2" stroke-linejoin="round"/><path d="M5 34h38c-1 6-5 9-10 9H15c-5 0-9-3-10-9z" fill="#e8503a" stroke="#5b3a22" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
  hunt: `<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="21" cy="21" r="13" fill="#fffdf6" stroke="#1f9a92" stroke-width="4"/><path d="M30.5 30.5l11 11" stroke="#8a5329" stroke-width="5.5"/><path d="M21 12.8l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="#ffc23d" stroke="#b5700f" stroke-width="1.6"/></svg>`,
  train: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="18" width="34" height="16" rx="4" fill="#e8503a" stroke="#5b3a22" stroke-width="2.2"/><rect x="24" y="10" width="14" height="12" rx="3" fill="#ffc23d" stroke="#5b3a22" stroke-width="2.2"/><rect x="10" y="11" width="6" height="7" rx="2" fill="#1f9a92" stroke="#5b3a22" stroke-width="2"/><circle cx="14" cy="36" r="5" fill="#5b3a22"/><circle cx="32" cy="36" r="5" fill="#5b3a22"/></svg>`,
  crate: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="9" width="34" height="30" rx="5" fill="#d89b5a" stroke="#5b3a22" stroke-width="2.4"/><path d="M7 18h34M7 30h34M16 9v30" stroke="#834d22" stroke-width="2"/><circle cx="31" cy="24" r="5" fill="#fff6e3" stroke="#5b3a22" stroke-width="2"/></svg>`,
  heart: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 40S8 29 8 18a9 9 0 0 1 16-5.5A9 9 0 0 1 40 18c0 11-16 22-16 22z" fill="#e23c6c" stroke="#5b3a22" stroke-width="2.4" stroke-linejoin="round"/></svg>`,
  book: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 12c6-3 13-2 18 2 5-4 12-5 18-2v24c-6-3-13-2-18 2-5-4-12-5-18-2z" fill="#fff6e3" stroke="#5b3a22" stroke-width="2.4" stroke-linejoin="round"/><path d="M24 14v24" stroke="#5b3a22" stroke-width="2.2"/></svg>`,
  star: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5l5.8 11.8 13 1.9-9.4 9.1 2.2 12.9L24 34.6l-11.6 6.1 2.2-12.9-9.4-9.1 13-1.9z" fill="#ffc23d" stroke="#b5700f" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
  rocket: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 6c8 6 10 16 10 25H14c0-9 2-19 10-25z" fill="#fff6e3" stroke="#5b3a22" stroke-width="2.2"/><path d="M14 25l-6 7h6M34 25l6 7h-6" fill="#e8503a" stroke="#5b3a22" stroke-width="2" stroke-linejoin="round"/><circle cx="24" cy="20" r="4.5" fill="#1f9a92" stroke="#5b3a22" stroke-width="1.8"/><path d="M19 31l5 10 5-10" fill="#ffc23d" stroke="#b5700f" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  dino: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 36v-8c0-9 5-16 13-16 5 0 9 3 9 7 0 4-3 6-7 6h-4v11z" fill="#59b86c" stroke="#265b33" stroke-width="2.2" stroke-linejoin="round"/><circle cx="31" cy="17" r="1.8" fill="#265b33"/><path d="M14 36h20" stroke="#8a5329" stroke-width="3" stroke-linecap="round"/></svg>`,
  pattern: `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="12" cy="24" r="6" fill="#e8503a" stroke="#5b3a22" stroke-width="2"/><rect x="20" y="18" width="12" height="12" rx="3" fill="#1f9a92" stroke="#5b3a22" stroke-width="2"/><circle cx="40" cy="24" r="5" fill="#ffc23d" stroke="#5b3a22" stroke-width="2"/></svg>`,
  ear: `<svg viewBox="0 0 36 36" fill="none" stroke="#14716b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15a6 6 0 1 1 12 0c0 4-4 5-4 8a3 3 0 0 1-5.5 1.5"/><path d="M15.5 14.5a2.5 2.5 0 1 1 5 0c0 2-2.5 2.5-2.5 4.5"/></svg>`,
  whistle: `<svg viewBox="0 0 28 28" fill="none" stroke="#fffaf0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 16c4-3 7 3 11 0s7 3 11 0"/><path d="M5 21c4-3 7 3 11 0s7 3 11 0"/><path d="M8 10h10l3-4v8l-3-4H8z" fill="#fffaf0"/></svg>`,
};

const NUMBERS_BADGE_COUNT_SVG = `<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="11" cy="11" r="4.5" fill="#e84a38"/><circle cx="25" cy="11" r="4.5" fill="#1f9a92"/><circle cx="11" cy="25" r="4.5" fill="#ffc23d" stroke="#b5700f" stroke-width="1.2"/><circle cx="25" cy="25" r="4.5" fill="#3f62c4"/></svg>`;
const NUMBERS_BADGE_ADD_SVG = `<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="10" cy="18" r="5" fill="#e84a38"/><path d="M18 12v12M12 18h12" stroke="#5b3a22" stroke-width="3.2" stroke-linecap="round"/><path d="M27.5 11.5l1.7 3.5 3.8.6-2.8 2.7.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.7 3.8-.6z" fill="#ffc23d" stroke="#b5700f" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
const HUNT_STAR_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4l2.85 5.78 6.38.93-4.61 4.5 1.09 6.35L12 16.96l-5.71 3 1.09-6.35-4.61-4.5 6.38-.93z" fill="#fffaf0" stroke="#b5700f" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
const HEAR_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="#fffaf0" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.6v4.8h3.4L12 18.2V5.8L7.4 9.6z" fill="#fffaf0"/><path d="M15.4 9.2a4 4 0 0 1 0 5.6"/></svg>`;

function popcount(mask, maxBits = 16) {
  let n = 0;
  for (let i = 0; i < maxBits; i++) if ((mask & (1 << i)) !== 0) n++;
  return n;
}

function inferBiome(mode) {
  switch (mode) {
    case MODE.safari:
    case MODE.hunt:
      return BIOME.reef;
    case MODE.words:
    case MODE.missing:
    case MODE.decode:
      return BIOME.city;
    case MODE.heart:
    case MODE.story:
      return BIOME.village;
    case MODE.numbers:
    case MODE.stargrid:
    case MODE.rocket:
      return BIOME.space;
    case MODE.dino:
    case MODE.pattern:
      return BIOME.dino;
    case MODE.home:
    case MODE.storyCove:
      return BIOME.sanctuary;
    default:
      return BIOME.reef;
  }
}

function readTier(source, idx, activeIdx) {
  let raw = 0;
  if (Array.isArray(source) || ArrayBuffer.isView(source)) {
    raw = Number(source[idx] ?? 0);
  } else if (typeof source === 'number' && idx === activeIdx) {
    raw = source;
  }
  if (raw <= 0) return 0;
  if (raw <= 2) return 1;
  if (raw === 3) return 2;
  return 3;
}

export function createHud(actions = {}) {
  const $ = (id) => document.getElementById(id);

  const el = {
    play: $('play'),
    activityMenu: $('activity-menu'),
    menuCritters: $('menu-critters'),
    menuCrittersLbl: $('menu-critters-lbl'),
    menuSettings: $('menu-settings'),
    menuResume: $('menu-resume'),
    knobMenu: $('knob-menu'),
    knobGo: $('knob-go'),
    knobGoLabel: $('knob-go-label'),
    knobWorlds: $('knob-worlds'),
    knobSanctuary: $('knob-sanctuary'),
    inlineQuickbar: $('inline-quickbar'),
    biomeBuoys: $('biome-buoys'),
    buoy0: $('buoy-0'),
    buoy1: $('buoy-1'),
    archiveBtn: $('archive-btn'),
    archiveOverlay: $('archive-drawer-overlay'),
    archiveDrawer: $('archive-drawer'),
    archiveList: $('archive-list'),
    archiveClose: $('archive-close'),
    worldsBar: $('worlds-bar'),
    storyBanner: $('story-banner'),
    chapterBeads: $('chapter-beads'),
    biomeDot: $('biome-dot'),
    biomeName: $('biome-name'),
    beadDots: $('bead-dots'),
    pinnedBadge: $('pinned-badge'),
    prompt: $('prompt'),
    picture: $('picture'),
    promptNumIco: $('prompt-num-ico'),
    promptTile: $('prompt-tile'),
    promptTitle: $('prompt-title'),
    promptSub: $('prompt-sub'),
    board: $('board'),
    boardTray: $('board-tray'),
    huntTray: $('hunt-tray'),
    crateTray: $('crate-tray'),
    streakVal: $('streak-val'),
    streakPill: $('streak-pill'),
    crittersVal: $('critters-val'),
    crittersPill: $('critters-pill'),
    mute: $('mute'),
    audioPopBtn: $('audio-pop-btn'),
    audioPopover: $('audio-popover'),
    popVoice: $('pop-voice'),
    popSfx: $('pop-sfx'),
    popMusic: $('pop-music'),
    popCaptions: $('pop-captions'),
    harborVoice: $('harbor-voice'),
    harborSfx: $('harbor-sfx'),
    harborMusic: $('harbor-music'),
    harborCaptions: $('harbor-captions'),
    harborStars: $('harbor-stars'),
    harborCritters: $('harbor-critters'),
    harborBooks: $('harbor-books'),
    harborTrophies: $('harbor-trophies'),
    harborAccessories: $('harbor-accessories'),
    presets: [0, 1, 2, 3].map((p) => $(`preset-${p}`)),
    resetBtn: $('reset-progress-btn'),
    resetConfirmRow: $('reset-confirm-row'),
    resetConfirmBtn: $('reset-confirm-btn'),
    resetCancelBtn: $('reset-cancel-btn'),
    travelVeil: $('travel-veil'),
    travelPill: $('travel-pill'),
    milestoneCard: $('milestone-card'),
    milestoneIco: $('milestone-ico'),
    milestoneTitle: $('milestone-title'),
    milestoneSub: $('milestone-sub'),
    caption: $('caption'),
    parentGateBtn: $('parent-gate-btn'),
    gateRingFg: $('gate-ring-fg'),
    parentGateOverlay: $('parent-gate-overlay'),
    parentGateModal: $('parent-gate-modal'),
    gateQ: $('gate-q'),
    gateChoices: $('gate-choices'),
    gateMsg: $('gate-msg'),
    gateCancel: $('gate-cancel'),
    parentDrawerOverlay: $('parent-drawer-overlay'),
    parentDrawer: $('parent-drawer'),
    parentClose: $('parent-close'),
    modeAuto: $('mode-auto'),
    pinLock: $('pin-lock'),
    effDiffNote: $('eff-diff-note'),
    stageOverrideBar: $('stage-override-bar'),
    mathOverrideBar: $('math-override-bar'),
    readingMasteryList: $('reading-mastery-list'),
    mathMasteryList: $('math-mastery-list'),
    modes: [
      [$('mode-safari'), MODE.safari],
      [$('mode-hunt'), MODE.hunt],
      [$('mode-words'), MODE.words],
      [$('mode-missing'), MODE.missing],
      [$('mode-decode'), MODE.decode],
      [$('mode-heart'), MODE.heart],
      [$('mode-story'), MODE.story],
      [$('mode-stargrid'), MODE.stargrid],
      [$('mode-rocket'), MODE.rocket],
      [$('mode-dino'), MODE.dino],
      [$('mode-pattern'), MODE.pattern],
      [$('mode-storyCove'), MODE.storyCove],
      [$('mode-home'), MODE.home],
    ],
    diffs: [0, 1, 2].map((d) => [$(`diff-${d}`), d]),
    missPills: [0, 1, 2, 3].map((p) => [$(`miss-${p}`), p]),
  };

  let latestState = {};
  let captionTimer = null;
  let crateFlipTimer = null;
  let crateFlipTransient = null;
  let rodBounceTimer = null;
  let rodBounceTransient = null;
  let storySceneTransient = null;
  let storySceneTimer = null;
  let storyPulseTimer = null;
  let storyActiveWord = -1;
  let storyActiveWordStretch = false;
  let lastPromptKey = '';
  let lastPromptPic = '';
  let lastBoardKey = '';
  let lastStargridFillLayout = '';
  let lastStoryBannerKey = '';
  let lastHuntLayoutKey = '';
  let lastHuntMaskKey = '';
  let lastCrateLayoutKey = '';
  let lastCrateStateKey = '';
  let lastWorldsKey = '';
  let lastBeadsKey = '';
  let lastBuoysKey = '';
  let lastQuickKey = '';
  let lastArchiveKey = '';
  let selectedMenuMissPos = 3;
  let lastMode = -1;
  let lastDiff = -1;
  let lastEffDiff = -1;
  let lastMissCfg = -1;
  let lastPinnedMode = -1;
  let lastStreak = -1;
  let lastHatched = -1;
  let lastPreset = -1;
  let lastProgressKey = '';
  let lastMasteryKey = '';
  let captionsOn = true;
  let audioPrefs = { voice: true, sfx: true, music: true };
  let milestoneTimer = null;
  let lastDomHoverKey = '';
  try {
    captionsOn = localStorage.getItem('letter-cove-captions') !== '0';
  } catch { /* ignore */ }

  const bindPress = (button, fn) => {
    if (!button) return;
    button.addEventListener('click', () => {
      fn();
      button.blur();
    });
  };

  function syncAudioUi() {
    const syncSwitch = (btn, on) => {
      if (!btn) return;
      btn.setAttribute('aria-pressed', String(Boolean(on)));
      const pill = btn.querySelector('.audio-switch-pill');
      if (pill) pill.textContent = on ? 'ON' : 'OFF';
    };
    syncSwitch(el.popVoice, audioPrefs.voice);
    syncSwitch(el.harborVoice, audioPrefs.voice);
    syncSwitch(el.popSfx, audioPrefs.sfx);
    syncSwitch(el.harborSfx, audioPrefs.sfx);
    syncSwitch(el.popMusic, audioPrefs.music);
    syncSwitch(el.harborMusic, audioPrefs.music);
    syncSwitch(el.popCaptions, captionsOn);
    syncSwitch(el.harborCaptions, captionsOn);
    if (!captionsOn && el.caption) {
      el.caption.classList.remove('show');
      el.caption.textContent = '';
    }
  }
  syncAudioUi();

  function toggleAudioChannel(key) {
    if (key === 'captions') {
      captionsOn = !captionsOn;
      try { localStorage.setItem('letter-cove-captions', captionsOn ? '1' : '0'); } catch { /* ignore */ }
      syncAudioUi();
      return;
    }
    const next = !audioPrefs[key];
    audioPrefs = { ...audioPrefs, [key]: next };
    actions.onSetAudioPref?.(key, next);
    syncAudioUi();
  }

  bindPress(el.audioPopBtn, () => {
    if (!el.audioPopover) return;
    const open = el.audioPopover.hidden;
    el.audioPopover.hidden = !open;
    el.audioPopBtn?.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', (e) => {
    if (!el.audioPopover || el.audioPopover.hidden) return;
    if (el.audioPopover.contains(e.target) || el.audioPopBtn?.contains(e.target)) return;
    el.audioPopover.hidden = true;
    el.audioPopBtn?.setAttribute('aria-expanded', 'false');
  });
  bindPress(el.popVoice, () => toggleAudioChannel('voice'));
  bindPress(el.harborVoice, () => toggleAudioChannel('voice'));
  bindPress(el.popSfx, () => toggleAudioChannel('sfx'));
  bindPress(el.harborSfx, () => toggleAudioChannel('sfx'));
  bindPress(el.popMusic, () => toggleAudioChannel('music'));
  bindPress(el.harborMusic, () => toggleAudioChannel('music'));
  bindPress(el.popCaptions, () => toggleAudioChannel('captions'));
  bindPress(el.harborCaptions, () => toggleAudioChannel('captions'));

  const hudRoot = document.querySelector('.hud');
  hudRoot?.addEventListener('pointerover', (e) => {
    const target = e.target?.closest?.(
      '.tile.clickable, .phoneme-dot, #wave-buoy, .hunt-card, .crate-card, .world-card, .buoy-pill, .toy-knob, .story-pill, .story-scene-card, .pod-cell, .cut-wedge-btn, .seesaw-btn, #heart-stamp-btn, #prompt, .cove-noun-badge, #archive-btn',
    );
    if (!target || target.closest('.inert') || target.closest('[hidden]')) {
      lastDomHoverKey = '';
      return;
    }
    const key = target.dataset.testid || target.id || target.className;
    if (key === lastDomHoverKey) return;
    lastDomHoverKey = key;
    const idx = Number(target.dataset.slot ?? target.dataset.cardIdx ?? target.dataset.crateIdx ?? target.dataset.podIdx ?? target.dataset.seesaw ?? target.dataset.biome ?? 0) | 0;
    actions.onHoverDom?.(idx, `dom:${key}`);
  });
  hudRoot?.addEventListener('pointerout', (e) => {
    if (!e.relatedTarget || !hudRoot.contains(e.relatedTarget)) lastDomHoverKey = '';
  });

  function openMenu() {
    document.body.classList.add('menu-open');
    actions.onOpenMenu?.();
  }
  function closeMenu() {
    document.body.classList.remove('menu-open');
  }

  bindPress(el.play, () => {
    closeMenu();
    document.body.classList.add('playing');
    actions.onPlay?.();
  });
  bindPress(el.knobMenu, openMenu);
  bindPress(el.menuResume, closeMenu);
  bindPress(el.menuSettings, () => openDrawer());
  bindPress(el.menuCritters, () => {
    closeMenu();
    document.body.classList.add('playing');
    actions.onSanctuary?.();
  });
  bindPress(el.knobGo, () => actions.onGoNext?.());
  bindPress(el.knobWorlds, () => actions.onWorlds?.());
  bindPress(el.knobSanctuary, () => {
    closeMenu();
    actions.onSanctuary?.();
  });
  if (el.activityMenu) {
    for (const card of el.activityMenu.querySelectorAll('[data-activity]')) {
      bindPress(card, () => {
        const key = card.dataset.activity;
        closeMenu();
        document.body.classList.add('playing');
        actions.onSelectActivity?.(key, selectedMenuMissPos);
      });
    }
    for (const btn of el.activityMenu.querySelectorAll('[data-menu-diff]')) {
      bindPress(btn, () => {
        const d = Number(btn.dataset.menuDiff);
        for (const b of el.activityMenu.querySelectorAll('[data-menu-diff]')) {
          b.setAttribute('aria-pressed', String(Number(b.dataset.menuDiff) === d));
        }
        actions.onDifficulty?.(d);
      });
    }
    for (const btn of el.activityMenu.querySelectorAll('[data-menu-miss]')) {
      bindPress(btn, () => {
        selectedMenuMissPos = Number(btn.dataset.menuMiss);
        for (const b of el.activityMenu.querySelectorAll('[data-menu-miss]')) {
          b.setAttribute('aria-pressed', String(Number(b.dataset.menuMiss) === selectedMenuMissPos));
        }
        if (latestState.mode === MODE.missing) {
          actions.onMissPos?.(selectedMenuMissPos);
        }
      });
    }
  }
  bindPress(el.prompt, () => {
    if (latestState.mode === MODE.stargrid) actions.onPeekAgain?.();
    else actions.onReplay?.();
  });
  bindPress(el.mute, () => actions.onToggleMute?.());

  for (const [btn, mode] of el.modes) bindPress(btn, () => actions.onMode?.(mode));
  for (const [btn, diff] of el.diffs) bindPress(btn, () => actions.onDifficulty?.(diff));
  for (const [btn, pos] of el.missPills) bindPress(btn, () => actions.onMissPos?.(pos));
  el.presets.forEach((btn, idx) => bindPress(btn, () => actions.onPreset?.(idx)));

  bindPress(el.resetBtn, () => {
    if (el.resetConfirmRow) el.resetConfirmRow.hidden = false;
  });
  bindPress(el.resetCancelBtn, () => {
    if (el.resetConfirmRow) el.resetConfirmRow.hidden = true;
  });
  bindPress(el.resetConfirmBtn, () => {
    if (el.resetConfirmRow) el.resetConfirmRow.hidden = true;
    actions.onResetProgress?.();
    closeDrawer();
  });

  bindPress(el.modeAuto, () => actions.onPinMode?.(0));
  bindPress(el.pinLock, () => {
    const curPin = latestState.pinnedMode ?? 0;
    const curMode = latestState.mode ?? MODE.safari;
    actions.onPinMode?.(curPin ? 0 : curMode);
  });

  // ---- Build Static Grown-Up Harbor Overrides -----------------------------
  function initStaticControls() {
    if (el.stageOverrideBar) {
      const stageBtns = [
        `<button type="button" class="harbor-chip" data-testid="stage-override-auto" data-stage="-1" aria-pressed="true">Auto</button>`,
        ...Array.from({ length: 8 }, (_, i) => (
          `<button type="button" class="harbor-chip" data-testid="stage-override-${i}" data-stage="${i}" aria-pressed="false">${i}</button>`
        )),
      ];
      el.stageOverrideBar.innerHTML = stageBtns.join('');
      for (const btn of el.stageOverrideBar.querySelectorAll('button')) {
        bindPress(btn, () => actions.onStageOverride?.(Number(btn.dataset.stage)));
      }
    }

    if (el.mathOverrideBar) {
      const mathBtns = [
        `<button type="button" class="harbor-chip" data-testid="math-override-auto" data-math="-1" aria-pressed="true">Auto</button>`,
        ...Array.from({ length: 10 }, (_, i) => (
          `<button type="button" class="harbor-chip" data-testid="math-override-${i}" data-math="${i}" aria-pressed="false">${i}</button>`
        )),
      ];
      el.mathOverrideBar.innerHTML = mathBtns.join('');
      for (const btn of el.mathOverrideBar.querySelectorAll('button')) {
        bindPress(btn, () => actions.onMathOverride?.(Number(btn.dataset.math)));
      }
    }
    if (el.worldsBar) el.worldsBar.inert = true;
    if (el.huntTray) el.huntTray.inert = true;
    if (el.crateTray) el.crateTray.inert = true;
    if (el.board) el.board.inert = true;
    if (el.prompt) el.prompt.inert = true;
    if (el.storyBanner) el.storyBanner.inert = true;
  }
  initStaticControls();

  // ---- 2-Second Pointer-Hold Parent Gate & Adult Confirmation -------------
  const HOLD_MS = 2000;
  const RING_CIRC = 125.66;
  let holdStart = 0;
  let holdRaf = 0;
  let holdTimer = null;

  function resetGateHold() {
    holdStart = 0;
    if (holdRaf) cancelAnimationFrame(holdRaf);
    holdRaf = 0;
    clearTimeout(holdTimer);
    holdTimer = null;
    el.parentGateBtn?.classList.remove('holding');
    if (el.gateRingFg) el.gateRingFg.style.strokeDashoffset = String(RING_CIRC);
  }

  const GATE_BANK = [
    { a: 4, b: 6, ans: 24, opts: [18, 24, 28, 32] },
    { a: 7, b: 8, ans: 56, opts: [48, 54, 56, 64] },
    { a: 6, b: 9, ans: 54, opts: [45, 54, 56, 63] },
    { a: 8, b: 4, ans: 32, opts: [24, 28, 32, 36] },
    { a: 7, b: 6, ans: 42, opts: [36, 42, 48, 49] },
    { a: 9, b: 4, ans: 36, opts: [27, 32, 36, 45] },
  ];

  function openGateModal() {
    resetGateHold();
    if (el.gateMsg) el.gateMsg.textContent = '';
    const q = GATE_BANK[Math.floor(Math.random() * GATE_BANK.length)];
    if (el.gateQ) {
      el.gateQ.textContent = `${q.a} \u00D7 ${q.b} = ?`;
      el.gateQ.setAttribute('aria-label', `What is ${q.a} times ${q.b}?`);
    }
    if (el.gateChoices) {
      const shuffled = [...q.opts];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      el.gateChoices.innerHTML = shuffled.map((val) => {
        const ok = val === q.ans;
        return `<button type="button" class="gate-choice" data-testid="gate-opt-${val}" data-ans="${val}"${ok ? ' data-gate-correct="true"' : ''}>${val}</button>`;
      }).join('');
      for (const btn of el.gateChoices.querySelectorAll('.gate-choice')) {
        bindPress(btn, () => {
          if (btn.dataset.gateCorrect === 'true') {
            openDrawer();
          } else if (el.gateMsg) {
            el.gateMsg.textContent = 'Not quite — try again!';
          }
        });
      }
      el.gateChoices.querySelector('.gate-choice')?.focus();
    }
    if (el.parentGateOverlay) el.parentGateOverlay.hidden = false;
  }

  function closeGateModal() {
    if (el.parentGateOverlay) el.parentGateOverlay.hidden = true;
  }

  function openDrawer() {
    closeGateModal();
    if (el.resetConfirmRow) el.resetConfirmRow.hidden = true;
    syncAudioUi();
    if (el.parentDrawerOverlay) el.parentDrawerOverlay.hidden = false;
    el.parentClose?.focus();
  }

  function closeDrawer() {
    if (el.parentDrawerOverlay) el.parentDrawerOverlay.hidden = true;
  }

  if (el.parentGateBtn) {
    const stepRing = () => {
      if (!holdStart) return;
      const pct = Math.min(1, (performance.now() - holdStart) / HOLD_MS);
      if (el.gateRingFg) {
        el.gateRingFg.style.strokeDashoffset = String(RING_CIRC * (1 - pct));
      }
      if (pct < 1) holdRaf = requestAnimationFrame(stepRing);
    };

    el.parentGateBtn.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      resetGateHold();
      holdStart = performance.now();
      el.parentGateBtn.classList.add('holding');
      holdRaf = requestAnimationFrame(stepRing);
      holdTimer = setTimeout(() => {
        if (holdStart) openGateModal();
      }, HOLD_MS);
    });
    for (const evt of ['pointerup', 'pointercancel', 'pointerleave']) {
      el.parentGateBtn.addEventListener(evt, () => {
        if (holdStart) resetGateHold();
      });
    }
  }

  function openArchive() {
    lastArchiveKey = '';
    syncArchiveDrawer(latestState);
    if (el.archiveOverlay) el.archiveOverlay.hidden = false;
    el.archiveClose?.focus();
  }

  function closeArchive() {
    if (el.archiveOverlay) el.archiveOverlay.hidden = true;
  }

  bindPress(el.archiveBtn, openArchive);
  bindPress(el.archiveClose, closeArchive);
  el.archiveOverlay?.addEventListener('click', (e) => {
    if (e.target === el.archiveOverlay) closeArchive();
  });

  if (el.parentGateModal) {
    for (const btn of el.parentGateModal.querySelectorAll('.gate-choice')) {
      bindPress(btn, () => {
        if (Number(btn.dataset.ans) === 24) {
          openDrawer();
        } else if (el.gateMsg) {
          el.gateMsg.textContent = 'Not quite — try again!';
        }
      });
    }
  }
  bindPress(el.gateCancel, closeGateModal);
  bindPress(el.parentClose, closeDrawer);
  el.parentGateOverlay?.addEventListener('click', (e) => {
    if (e.target === el.parentGateOverlay) closeGateModal();
  });
  el.parentDrawerOverlay?.addEventListener('click', (e) => {
    if (e.target === el.parentDrawerOverlay) closeDrawer();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (el.archiveOverlay && !el.archiveOverlay.hidden) closeArchive();
      else if (el.parentDrawerOverlay && !el.parentDrawerOverlay.hidden) closeDrawer();
      else if (el.parentGateOverlay && !el.parentGateOverlay.hidden) closeGateModal();
    }
  });

  // ---- Board Renderers ----------------------------------------------------
  function renderTileHtml(contentHtml, srLabel, cls, extraAttr = '') {
    return `<div class="tile ${cls}" ${extraAttr}>${contentHtml}<span class="sr-only">${srLabel}</span></div>`;
  }

  function renderNumeralTile(value, solved, clsExtra = '') {
    if (solved) {
      return renderTileHtml(renderGlyphSvg(value), String(value), `filled numeral-medallion celebrate ${clsExtra}`);
    }
    return renderTileHtml('<span class="tile-q" aria-hidden="true">?</span>', '?', `numeral-medallion missing-slot ${clsExtra}`);
  }

  function resolveWordTokens(state, wordStr) {
    const wLen = state.wordLen ?? 0;
    const raw = state.wordToks;
    if (wLen >= 1 && wLen <= 4 && Array.isArray(raw)) {
      const slice = raw.slice(0, wLen);
      if (slice.some((t) => t > 0 && t < 300) || (state.mode === MODE.heart && wLen === 1)) {
        return slice.map((t) => String(tokenToLabel(t)));
      }
    }
    return tokenizeWord(wordStr);
  }

  function renderWordTiles(wordStr, filledMask, landedMask, missSlot, isMissing, phase, waveSweep, isHeart, tokensOverride = null) {
    const toks = tokensOverride && tokensOverride.length ? tokensOverride : tokenizeWord(wordStr);
    const len = Math.max(1, toks.length);
    let firstEmpty = -1;
    for (let s = 0; s < len; s++) {
      if ((filledMask & (1 << s)) === 0) {
        firstEmpty = s;
        break;
      }
    }
    const celebrating = phase === PHASE.blend || phase === PHASE.hatch || phase === PHASE.parade;
    let activeSweepSlot = -1;
    if (typeof waveSweep === 'number' && waveSweep > 0 && waveSweep <= 1) {
      activeSweepSlot = Math.min(len - 1, Math.floor(Math.min(0.999, waveSweep) * len));
    } else if (typeof waveSweep === 'number' && waveSweep > 1) {
      activeSweepSlot = Math.min(len - 1, (waveSweep | 0) - 1);
    }

    const html = toks.map((ch, s) => {
      const isFilled = (filledMask & (1 << s)) !== 0;
      const isLanded = (landedMask & (1 << s)) !== 0;
      const digraphCls = ch.length === 2 ? ' digraph' : '';
      const heartCls = isHeart && s === missSlot ? ' heart-slot' : '';
      if (isFilled || isLanded) {
        const sweepCls = s === activeSweepSlot ? ' sweep-active' : '';
        const cls = `${celebrating ? 'filled celebrate' : 'filled'} clickable${sweepCls}${heartCls}${digraphCls}`;
        return `<button type="button" class="tile ${cls}" data-slot="${s}" data-testid="car-${s}" aria-label="Sound ${ch}">${renderGlyphSvg(ch)}<span class="sr-only">${ch}</span></button>`;
      }
      if (isMissing && s === missSlot) {
        return renderTileHtml('<span class="tile-q" aria-hidden="true">?</span>', '?', `missing-slot${heartCls}${digraphCls}`);
      }
      const cls = !isMissing && s === firstEmpty && phase === PHASE.play ? 'active-slot' : 'empty';
      return renderTileHtml('<span class="tile-q" aria-hidden="true">?</span>', '?', `${cls}${heartCls}${digraphCls}`);
    }).join('');
    return `<div class="word-strip">${html}</div>`;
  }

  function renderHeartBoard(state) {
    const heartId = Math.max(0, Math.min(HEART_WORDS.length - 1, state.heartId ?? 0));
    const hw = HEART_WORDS[heartId] ?? HEART_WORDS[0];
    const wLen = state.wordLen >= 1 && state.wordLen <= 4 ? state.wordLen : hw.toks.length;
    const rawToks = (Array.isArray(state.wordToks) && state.wordLen >= 1)
      ? state.wordToks.slice(0, wLen)
      : hw.toks;
    const toks = rawToks.map((t) => String(tokenToLabel(t)));
    const heartMask = state.heartMask !== undefined ? state.heartMask : hw.mask;
    const doneMask = (state.filled ?? 0) | (state.landed ?? 0);
    const celebrating = state.phase === PHASE.cheer || state.phase === PHASE.blend;

    let firstUnstampedTricky = -1;
    for (let s = 0; s < toks.length; s++) {
      if ((heartMask & (1 << s)) !== 0 && (doneMask & (1 << s)) === 0) {
        firstUnstampedTricky = s;
        break;
      }
    }

    const bunsHtml = toks.map((lbl, s) => {
      const isTricky = (heartMask & (1 << s)) !== 0;
      const isDone = ((doneMask & (1 << s)) !== 0) || celebrating;
      const digraphCls = lbl.length === 2 ? ' digraph' : '';
      let tileHtml = '';
      if (isDone) {
        const cls = `${celebrating ? 'filled celebrate' : 'filled'} clickable${isTricky ? ' heart-stamped heart-slot' : ''}${digraphCls}`;
        tileHtml = `<button type="button" class="tile ${cls}" data-slot="${s}" data-testid="car-${s}" aria-label="Sound ${lbl}">${renderGlyphSvg(lbl)}<span class="sr-only">${lbl}</span></button>`;
      } else if (isTricky) {
        tileHtml = `<button type="button" class="tile heart-tricky${digraphCls}" data-heart-slot="${s}" data-testid="heart-slot-${s}" aria-label="Stamp heart jam on ${lbl}">${renderGlyphSvg(lbl)}<span class="sr-only">${lbl}</span></button>`;
      } else {
        let firstEmpty = -1;
        for (let i = 0; i < toks.length; i++) {
          if ((heartMask & (1 << i)) === 0 && (doneMask & (1 << i)) === 0) {
            firstEmpty = i;
            break;
          }
        }
        const emptyCls = s === firstEmpty && state.phase === PHASE.play ? 'active-slot' : 'empty';
        tileHtml = renderTileHtml('<span class="tile-q" aria-hidden="true">?</span>', '?', `${emptyCls}${digraphCls}`, `data-testid="heart-empty-${s}"`);
      }
      return `<div class="bun-cradle">${tileHtml}</div>`;
    }).join('');

    const stampBtnHtml = heartMask === 0
      ? `<div class="sound-seal" data-testid="sound-seal">\u2605 Sound-It-Out!</div>${state.phase === PHASE.play ? `<button type="button" id="heart-stamp-btn" data-testid="heart-stamp-btn" data-heart-slot="0" style="background:linear-gradient(180deg,#48d48c,#24a86e);box-shadow:0 .26rem 0 #156e46"><span>\u2605</span><span>Sound-It-Out!</span></button>` : ''}`
      : (firstUnstampedTricky >= 0 && state.phase === PHASE.play
        ? `<button type="button" id="heart-stamp-btn" data-testid="heart-stamp-btn" data-heart-slot="${firstUnstampedTricky}" aria-label="Stamp heart jam on tricky part"><span>\u2764</span><span>Stamp Heart Jam</span></button>`
        : `<div class="sound-seal" style="background:linear-gradient(180deg,#ff7096,#e23c6c);box-shadow:0 .22rem 0 #a61c46">\u2764 Heart Baked!</div>`);

    return `<div class="bakery-wrap">
      <div class="bakery-bun-row">${bunsHtml}</div>
      <div class="bakery-foot">
        <div class="bakery-cue">${hw.sentence}</div>
        ${stampBtnHtml}
      </div>
    </div>`;
  }

  function contrastiveDiffSlots(targetWord, flipWord, rawSlot) {
    const tToks = tokenizeWord(targetWord);
    const fToks = tokenizeWord(flipWord);
    let boardDiff = (rawSlot >= 0 && rawSlot < tToks.length) ? rawSlot : 0;
    let crateDiff = (rawSlot >= 0 && rawSlot < fToks.length) ? rawSlot : Math.max(0, fToks.length - 1);
    for (let i = 0; i < tToks.length; i++) {
      if (tToks[i] !== fToks[i] && !fToks.includes(tToks[i])) {
        boardDiff = i;
        break;
      }
    }
    for (let i = 0; i < fToks.length; i++) {
      if (fToks[i] !== tToks[i] && !tToks.includes(fToks[i])) {
        crateDiff = i;
        break;
      }
    }
    return { boardDiff, crateDiff };
  }

  function renderDecodeBoard(wordStr, state, wordBank) {
    const toks = resolveWordTokens(state, wordStr);
    const count = Math.max(0, Math.min(4, state.huntCount ?? 0));
    const hasStateFlip = (state.roundMisses ?? 1) > 0 && (state.decodeFlipIdx ?? -1) >= 0 && (state.decodeFlipIdx ?? -1) < count;
    const flipIdx = crateFlipTransient ? crateFlipTransient.idx : (hasStateFlip ? state.decodeFlipIdx : -1);
    const rawDiff = crateFlipTransient ? crateFlipTransient.diffSlot : (hasStateFlip ? (state.decodeDiffSlot ?? -1) : -1);
    const flipWord = crateFlipTransient?.flipWord || (flipIdx >= 0 ? (wordBank[state.huntWords?.[flipIdx] ?? 0] || '') : '');
    const diffs = flipWord ? contrastiveDiffSlots(wordStr, flipWord, rawDiff) : { boardDiff: rawDiff, crateDiff: rawDiff };
    const diffSlot = crateFlipTransient ? crateFlipTransient.diffSlot : diffs.boardDiff;
    const crateSlotIdx = crateFlipTransient?.crateDiffSlot ?? diffs.crateDiff;
    const showDiff = flipIdx >= 0 && diffSlot >= 0;
    const cols = toks.map((ch, s) => {
      const amberCls = showDiff && s === diffSlot ? ' diff-amber' : '';
      const digraphCls = ch.length === 2 ? ' digraph' : '';
      return `<div class="car-col">
        <button type="button" class="tile filled clickable${amberCls}${digraphCls}" data-slot="${s}" data-testid="car-${s}" aria-label="Sound grapheme ${s + 1}: ${ch}">
          ${renderGlyphSvg(ch)}<span class="sr-only">${ch}</span>
        </button>
        <button type="button" class="phoneme-dot" data-slot="${s}" data-testid="decode-phoneme-${s}" aria-label="Hear sound ${s + 1}">
          <span class="phoneme-dot-core" aria-hidden="true"></span>
        </button>
      </div>`;
    }).join('');

    let compareHtml = '';
    if (showDiff && flipWord) {
      const flipToks = tokenizeWord(flipWord);
      const flipTiles = flipToks.map((c, i) => (
        `<span class="crate-letter${i === crateSlotIdx ? ' diff-amber' : ''}"${c.length === 2 ? ' style="width:2.35rem"' : ''}>${renderGlyphSvg(c)}</span>`
      )).join('');
      compareHtml = `<div class="crate-flip-word" style="display:inline-flex" aria-label="Compare ${flipWord}">${flipTiles}</div>`;
    }
    return `<div class="word-strip">${cols}</div>${compareHtml}`;
  }

  function renderPropGroup(count, themeIdx) {
    const icon = PROP_SVGS[themeIdx % 5];
    const cols = count > 3 ? 3 : Math.max(1, count);
    const items = Array.from({ length: count }, () => icon).join('');
    return `<div class="num-group" style="grid-template-columns: repeat(${cols}, auto)">${items}</div>`;
  }

  function renderTenFrames(count, themeIdx) {
    const icon = PROP_SVGS[themeIdx % 5];
    const frameCount = count > 10 ? 2 : 1;
    const slotsPerFrame = count <= 5 ? 5 : 10;
    const frames = [];
    for (let f = 0; f < frameCount; f++) {
      const cells = [];
      for (let i = 0; i < slotsPerFrame; i++) {
        const idx = f * 10 + i;
        const on = idx < count;
        cells.push(`<div class="tf-cell${on ? ' on' : ''}">${on ? icon : ''}</div>`);
      }
      frames.push(`<div class="ten-frame">${cells.join('')}</div>`);
    }
    return `<div class="ten-frames">${frames.join('')}</div>`;
  }

  function renderNumbersBoard(state) {
    const kind = state.numKind ?? 0;
    const a = state.numA ?? 1;
    const b = state.numB ?? 1;
    const theme = state.numTheme ?? 0;
    const target = state.target ?? (kind === 1 ? a + b : a);
    const solved = ((state.filled ?? 0) & 2) !== 0 || ((state.landed ?? 0) & 2) !== 0 || state.phase === PHASE.cheer;
    const answerTile = renderNumeralTile(target, solved);
    if (kind === 1) {
      return `<div class="num-strip">${renderPropGroup(a, theme)}<span class="num-op plus" aria-hidden="true">+</span>${renderPropGroup(b, (theme + 3) % 5)}<span class="num-op" aria-hidden="true">=</span>${answerTile}</div>`;
    }
    return `<div class="num-strip">${renderTenFrames(target, theme)}<span class="num-op" aria-hidden="true">=</span>${answerTile}</div>`;
  }

  function renderStarGridBoard(state) {
    const count = Math.max(1, Math.min(20, state.gridTargetVal || state.target || 5));
    const filledMask = state.gridFilledMask ?? 0;
    const filledCount = popcount(filledMask, 20);
    const isFillMode = state.gridFilledMask !== undefined && (state.phase ?? PHASE.play) === PHASE.play
      ? filledCount < count
      : (state.numKind ?? 0) === 1;
    const frameCount = count > 10 ? 2 : 1;
    const slotsPerFrame = 10;
    const solved = ((state.filled ?? 0) & 2) !== 0 || state.phase === PHASE.cheer;
    const shutterOpen = (state.shutterOpen ?? 1) >= 0.5 || solved;

    const frames = [];
    for (let f = 0; f < frameCount; f++) {
      const cells = [];
      for (let i = 0; i < slotsPerFrame; i++) {
        const idx = f * 10 + i;
        const gem = i < 5 ? STAR_GEM_CORAL : STAR_GEM_GOLD;
        if (isFillMode) {
          const on = (filledMask & (1 << idx)) !== 0;
          cells.push(`<button type="button" class="pod-cell${on ? ' on' : ''}" data-pod-idx="${idx}" data-testid="pod-cell-${idx}" aria-label="Star socket ${idx + 1}">${on ? gem : ''}</button>`);
        } else {
          const on = idx < count;
          cells.push(`<div class="tf-cell${on ? ' on' : ''}">${on ? gem : ''}</div>`);
        }
      }
      frames.push(`<div class="ten-frame">${cells.join('')}</div>`);
    }

    if (isFillMode) {
      return `<div class="num-strip">${renderNumeralTile(count, true)}<span class="num-op" aria-hidden="true">=</span><div class="ten-frames">${frames.join('')}</div></div>`;
    }
    return `<div class="num-strip">
      <div class="ten-frame-wrap">
        <div class="ten-frames">${frames.join('')}</div>
        <div class="star-shutter${shutterOpen ? ' open' : ''}" aria-hidden="${shutterOpen}">&#10022; Peek-a-Boo Pod &#10022;</div>
      </div>
      <span class="num-op" aria-hidden="true">=</span>
      ${renderNumeralTile(count, solved)}
    </div>`;
  }

  function renderRocketBoard(state) {
    const whole = Math.max(2, Math.min(10, state.rocketWhole ?? 5));
    const partA = Math.max(1, Math.min(whole - 1, state.rocketPartA ?? 2));
    const isPartition = (state.rocketSubmode ?? 0) === 1;
    const solved = ((state.filled ?? 0) & 2) !== 0 || state.phase === PHASE.cheer;
    const showPips = Boolean(state.cpaStepdown) || (state.effDiff ?? state.diff ?? 0) < 2;
    const bounceCls = rodBounceTransient ? ' rod-bounce' : '';

    const partCol = ROD_HEX[partA - 1] ?? '#E84A38';
    const wantCol = ROD_HEX[Math.max(0, whole - partA - 1)] ?? '#20A8A0';
    const units = [];
    for (let u = 0; u < whole; u++) {
      if (!isPartition && u === partA) {
        units.push('<span class="num-op" aria-hidden="true" style="padding:0 .12rem">+</span>');
      }
      const fiveCls = u === 4 && whole > 5 ? ' anchor-5' : '';
      let cls = 'rod-unit';
      let style = '';
      if (isPartition) {
        style = ` style="background:${ROD_HEX[whole - 1] ?? '#20A8A0'}"`;
      } else if (u < partA) {
        style = ` style="background:${partCol}"`;
      } else if (solved) {
        cls += ' solved';
        style = ` style="background:${wantCol}"`;
      } else {
        cls += ' gap';
      }
      const pipCol = (isPartition && whole === 10) || (!isPartition && ((u < partA && partA === 10) || (solved && whole - partA === 10)))
        ? ' style="background:#E84A38"' : '';
      const pip = showPips ? `<span class="rod-pip" aria-hidden="true"${pipCol}></span>` : '';
      units.push(`<span class="${cls}${fiveCls}"${style}>${pip}</span>`);
    }

    let extraHtml = '';
    if (isPartition && state.phase === PHASE.play) {
      const wedges = Array.from({ length: whole - 1 }, (_, i) => {
        const cut = i + 1;
        return `<button type="button" class="cut-wedge-btn" data-cut="${cut}" data-testid="cut-wedge-${cut}" aria-label="Split ${cut} and ${whole - cut}">
          <span>&#9986;</span><span>${cut} + ${whole - cut}</span>
        </button>`;
      }).join('');
      extraHtml = `<div class="cut-wedge-row">${wedges}</div>`;
    }
    if (rodBounceTransient) {
      const { tried, want, partA: pA = partA, whole: wh = whole } = rodBounceTransient;
      const total = pA + tried;
      const cmp = tried > want ? 'too long' : tried < want ? 'too short' : 'try another';
      extraHtml += `<div class="rod-hint-pill" role="status">${pA} + ${tried} = ${total} \u2014 ${cmp} for ${wh}!</div>`;
    }

    return `<div class="rocket-wrap">
      <div class="rocket-gantry${bounceCls}">
        <div class="rod-track" aria-label="${isPartition ? `Rocket rod length ${whole}` : `${partA} plus missing rod equals ${whole}`}">${units.join('')}</div>
        <span class="num-op" aria-hidden="true">=</span>
        ${renderNumeralTile(whole, true)}
      </div>
      ${extraHtml}
    </div>`;
  }

  // One row for up to four dinos, two even rows above that, so children can count at a glance.
  function renderDinoTray(count, label) {
    const columns = count > 4 ? Math.ceil(count / 2) : count;
    const dinos = '<img class="tray-dino" src="./img/stage_dino/prop_baby_dino.webp" alt="" draggable="false">'.repeat(count);
    return `<div class="dino-tray" style="grid-template-columns: repeat(${columns}, auto)">${dinos}</div><span class="tray-label">${label}</span>`;
  }

  function renderDinoBoard(state) {
    const sub = state.dinoSubmode ?? 0;
    const solved = ((state.filled ?? 0) & 2) !== 0 || state.phase === PHASE.cheer;
    if (sub <= 1) {
      const a = state.numA ?? 3;
      const b = state.numB ?? 2;
      const op = sub === 1 ? '-' : '+';
      const ans = state.target ?? (sub === 1 ? Math.max(0, a - b) : a + b);
      return `<div class="num-strip">
        ${renderNumeralTile(a, true)}
        <span class="num-op plus" aria-hidden="true">${op}</span>
        ${renderNumeralTile(b, true)}
        <span class="num-op" aria-hidden="true">=</span>
        ${renderNumeralTile(ans, solved)}
      </div>`;
    }

    const left = state.dinoLeft ?? state.numA ?? 2;
    const right = state.dinoRight ?? state.numB ?? 5;
    const rawTilt = state.seesawTilt ?? ((right - left) * 0.08);
    const tilt = Math.abs(rawTilt) <= 0.5
      ? Math.max(-18, Math.min(18, rawTilt * 45))
      : Math.max(-18, Math.min(18, rawTilt * 5));

    if (sub === 2) {
      const isFewer = (state.numKind ?? 0) === 1;
      const isHard = (state.effDiff ?? state.diff ?? 0) >= 2 && !solved;
      return `<div class="seesaw-board">
        <div class="seesaw-cue ${isFewer ? 'fewer' : 'more'}" data-testid="seesaw-cue">
          <span class="seesaw-badge ${isFewer ? 'fewer' : 'more'}">${isFewer ? '&#9660; FEWER' : '&#9650; MORE'}</span>
          <span>${isFewer ? 'Tap the lighter tray!' : 'Tap the heavier tray!'}</span>
        </div>
        <div class="seesaw-wrap">
          <button type="button" class="seesaw-btn tap-prompt" data-seesaw="0" data-testid="seesaw-0" aria-label="Left tray with ${left} dinos">
            ${renderDinoTray(left, isHard ? 'Left' : left)}
          </button>
          <div class="seesaw-beam" aria-hidden="true">
            <div class="seesaw-plank" style="transform: rotate(${tilt}deg)"></div>
            <span>&#9650;</span>
          </div>
          <button type="button" class="seesaw-btn tap-prompt" data-seesaw="1" data-testid="seesaw-1" aria-label="Right tray with ${right} dinos">
            ${renderDinoTray(right, isHard ? 'Right' : right)}
          </button>
        </div>
      </div>`;
    }

    return `<div class="seesaw-board">
      <div class="seesaw-cue" data-testid="seesaw-cue">Pick the weight to balance both sides!</div>
      <div class="seesaw-wrap">
        <div class="seesaw-btn" aria-label="Left ${left}">${renderDinoTray(left, left)}</div>
        <div class="seesaw-beam" aria-hidden="true">
          <div class="seesaw-plank" style="transform: rotate(${tilt}deg)"></div>
          <span>=</span>
        </div>
        <div class="seesaw-btn" aria-label="Right ${right} plus missing">${renderDinoTray(right, `${right} + ?`)}</div>
      </div>
    </div>`;
  }

  function renderPatternBoard(state) {
    const theme = state.numTheme ?? 0;
    const pKind = state.patternKind ?? 0;
    const pLen = Math.max(5, Math.min(7, state.patternLen || (pKind === 4 || pKind === 7 ? 5 : 6)));
    const missIdx = Math.max(0, Math.min(pLen - 1, state.patternMissingIdx ?? (pLen - 1)));
    const solved = ((state.filled ?? 0) & 2) !== 0 || state.phase === PHASE.cheer;
    const seq = Array.from({ length: pLen }, (_, i) => {
      const v = state.patternSeq?.[i];
      if (v !== undefined && v > 0) return v;
      const a = state.numA ?? 1;
      const b = state.numB ?? 2;
      if (pKind === 5) return (i + 1) * 2;
      if (pKind === 6) return (i + 1) * 5;
      if (pKind === 7) return (i + 1) * 10;
      if (pKind === 4) return a + i;
      return i % 2 === 0 ? a : b;
    });

    const pads = seq.map((val, i) => {
      if (i === missIdx && !solved) {
        return `<div class="stone-pad missing-slot" data-testid="pattern-missing"><span class="tile-q" style="font-size:1.1rem">?</span></div>`;
      }
      const numVal = val >= 100 ? val - 100 : val;
      if (pKind >= 5) {
        const gSize = pKind === 5 ? 2 : pKind === 6 ? 5 : 10;
        const gCount = Math.max(1, Math.min(5, Math.round(numVal / gSize) || (i + 1)));
        const dotCount = pKind === 5 ? Math.min(10, gCount * 2) : gCount;
        const dotCls = pKind === 5 ? 'stone-dot' : pKind === 6 ? 'stone-dot flower' : 'stone-dot pod';
        const dots = `<div class="stone-dots">${Array.from({ length: dotCount }, () => `<span class="${dotCls}"></span>`).join('')}</div>`;
        return `<div class="stone-pad" data-testid="pattern-pad-${i}">${dots}<span class="stone-num">${numVal}</span></div>`;
      }
      if (pKind === 4) {
        const rodN = Math.max(1, Math.min(10, numVal));
        const col = ROD_HEX[rodN - 1];
        const segs = Array.from({ length: rodN }, () => `<span style="width:.34rem;height:.28rem;border-radius:2px;background:${col};border:1px solid rgba(91,58,34,.45)"></span>`).join('');
        return `<div class="stone-pad" data-testid="pattern-pad-${i}"><div class="stone-dots" style="flex-direction:column-reverse;gap:1px;max-height:2.1rem;flex-wrap:wrap">${segs}</div><span class="stone-num">${numVal}</span></div>`;
      }
      const iconIdx = (((theme + numVal) % 5) + 5) % 5;
      const iconName = VALLEY_ICON_NAMES[iconIdx];
      return `<div class="stone-pad" data-testid="pattern-pad-${i}" aria-label="${iconName}">${PROP_SVGS[iconIdx]}<span class="stone-lbl">${iconName}</span></div>`;
    }).join('');
    return `<div class="pattern-strip" data-testid="pattern-strip">${pads}</div>`;
  }

  function renderStoryCoveChips(state) {
    const coveId = Math.max(0, Math.min(STORY_COVE_PROBLEMS.length - 1, state.storyCoveId ?? 0));
    const activeProb = STORY_COVE_PROBLEMS[coveId] ?? STORY_COVE_PROBLEMS[0];
    const picUrl = state.getPicture?.(activeProb.noun) ?? '';
    const op = activeProb.isSub ? '-' : '+';
    const nounA = activeProb.a === 1 ? activeProb.noun : activeProb.nounPlural;
    const nounB = activeProb.b === 1 ? activeProb.noun : activeProb.nounPlural;
    const showEq = (state.effDiff ?? state.diff ?? 0) >= 1;
    return `<div class="bakery-wrap">
      <button type="button" class="cove-noun-badge" data-cove-noun="${activeProb.noun}" data-testid="cove-badge-${activeProb.noun}" aria-label="Hear ${activeProb.noun}">
        ${picUrl ? `<img src="${picUrl}" alt="">` : ''}
        <span>${activeProb.noun}</span>
        <span class="cove-hear-dot" aria-hidden="true">${HEAR_ICON_SVG}</span>
      </button>
      ${showEq ? `<div class="cove-phase0-cue" data-testid="cove-phase0-cue"><strong>${activeProb.a} ${nounA} ${op} ${activeProb.b} ${nounB} = ?</strong></div>` : ''}
    </div>`;
  }

  // ---- Sync Sections ------------------------------------------------------
  function syncChrome(state, hatched) {
    const mode = state.mode ?? MODE.title;
    const biome = state.biome ?? inferBiome(mode);
    const chapterStep = state.chapterStep ?? 0;
    const chapterTotal = Math.max(1, Math.min(6, state.chapterTotal ?? 4));
    const pinnedMode = state.pinnedMode ?? 0;

    if (mode !== lastMode) {
      lastMode = mode;
      if (mode !== MODE.title) document.body.classList.add('playing');
      document.body.classList.toggle('mode-hunt', mode === MODE.hunt);
      document.body.classList.toggle('mode-decode', mode === MODE.decode);
      document.body.classList.toggle('mode-heart', mode === MODE.heart);
      document.body.classList.toggle('mode-worlds', mode === MODE.worlds);
      document.body.classList.toggle('mode-story', mode === MODE.story || mode === MODE.storyCove);
      document.body.classList.toggle('mode-story-cove', mode === MODE.storyCove);
      for (const [btn, m] of el.modes) btn?.setAttribute('aria-pressed', String(m === mode));
      el.knobWorlds?.setAttribute('aria-pressed', String(mode === MODE.worlds));
      el.knobSanctuary?.setAttribute('aria-pressed', String(mode === MODE.home));
      if (el.knobGoLabel) {
        el.knobGoLabel.textContent = (mode === MODE.home) ? 'Play' : 'Next';
      }
    }
    document.body.dataset.biome = String(biome);

    if (pinnedMode !== lastPinnedMode) {
      lastPinnedMode = pinnedMode;
      el.modeAuto?.setAttribute('aria-pressed', String(!pinnedMode));
      el.pinLock?.setAttribute('aria-pressed', String(Boolean(pinnedMode)));
      el.pinnedBadge?.classList.toggle('show', Boolean(pinnedMode));
    }

    const beadsKey = `${mode}|${biome}`;
    if (beadsKey !== lastBeadsKey) {
      lastBeadsKey = beadsKey;
      const showBeads = mode !== MODE.worlds && mode !== MODE.title;
      if (el.chapterBeads) el.chapterBeads.style.display = showBeads ? 'inline-flex' : 'none';
      const meta = ACTIVITY_META[mode] ?? BIOME_META[biome] ?? BIOME_META[0];
      if (el.biomeName) el.biomeName.textContent = meta.name;
      if (el.biomeDot) el.biomeDot.style.background = meta.color;
    }

    // Contextual Inline Quickbar (Start/Mid/End/Mix in Missing Letter, Compare/Story Math in Dino)
    const missCfg = state.missCfg ?? selectedMenuMissPos;
    const quickKey = `${mode}|${missCfg}`;
    if (el.inlineQuickbar && quickKey !== lastQuickKey) {
      lastQuickKey = quickKey;
      if (mode === MODE.missing) {
        el.inlineQuickbar.classList.add('show');
        const labels = ['Start', 'Mid', 'End', 'Mix'];
        el.inlineQuickbar.innerHTML = labels.map((lbl, idx) => (
          `<button type="button" class="quick-pill" data-quick-miss="${idx}" data-testid="quick-miss-${idx}" aria-pressed="${idx === missCfg}">${lbl}</button>`
        )).join('');
        for (const btn of el.inlineQuickbar.querySelectorAll('[data-quick-miss]')) {
          bindPress(btn, () => {
            selectedMenuMissPos = Number(btn.dataset.quickMiss);
            actions.onMissPos?.(selectedMenuMissPos);
          });
        }
      } else if (mode === MODE.dino || mode === MODE.storyCove) {
        el.inlineQuickbar.classList.add('show');
        el.inlineQuickbar.innerHTML = `
          <button type="button" class="quick-pill" data-quick-mode="dino" data-testid="quick-dino" aria-pressed="${mode === MODE.dino}">Compare &amp; Add</button>
          <button type="button" class="quick-pill" data-quick-mode="storyCove" data-testid="quick-storyCove" aria-pressed="${mode === MODE.storyCove}">Story Math</button>
        `;
        for (const btn of el.inlineQuickbar.querySelectorAll('[data-quick-mode]')) {
          bindPress(btn, () => actions.onMode?.(btn.dataset.quickMode));
        }
      } else {
        el.inlineQuickbar.classList.remove('show');
        el.inlineQuickbar.innerHTML = '';
      }
    }

    if (el.menuCrittersLbl) el.menuCrittersLbl.textContent = `My Critters (${hatched}/18)`;

    // Biome Pictorial Buoys (Biomes 0..4 plus Sanctuary Story Cove buoy beside Archive; hidden when Parent Lock is active)
    const isSanctuaryBuoy = mode === MODE.home || (biome === BIOME.sanctuary && mode === MODE.storyCove);
    const showBuoys = !pinnedMode && ((biome >= 0 && biome <= 4) || isSanctuaryBuoy) && mode !== MODE.worlds && mode !== MODE.title;
    const buoysKey = `${showBuoys}|${biome}|${mode}|${isSanctuaryBuoy}|${Boolean(pinnedMode)}`;
    if (buoysKey !== lastBuoysKey) {
      lastBuoysKey = buoysKey;
      el.biomeBuoys?.classList.toggle('show', showBuoys);
      if (showBuoys) {
        if (isSanctuaryBuoy) {
          if (el.buoy0) {
            el.buoy0.style.display = '';
            el.buoy0.setAttribute('aria-pressed', String(mode === MODE.storyCove));
            el.buoy0.setAttribute('aria-label', 'Story Cove');
            el.buoy0.innerHTML = `<span class="buoy-ico">${ICON_SVGS.book}</span><span class="buoy-lbl">Story Cove</span>`;
            el.buoy0.onclick = () => {
              actions.onMode?.(MODE.storyCove);
              el.buoy0.blur();
            };
          }
          if (el.buoy1) el.buoy1.style.display = 'none';
        } else {
          const pair = BIOME_BUOYS[biome] ?? BIOME_BUOYS[0];
          [el.buoy0, el.buoy1].forEach((btn, idx) => {
            if (!btn) return;
            const spec = pair[idx];
            if (!spec) {
              btn.style.display = 'none';
              return;
            }
            btn.style.display = '';
            const active = mode === spec.mode || mode === spec.altMode;
            btn.setAttribute('aria-pressed', String(active));
            btn.setAttribute('aria-label', spec.label);
            btn.innerHTML = `<span class="buoy-ico">${ICON_SVGS[spec.icon]}</span><span class="buoy-lbl">${spec.label}</span>`;
            btn.onclick = () => {
              actions.onMode?.(spec.mode);
              btn.blur();
            };
          });
        }
      }
    }

    el.archiveBtn?.classList.toggle('show', mode === MODE.home);

    // Sky-Balloon Worlds Bar
    const showWorlds = mode === MODE.worlds;
    const worldsKey = `${showWorlds}|${biome}`;
    if (worldsKey !== lastWorldsKey) {
      lastWorldsKey = worldsKey;
      el.worldsBar?.classList.toggle('show', showWorlds);
      if (el.worldsBar) el.worldsBar.inert = !showWorlds;
    }

    if (el.knobSanctuary && hatched !== lastHatched) {
      el.knobSanctuary.style.setProperty('--full', String(hatched / 18));
    }
  }

  function syncPrompt(state, letters, wordBank) {
    const { mode, phase, target } = state;
    const effDiff = state.effDiff ?? state.diff ?? 0;
    const ch = letters[target] ?? 'a';
    let show = false;
    let variant = 'pic';
    let picWord = '';
    let titleText = '';
    let subText = '';
    let icoSvg = '';
    let ariaLabel = 'Hear it again';

    if (mode === MODE.safari) {
      show = true;
      picWord = ANCHOR_WORDS[ch] ?? 'cat';
      ariaLabel = `Hear ${picWord} again`;
    } else if (mode === MODE.words) {
      const solved = phase !== PHASE.play;
      show = phase === PHASE.play || phase === PHASE.readyBlend || phase === PHASE.blend || phase === PHASE.cheer;
      picWord = wordBank[state.word ?? 0] ?? 'cat';
      if (!solved && effDiff >= 2) {
        variant = 'ear';
        icoSvg = ICON_SVGS.ear;
        titleText = 'Listen & Spell';
        subText = 'Tap to hear';
        ariaLabel = 'Hear the word to spell';
        picWord = '';
      } else {
        ariaLabel = `Hear ${picWord} again`;
      }
    } else if (mode === MODE.missing) {
      show = phase === PHASE.play;
      picWord = wordBank[state.word ?? 0] ?? 'cat';
      ariaLabel = `Hear ${picWord} again`;
    } else if (mode === MODE.hunt) {
      show = true;
      variant = 'hunt';
    } else if (mode === MODE.decode) {
      // No upfront target picture in Mystery Crates!
      show = true;
      variant = 'decode';
      icoSvg = ICON_SVGS.hunt;
      titleText = 'Decode the word!';
      subText = phase === PHASE.play ? 'Pick the matching crate' : 'Nice reading!';
      ariaLabel = 'Decode the word and pick the matching crate';
    } else if (mode === MODE.stargrid) {
      show = true;
      variant = 'stargrid';
      icoSvg = ICON_SVGS.star;
      const starCount = Math.max(1, Math.min(20, state.gridTargetVal || state.target || 5));
      const filledCount = popcount(state.gridFilledMask ?? 0, 20);
      const isFill = state.gridFilledMask !== undefined && phase === PHASE.play
        ? filledCount < starCount
        : (state.numKind ?? 0) === 1;
      const pc = state.peekCount ?? 0;
      titleText = 'Peek-Again \u2605';
      subText = isFill
        ? `Load ${starCount} stars`
        : ((state.shutterOpen ?? 1) < 0.5 ? 'Tap to peek' : `${pc} ${pc === 1 ? 'peek' : 'peeks'}`);
      ariaLabel = 'Peek again at the stars';
    } else if (mode === MODE.numbers) {
      show = true;
      variant = 'numbers';
      const isAdd = (state.numKind ?? 0) === 1;
      icoSvg = isAdd ? NUMBERS_BADGE_ADD_SVG : NUMBERS_BADGE_COUNT_SVG;
      titleText = isAdd ? 'Add!' : 'Count!';
      subText = 'Tap to hear';
      ariaLabel = `${isAdd ? 'Add' : 'Count'}. Tap to hear.`;
    } else if (mode === MODE.rocket) {
      show = true;
      variant = 'numbers';
      icoSvg = ICON_SVGS.rocket;
      titleText = (state.rocketSubmode ?? 0) === 1 ? 'Split Rod!' : 'Build Rocket!';
      subText = 'Tap to hear';
      ariaLabel = 'Hear rocket problem';
    } else if (mode === MODE.dino) {
      show = true;
      variant = 'numbers';
      icoSvg = ICON_SVGS.dino;
      const dSub = state.dinoSubmode ?? 0;
      const isFewer = (state.numKind ?? 0) === 1;
      titleText = dSub === 2 ? (isFewer ? 'Which Has Fewer?' : 'Which Has More?') : dSub === 3 ? 'Balance Seesaw!' : 'Dino Wagons!';
      subText = 'Tap to hear';
      ariaLabel = 'Hear dino puzzle';
    } else if (mode === MODE.pattern) {
      show = true;
      variant = 'numbers';
      icoSvg = ICON_SVGS.pattern;
      titleText = 'Patterns!';
      subText = 'What is next?';
      ariaLabel = 'Hear pattern';
    } else if (mode === MODE.heart) {
      show = true;
      variant = 'decode';
      icoSvg = ICON_SVGS.heart;
      titleText = 'Heart Word';
      subText = 'Tap to hear';
      ariaLabel = 'Hear heart word';
    } else if (mode === MODE.story || mode === MODE.storyCove) {
      show = true;
      variant = 'decode';
      icoSvg = ICON_SVGS.book;
      titleText = mode === MODE.storyCove ? 'Story Cove' : 'Storybook';
      subText = 'Tap to hear';
      ariaLabel = 'Hear story';
    }

    const foundCount = popcount((state.huntFoundMask ?? 0) & (state.huntMatchMask ?? 0));
    const totalMatches = popcount(state.huntMatchMask ?? 0);
    const promptKey = `${show}|${variant}|${picWord}|${ch}|${foundCount}/${totalMatches}|${titleText}|${subText}`;
    if (promptKey === lastPromptKey) return;
    lastPromptKey = promptKey;

    el.prompt.classList.toggle('show', show);
    el.prompt.inert = !show;
    el.prompt.classList.toggle('variant-hunt', variant === 'hunt');
    el.prompt.classList.toggle('variant-numbers', variant === 'numbers');
    el.prompt.classList.toggle('variant-decode', variant === 'decode');
    el.prompt.classList.toggle('variant-stargrid', variant === 'stargrid');
    el.prompt.classList.toggle('variant-ear', variant === 'ear');

    if (!show) return;

    if (variant === 'pic') {
      if (el.picture && picWord && picWord !== lastPromptPic) {
        el.picture.src = state.getPicture?.(picWord) ?? '';
        el.picture.alt = picWord;
        lastPromptPic = picWord;
      }
      el.prompt.setAttribute('aria-label', ariaLabel);
    } else {
      if (el.picture && lastPromptPic !== '') {
        el.picture.removeAttribute('src');
        el.picture.alt = '';
        lastPromptPic = '';
      }
      if (variant === 'hunt') {
        const soundLabel = PHONEME_TEXT[ch] ?? ch;
        el.promptTile.innerHTML = `${renderGlyphSvg(ch)}<span class="sr-only">${ch}</span>`;
        el.promptTitle.textContent = `Starts with /${soundLabel}/`;
        el.promptSub.textContent = `${foundCount} / ${totalMatches} found`;
        el.prompt.setAttribute('aria-label', `Starts with /${soundLabel}/, ${foundCount} of ${totalMatches} found. Tap to hear.`);
      } else {
        if (el.promptNumIco) el.promptNumIco.innerHTML = icoSvg;
        el.promptTitle.textContent = titleText;
        el.promptSub.textContent = subText;
        el.prompt.setAttribute('aria-label', ariaLabel);
      }
    }
  }

  function syncBoard(state, wordBank) {
    const { mode, phase } = state;
    const isCovePhase0 = mode === MODE.storyCove && (state.storyCovePhase ?? 0) === 0;
    const show = mode === MODE.words || mode === MODE.missing || mode === MODE.numbers
      || mode === MODE.decode || mode === MODE.stargrid || mode === MODE.rocket
      || mode === MODE.dino || mode === MODE.pattern || mode === MODE.heart || isCovePhase0;
    const wordStr = wordBank[state.word ?? 0] ?? 'cat';
    const flipKey = crateFlipTransient ? `${crateFlipTransient.idx}:${crateFlipTransient.flipWord}:${crateFlipTransient.diffSlot}:${crateFlipTransient.crateDiffSlot}` : '';
    const bounceKey = rodBounceTransient ? `${rodBounceTransient.tried}:${rodBounceTransient.want}` : '';
    const toksSig = (state.wordLen ?? 0) > 0 && Array.isArray(state.wordToks)
      ? state.wordToks.slice(0, state.wordLen).join(',')
      : '';
    const patSig = mode === MODE.pattern && Array.isArray(state.patternSeq)
      ? `${state.patternKind ?? 0}:${state.patternMissingIdx ?? 0}:${state.patternLen ?? 0}:${state.patternSeq.slice(0, 7).join(',')}`
      : '';

    const boardKey = show
      ? [
        mode, phase, wordStr, toksSig, patSig, state.filled ?? 0, state.landed ?? 0,
        state.missSlot ?? 0, state.heartId ?? 0, state.heartMask ?? 0, state.numKind ?? 0,
        state.numA ?? 0, state.numB ?? 0, state.numTheme ?? 0, state.target ?? 0,
        state.waveReady ?? 0, state.waveSweep ?? 0,
        state.decodeFlipIdx ?? -1, state.decodeDiffSlot ?? -1, flipKey,
        state.shutterOpen ?? 1, state.gridFilledMask ?? 0, state.gridTargetVal ?? 0,
        state.rocketWhole ?? 0, state.rocketPartA ?? 0, state.rocketSubmode ?? 0,
        state.cpaStepdown ?? 0, state.effDiff ?? state.diff ?? 0, bounceKey,
        state.dinoSubmode ?? 0, state.dinoLeft ?? 0, state.dinoRight ?? 0, state.seesawTilt ?? 0,
        state.storyCoveId ?? 0, state.storyCovePhase ?? 0,
      ].join('|')
      : 'hidden';

    if (boardKey === lastBoardKey) return;
    lastBoardKey = boardKey;

    el.board.classList.toggle('show', show);
    el.board.inert = !show;
    if (!show) {
      lastStargridFillLayout = '';
      return;
    }

    // Keep Fill-the-Pod .pod-cell DOM nodes stable across clicks so fast child/touch taps never drop during rAF!
    if (mode === MODE.stargrid) {
      const sgCount = Math.max(1, Math.min(20, state.gridTargetVal || state.target || 5));
      const sgMask = state.gridFilledMask ?? 0;
      const sgFilled = popcount(sgMask, 20);
      const sgFill = state.gridFilledMask !== undefined && (phase ?? PHASE.play) === PHASE.play
        ? sgFilled < sgCount
        : (state.numKind ?? 0) === 1;
      const sgStructKey = sgFill ? `fill|${sgCount}|${phase}` : '';
      if (sgFill && sgStructKey === lastStargridFillLayout) {
        for (const btn of el.boardTray.querySelectorAll('[data-pod-idx]')) {
          const idx = Number(btn.dataset.podIdx);
          const on = (sgMask & (1 << idx)) !== 0;
          if (btn.classList.contains('on') !== on) {
            btn.classList.toggle('on', on);
            btn.innerHTML = on ? ((idx % 10) < 5 ? STAR_GEM_CORAL : STAR_GEM_GOLD) : '';
          }
        }
        return;
      }
      lastStargridFillLayout = sgStructKey;
    } else {
      lastStargridFillLayout = '';
    }

    let html = '';
    if (mode === MODE.words || mode === MODE.missing) {
      const toks = resolveWordTokens(state, wordStr);
      const tilesHtml = renderWordTiles(
        wordStr,
        state.filled ?? 0,
        state.landed ?? 0,
        state.missSlot ?? 0,
        mode === MODE.missing,
        phase,
        state.waveSweep,
        false,
        toks,
      );
      const fullMask = (1 << toks.length) - 1;
      const showWave = (state.waveReady || state.waveSweep || phase === PHASE.readyBlend || (state.landed ?? 0) === fullMask);
      const waveHtml = showWave
        ? `<button type="button" id="wave-buoy" data-testid="wave-buoy" class="${state.waveSweep ? 'sweeping' : ''}" aria-label="Blend word sounds">${ICON_SVGS.whistle}<span>Blend</span></button>`
        : '';
      html = `${tilesHtml}${waveHtml}`;
    } else if (mode === MODE.heart) {
      html = renderHeartBoard(state);
    } else if (mode === MODE.decode) {
      html = renderDecodeBoard(wordStr, state, wordBank);
    } else if (mode === MODE.numbers) {
      html = renderNumbersBoard(state);
    } else if (mode === MODE.stargrid) {
      html = renderStarGridBoard(state);
    } else if (mode === MODE.rocket) {
      html = renderRocketBoard(state);
    } else if (mode === MODE.dino) {
      html = renderDinoBoard(state);
    } else if (mode === MODE.pattern) {
      html = renderPatternBoard(state);
    } else if (isCovePhase0) {
      html = renderStoryCoveChips(state);
    }

    el.boardTray.innerHTML = html;

    // Bind dynamic interactive buttons inside boardTray cleanly.
    const waveBtn = $('wave-buoy');
    if (waveBtn) bindPress(waveBtn, () => actions.onWavePlay?.());

    const stampBtn = $('heart-stamp-btn');
    if (stampBtn) bindPress(stampBtn, () => actions.onHeartStamp?.(Number(stampBtn.dataset.heartSlot ?? 0)));

    for (const btn of el.boardTray.querySelectorAll('[data-heart-slot]')) {
      if (btn.id === 'heart-stamp-btn') continue;
      bindPress(btn, () => actions.onHeartStamp?.(Number(btn.dataset.heartSlot)));
    }
    for (const btn of el.boardTray.querySelectorAll('[data-slot]')) {
      bindPress(btn, () => actions.onCarClick?.(Number(btn.dataset.slot)));
    }
    for (const btn of el.boardTray.querySelectorAll('[data-pod-idx]')) {
      bindPress(btn, () => actions.onPodCell?.(Number(btn.dataset.podIdx)));
    }
    for (const btn of el.boardTray.querySelectorAll('[data-cut]')) {
      bindPress(btn, () => actions.onPodCell?.(Number(btn.dataset.cut)));
    }
    for (const btn of el.boardTray.querySelectorAll('[data-seesaw]')) {
      bindPress(btn, () => actions.onSeesawPick?.(Number(btn.dataset.seesaw)));
    }
    for (const btn of el.boardTray.querySelectorAll('[data-cove-noun]')) {
      bindPress(btn, () => actions.onHuntCardHear?.(btn.dataset.coveNoun));
    }
  }

  function syncStoryBanner(state) {
    if (!el.storyBanner) return;
    const mode = state.mode ?? MODE.title;
    const isStory = mode === MODE.story;
    const isCoveOpen = mode === MODE.storyCove && (state.storyCovePhase ?? 0) >= 1;
    const show = isStory || isCoveOpen;

    const storyId = Math.max(0, Math.min(STORY_CORPUS.length - 1, state.storyId ?? 0));
    const storyPass = state.storyPass ?? 0;
    const story = STORY_CORPUS[storyId] ?? STORY_CORPUS[0];
    const targetMask = state.storyTargetMask || story.targetMask;
    const foundMask = state.storyFoundMask ?? 0;
    const coveId = Math.max(0, Math.min(STORY_COVE_PROBLEMS.length - 1, state.storyCoveId ?? 0));
    const sceneKey = storySceneTransient ? `${storySceneTransient.idx}:${storySceneTransient.ok}` : '';
    const key = show
      ? (isStory
        ? `story|${storyId}|${storyPass}|${targetMask}|${foundMask}|${state.phase ?? 0}|${storyActiveWord}|${storyActiveWordStretch}|${sceneKey}`
        : `cove|${coveId}|${state.storyCovePhase ?? 0}|${state.phase ?? 0}|${storyActiveWord}`)
      : 'hidden';

    if (key === lastStoryBannerKey) return;
    lastStoryBannerKey = key;
    el.storyBanner.classList.toggle('show', show);
    el.storyBanner.inert = !show;
    if (!show) {
      el.storyBanner.innerHTML = '';
      return;
    }

    if (isCoveOpen) {
      const prob = STORY_COVE_PROBLEMS[coveId] ?? STORY_COVE_PROBLEMS[0];
      let wordIdx = 0;
      const linesHtml = prob.setupLines.map((line) => {
        const pills = line.map((w) => {
          const i = wordIdx++;
          const activeCls = storyActiveWord === i ? ' active-decode' : '';
          return `<button type="button" class="story-pill${activeCls}" data-cove-word="${w}" data-cove-widx="${i}" data-testid="cove-word-${i}">${w}</button>`;
        }).join('');
        return `<div class="story-words-wrap">${pills}</div>`;
      }).join('');
      el.storyBanner.innerHTML = `
        <div class="story-head-bar">
          <span class="story-target-card">\u{1F4D6} Story Cove</span>
          <span class="story-pass-badge">Read &amp; Solve</span>
        </div>
        <div class="story-lines">${linesHtml}</div>
        <div class="cove-question-pill" data-testid="cove-question">${prob.question} <span style="padding:.12rem .48rem;border-radius:.5rem;background:#fff;border:1.5px solid #e08a0b">[?]</span></div>
      `;
      for (const btn of el.storyBanner.querySelectorAll('[data-cove-word]')) {
        bindPress(btn, () => {
          storyActiveWord = Number(btn.dataset.coveWidx);
          actions.onHuntCardHear?.(btn.dataset.coveWord);
        });
      }
      return;
    }

    const flatWords = story.lines.flat();
    const targets = [];
    flatWords.forEach((raw, i) => {
      if ((targetMask & (1 << i)) !== 0) {
        const clean = raw.toLowerCase().replace(/[^a-z]/g, '');
        if (clean && !targets.includes(clean)) targets.push(clean);
      }
    });
    const targetDisplay = targets.map((t) => `'${t}'`).join(' & ') || `'the'`;
    const headHtml = storyPass === 0
      ? `<div class="story-head-bar">
          <span class="story-target-card">\u2764 Tap every ${targetDisplay}!</span>
          <span class="story-pass-badge">Pass 1 \u00B7 Heart-Word Spotter</span>
        </div>`
      : `<div class="story-head-bar">
          <span class="story-target-card">\u{1F4D6} ${story.title}</span>
          <span class="story-pass-badge">Pass 2 \u00B7 Decode &amp; Scene Check</span>
        </div>`;

    let wordIdx = 0;
    const linesHtml = story.lines.map((line) => {
      const pills = line.map((raw) => {
        const i = wordIdx++;
        const isSpotted = (targetMask & (1 << i)) !== 0 && (foundMask & (1 << i)) !== 0;
        const isActive = storyActiveWord === i;
        const cls = `${isSpotted ? ' target-spotted' : ''}${isActive ? ' active-decode' : ''}`;
        return `<button type="button" class="story-pill${cls}" data-story-word="${i}" data-testid="story-word-${i}">${raw}</button>`;
      }).join('');
      return `<div class="story-words-wrap">${pills}</div>`;
    }).join('');

    let scenesHtml = '';
    if (storyPass >= 1) {
      const solved = state.phase === PHASE.cheer || state.phase === PHASE.hatch;
      const cards = story.scenes.map((sc, sIdx) => {
        const isCorrect = (solved && sIdx === story.correctScene)
          || (storySceneTransient && storySceneTransient.idx === sIdx && storySceneTransient.ok);
        const isWrong = storySceneTransient && storySceneTransient.idx === sIdx && !storySceneTransient.ok;
        const cls = `${isCorrect ? ' correct' : ''}${isWrong ? ' wiggle' : ''}`;
        const src = state.getPicture?.(sc.key) ?? '';
        return `<button type="button" class="story-scene-card${cls}" data-story-scene="${sIdx}" data-testid="story-scene-${sIdx}" aria-label="Scene option ${sIdx + 1}: ${sc.label}">
          <img src="${src}" alt="">
        </button>`;
      }).join('');
      scenesHtml = `<div class="story-scenes-row" role="group" aria-label="Choose the matching picture">${cards}</div>`;
    }

    el.storyBanner.innerHTML = `${headHtml}<div class="story-lines">${linesHtml}</div>${scenesHtml}`;

    for (const btn of el.storyBanner.querySelectorAll('[data-story-word]')) {
      bindPress(btn, () => actions.onStoryWord?.(Number(btn.dataset.storyWord)));
    }
    for (const btn of el.storyBanner.querySelectorAll('[data-story-scene]')) {
      bindPress(btn, () => actions.onStoryScene?.(Number(btn.dataset.storyScene)));
    }
  }

  function syncArchiveDrawer(state) {
    if (!el.archiveList) return;
    const pages = state.unlockedPages ?? 0;
    const sig = `${pages}`;
    if (sig === lastArchiveKey) return;
    lastArchiveKey = sig;
    el.archiveList.innerHTML = STORY_CORPUS.map((s) => {
      const unlocked = (pages & (1 << s.id)) !== 0;
      return `<div class="archive-item ${unlocked ? 'unlocked' : 'locked'}" data-testid="archive-item-${s.id}">
        <div class="archive-info">
          <div class="archive-title">${unlocked ? '\u2B50 ' : '\u{1F512} '}${s.title}</div>
          <div class="archive-meta">${unlocked ? 'Unlocked \u00B7 Ready to read!' : `Locked \u00B7 Stage ${s.stage} \u00B7 Complete in Village Theater`}</div>
        </div>
        <button type="button" class="archive-read-btn" data-archive-story="${s.id}" data-testid="archive-read-${s.id}">${unlocked ? 'Read Again' : 'Read'}</button>
      </div>`;
    }).join('');
    for (const btn of el.archiveList.querySelectorAll('[data-archive-story]')) {
      bindPress(btn, () => {
        const sid = Number(btn.dataset.archiveStory);
        closeArchive();
        actions.onStoryOpen?.(sid);
      });
    }
  }

  function syncHuntTray(state, wordBank) {
    const show = state.mode === MODE.hunt;
    el.huntTray?.classList.toggle('show', show);
    if (el.huntTray) el.huntTray.inert = !show;
    if (!show) {
      lastHuntLayoutKey = '';
      lastHuntMaskKey = '';
      return;
    }

    const count = Math.max(0, Math.min(6, state.huntCount ?? 0));
    const words = [];
    for (let i = 0; i < count; i++) words.push(state.huntWords?.[i] ?? 0);

    const layoutKey = `${count}:${words.join(',')}`;
    if (layoutKey !== lastHuntLayoutKey) {
      lastHuntLayoutKey = layoutKey;
      lastHuntMaskKey = '';
      const frag = document.createDocumentFragment();
      for (let i = 0; i < count; i++) {
        const wordId = words[i];
        const wordName = wordBank[wordId] ?? 'cat';
        const card = document.createElement('div');
        card.className = 'hunt-card';
        card.setAttribute('role', 'button');
        card.tabIndex = 0;
        card.dataset.cardIdx = String(i);
        card.dataset.wordId = String(wordId);
        card.dataset.testid = `hunt-card-${i}`;
        card.setAttribute('aria-label', `Picture card ${i + 1}`);

        const star = document.createElement('span');
        star.className = 'hunt-star';
        star.innerHTML = HUNT_STAR_SVG;

        const hear = document.createElement('button');
        hear.type = 'button';
        hear.className = 'hunt-hear';
        hear.setAttribute('aria-label', `Hear card ${i + 1}`);
        hear.innerHTML = HEAR_ICON_SVG;
        hear.addEventListener('click', (e) => {
          e.stopPropagation();
          actions.onHuntCardHear?.(wordId);
          hear.blur();
        });

        const img = document.createElement('img');
        img.src = state.getPicture?.(wordName) ?? '';
        img.alt = '';

        const label = document.createElement('span');
        label.className = 'hunt-word';

        const pick = () => {
          actions.onHuntCardPick?.(i);
          card.blur();
        };
        card.addEventListener('click', pick);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            pick();
          }
        });

        card.append(star, hear, img, label);
        frag.append(card);
      }
      el.huntTray.replaceChildren(frag);
    }

    const foundMask = state.huntFoundMask ?? 0;
    const maskKey = `${foundMask}|${state.huntMatchMask ?? 0}`;
    if (maskKey !== lastHuntMaskKey) {
      lastHuntMaskKey = maskKey;
      const cards = el.huntTray.children;
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const found = (foundMask & (1 << i)) !== 0;
        const wordId = Number(card.dataset.wordId);
        const wordName = wordBank[wordId] ?? '';
        card.classList.toggle('found', found);
        const label = card.querySelector('.hunt-word');
        if (label) label.textContent = found ? wordName : '';
        card.setAttribute('aria-label', found ? wordName : `Picture card ${i + 1}`);
      }
    }
  }

  function syncCrateTray(state, wordBank) {
    const show = state.mode === MODE.decode;
    el.crateTray?.classList.toggle('show', show);
    if (el.crateTray) el.crateTray.inert = !show;
    if (!show) {
      lastCrateLayoutKey = '';
      lastCrateStateKey = '';
      return;
    }

    const count = Math.max(0, Math.min(4, state.huntCount ?? 0));
    const words = [];
    for (let i = 0; i < count; i++) words.push(state.huntWords?.[i] ?? 0);

    const layoutKey = `${count}:${words.join(',')}`;
    if (layoutKey !== lastCrateLayoutKey) {
      lastCrateLayoutKey = layoutKey;
      lastCrateStateKey = '';
      crateFlipTransient = null;
      const frag = document.createDocumentFragment();
      for (let i = 0; i < count; i++) {
        const wordId = words[i];
        const wordName = wordBank[wordId] ?? 'cat';
        const crate = document.createElement('button');
        crate.type = 'button';
        crate.className = 'crate-card';
        crate.dataset.crateIdx = String(i);
        crate.dataset.wordId = String(wordId);
        crate.dataset.testid = `crate-${i}`;
        crate.setAttribute('aria-label', `Mystery crate ${i + 1}`);

        const face = document.createElement('span');
        face.className = 'crate-face';
        const img = document.createElement('img');
        img.src = state.getPicture?.(wordName) ?? '';
        img.alt = '';
        face.append(img);

        const flipWordEl = document.createElement('span');
        flipWordEl.className = 'crate-flip-word';

        crate.append(face, flipWordEl);
        bindPress(crate, () => actions.onCratePick?.(i));
        frag.append(crate);
      }
      el.crateTray.replaceChildren(frag);
    }

    const hasStateFlip = (state.roundMisses ?? 1) > 0 && (state.decodeFlipIdx ?? -1) >= 0 && (state.decodeFlipIdx ?? -1) < count;
    const flipIdx = crateFlipTransient ? crateFlipTransient.idx : (hasStateFlip ? state.decodeFlipIdx : -1);
    const rawDiff = crateFlipTransient ? crateFlipTransient.diffSlot : (hasStateFlip ? (state.decodeDiffSlot ?? -1) : -1);
    const flipWordStr = crateFlipTransient?.flipWord || (flipIdx >= 0 ? (wordBank[state.huntWords?.[flipIdx] ?? 0] || '') : '');
    const targetWordStr = wordBank[state.word ?? 0] ?? '';
    const diffs = flipWordStr ? contrastiveDiffSlots(targetWordStr, flipWordStr, rawDiff) : { boardDiff: rawDiff, crateDiff: rawDiff };
    const diffSlot = crateFlipTransient ? crateFlipTransient.diffSlot : diffs.boardDiff;
    const crateDiffSlot = crateFlipTransient?.crateDiffSlot ?? diffs.crateDiff;
    const fadeMask = state.decodeFadeMask ?? 0;
    const solved = state.phase === PHASE.cheer || state.phase === PHASE.hatch || state.phase === PHASE.parade;
    const targetIdx = state.decodeTargetIdx ?? -1;
    const stateKey = `${flipIdx}|${diffSlot}|${crateDiffSlot}|${fadeMask}|${solved}|${targetIdx}|${crateFlipTransient?.flipWord ?? ''}`;
    if (stateKey !== lastCrateStateKey) {
      lastCrateStateKey = stateKey;
      const crates = el.crateTray.children;
      for (let i = 0; i < crates.length; i++) {
        const crate = crates[i];
        const isFaded = (fadeMask & (1 << i)) !== 0;
        const isFlipped = flipIdx === i;
        const isFound = solved && targetIdx === i;
        crate.classList.toggle('faded', isFaded);
        crate.classList.toggle('flipped', isFlipped);
        crate.classList.toggle('found', isFound);

        const flipBox = crate.querySelector('.crate-flip-word');
        if (flipBox) {
          if (isFlipped) {
            const wordId = Number(crate.dataset.wordId);
            const flipWord = (crateFlipTransient && crateFlipTransient.idx === i && crateFlipTransient.flipWord)
              ? crateFlipTransient.flipWord
              : (wordBank[wordId] ?? '');
            flipBox.innerHTML = tokenizeWord(flipWord).map((c, s) => (
              `<span class="crate-letter${s === crateDiffSlot ? ' diff-amber' : ''}"${c.length === 2 ? ' style="width:2.35rem"' : ''}>${renderGlyphSvg(c)}<span class="sr-only">${c}</span></span>`
            )).join('');
          } else {
            flipBox.innerHTML = '';
          }
        }
      }
    }
  }

  function syncParentControls(state) {
    const diff = state.diff ?? 0;
    const effDiff = state.effDiff ?? diff;
    const missCfg = state.missCfg ?? 3;
    const agePreset = state.agePreset ?? 1;

    if (agePreset !== lastPreset) {
      lastPreset = agePreset;
      el.presets.forEach((btn, i) => btn?.setAttribute('aria-pressed', String(i === agePreset)));
    }

    const starsN = state.streak ?? state.matches ?? 0;
    const hatchedN = Math.max(0, Math.min(18, state.hatched ?? 0));
    const booksN = popcount(state.unlockedPages ?? 0, 8);
    const trophiesN = state.trophyMask !== undefined
      ? popcount(state.trophyMask & 0x1f, 5)
      : (Array.isArray(state.biomeUpgrade) ? state.biomeUpgrade.slice(0, 5).filter((v) => v > 0).length : 0);
    const accN = popcount(state.accMask ?? 0, 18);
    const progKey = `${starsN}|${hatchedN}|${booksN}|${trophiesN}|${accN}`;
    if (progKey !== lastProgressKey) {
      lastProgressKey = progKey;
      if (el.harborStars) el.harborStars.textContent = `Stars: ${starsN}`;
      if (el.harborCritters) el.harborCritters.textContent = `Critters: ${hatchedN}/18`;
      if (el.harborBooks) el.harborBooks.textContent = `Books: ${booksN}/8`;
      if (el.harborTrophies) el.harborTrophies.textContent = `Trophies: ${trophiesN}/5`;
      if (el.harborAccessories) el.harborAccessories.textContent = `Accessories: ${accN}/18`;
    }

    if (diff !== lastDiff || effDiff !== lastEffDiff) {
      lastDiff = diff;
      lastEffDiff = effDiff;
      for (const [btn, d] of el.diffs) btn?.setAttribute('aria-pressed', String(d === diff));
      if (el.activityMenu) {
        for (const btn of el.activityMenu.querySelectorAll('[data-menu-diff]')) {
          btn.setAttribute('aria-pressed', String(Number(btn.dataset.menuDiff) === diff));
        }
      }
      if (el.effDiffNote) {
        const names = ['Easy', 'Medium', 'Hard'];
        el.effDiffNote.textContent = effDiff !== diff
          ? `Adaptive soft step-down active: ${names[effDiff] ?? effDiff}`
          : '';
      }
    }

    if (missCfg !== lastMissCfg) {
      lastMissCfg = missCfg;
      selectedMenuMissPos = missCfg;
      for (const [btn, p] of el.missPills) btn?.setAttribute('aria-pressed', String(p === missCfg));
      if (el.activityMenu) {
        for (const btn of el.activityMenu.querySelectorAll('[data-menu-miss]')) {
          btn.setAttribute('aria-pressed', String(Number(btn.dataset.menuMiss) === missCfg));
        }
      }
    }

    const stageOverride = state.stageOverride ?? -1;
    const isStageAuto = stageOverride < 0 || stageOverride > 7;
    if (el.stageOverrideBar) {
      for (const btn of el.stageOverrideBar.querySelectorAll('button')) {
        const v = Number(btn.dataset.stage);
        btn.setAttribute('aria-pressed', String(v < 0 ? isStageAuto : !isStageAuto && v === stageOverride));
      }
    }

    const mathOverride = state.mathOverride ?? -1;
    const isMathAuto = mathOverride < 0 || mathOverride > 9;
    if (el.mathOverrideBar) {
      for (const btn of el.mathOverrideBar.querySelectorAll('button')) {
        const v = Number(btn.dataset.math);
        btn.setAttribute('aria-pressed', String(v < 0 ? isMathAuto : !isMathAuto && v === mathOverride));
      }
    }

    const stage = state.stage ?? 0;
    const mathSkill = state.mathSkill ?? 0;
    const rSig = Array.from({ length: 8 }, (_, i) => [
      readTier(state.stageAudio, i, stage),
      readTier(state.stageEncode, i, stage),
      readTier(state.stageDecode, i, stage),
    ].join(',')).join(';');
    const mSig = Array.from({ length: 10 }, (_, i) => readTier(state.mathMastery, i, mathSkill)).join(',');
    const masteryKey = `${stage}|${mathSkill}|${rSig}|${mSig}`;
    if (masteryKey !== lastMasteryKey) {
      lastMasteryKey = masteryKey;
      if (el.readingMasteryList) {
        el.readingMasteryList.innerHTML = READING_STAGES.map((label, i) => {
          const a = readTier(state.stageAudio, i, stage);
          const e = readTier(state.stageEncode, i, stage);
          const d = readTier(state.stageDecode, i, stage);
          const overall = Math.max(a, e, d);
          return `<div class="mastery-row${i === stage ? ' active' : ''}">
            <span>${label}</span>
            <span class="mastery-badge">${MASTERY_BADGES[overall]}</span>
          </div>`;
        }).join('');
      }
      if (el.mathMasteryList) {
        el.mathMasteryList.innerHTML = MATH_SKILLS.map((label, i) => {
          const m = readTier(state.mathMastery, i, mathSkill);
          return `<div class="mastery-row${i === mathSkill ? ' active' : ''}">
            <span>${label}</span>
            <span class="mastery-badge">${MASTERY_BADGES[m]}</span>
          </div>`;
        }).join('');
      }
    }
  }

  function syncTravelVeil(state) {
    if (!el.travelVeil) return;
    if ((state.phase ?? PHASE.play) !== PHASE.travel) {
      el.travelVeil.style.opacity = '0';
      return;
    }
    const dest = Math.max(0, Math.min(5, state.travelToBiome ?? state.biome ?? 0));
    const rawT = state.travelT ?? 0;
    const k = rawT > 1 ? Math.min(1, rawT / 1.8) : Math.max(0, Math.min(1, rawT));
    const ss = (a, b, x) => {
      const t = Math.max(0, Math.min(1, (x - a) / Math.max(1e-4, b - a)));
      return t * t * (3 - 2 * t);
    };
    const alpha = ss(0.06, 0.34, k) * (1 - ss(0.66, 0.94, k));
    el.travelVeil.dataset.biome = String(dest);
    el.travelVeil.style.opacity = alpha.toFixed(3);
    if (el.travelPill) {
      const name = BIOME_META[dest]?.name ?? 'Next World';
      el.travelPill.textContent = dest === BIOME.sanctuary ? `Off to ${name}!` : `All aboard to ${name}!`;
      el.travelPill.style.transform = `scale(${(0.88 + 0.14 * Math.sin(k * Math.PI)).toFixed(3)})`;
    }
  }

  function sync(state = {}) {
    latestState = state;
    if ((state.mode ?? MODE.title) !== MODE.decode) crateFlipTransient = null;
    if ((state.mode ?? MODE.title) !== MODE.rocket) rodBounceTransient = null;
    if ((state.mode ?? MODE.title) !== MODE.story && (state.mode ?? MODE.title) !== MODE.storyCove) {
      storyActiveWord = -1;
      storyActiveWordStretch = false;
      storySceneTransient = null;
    }
    const letters = state.letters || LETTERS_DEFAULT;
    const wordBank = state.wordBank || WORD_BANK_FALLBACK;
    const streak = state.streak ?? state.matches ?? 0;
    const hatched = Math.max(0, Math.min(18, state.hatched ?? 0));

    if (streak !== lastStreak) {
      lastStreak = streak;
      if (el.streakVal) el.streakVal.textContent = String(streak);
      el.streakPill?.setAttribute('aria-label', `Stars earned: ${streak}`);
    }

    if (hatched !== lastHatched) {
      lastHatched = hatched;
      if (el.crittersVal) el.crittersVal.textContent = `${hatched}/18`;
      el.crittersPill?.setAttribute('aria-label', `Critters home: ${hatched} of 18`);
    }

    syncChrome(state, hatched);
    syncParentControls(state);
    syncPrompt(state, letters, wordBank);
    syncBoard(state, wordBank);
    syncStoryBanner(state);
    syncHuntTray(state, wordBank);
    syncCrateTray(state, wordBank);
    syncTravelVeil(state);
    if (el.archiveOverlay && !el.archiveOverlay.hidden) syncArchiveDrawer(state);
  }

  function setMuted(muted) {
    const on = Boolean(muted);
    if (!el.mute) return;
    el.mute.setAttribute('aria-pressed', String(on));
    el.mute.querySelector('.on')?.setAttribute('visibility', on ? 'hidden' : 'visible');
    el.mute.querySelector('.off')?.setAttribute('visibility', on ? 'visible' : 'hidden');
  }

  function setTalking(talking) {
    el.prompt?.classList.toggle('talking', Boolean(talking));
  }

  function flashHuntWrong(cardIdx) {
    const card = el.huntTray?.children?.[cardIdx];
    if (!card) return;
    card.classList.remove('wiggle');
    void card.offsetWidth;
    card.classList.add('wiggle');
    clearTimeout(card._wiggleTimer);
    card._wiggleTimer = setTimeout(() => card.classList.remove('wiggle'), 500);
  }

  function flashCrateFlip(idx, flipWord, diffSlot, crateDiffSlot = diffSlot) {
    clearTimeout(crateFlipTimer);
    crateFlipTransient = { idx, flipWord: String(flipWord ?? ''), diffSlot: diffSlot ?? -1, crateDiffSlot: crateDiffSlot ?? diffSlot ?? -1 };
    const crate = el.crateTray?.children?.[idx];
    if (crate) {
      crate.classList.remove('wiggle');
      void crate.offsetWidth;
      crate.classList.add('wiggle');
      clearTimeout(crate._wiggleTimer);
      crate._wiggleTimer = setTimeout(() => crate.classList.remove('wiggle'), 500);
    }
    syncBoard(latestState, latestState.wordBank || WORD_BANK_FALLBACK);
    syncCrateTray(latestState, latestState.wordBank || WORD_BANK_FALLBACK);
    crateFlipTimer = setTimeout(() => {
      crateFlipTransient = null;
      syncBoard(latestState, latestState.wordBank || WORD_BANK_FALLBACK);
      syncCrateTray(latestState, latestState.wordBank || WORD_BANK_FALLBACK);
    }, 6500);
  }

  function flashRodBounce(tried, want, partA = undefined, whole = undefined) {
    clearTimeout(rodBounceTimer);
    rodBounceTransient = { tried, want, partA, whole };
    lastBoardKey = '';
    syncBoard(latestState, latestState.wordBank || WORD_BANK_FALLBACK);
    rodBounceTimer = setTimeout(() => {
      rodBounceTransient = null;
      lastBoardKey = '';
      syncBoard(latestState, latestState.wordBank || WORD_BANK_FALLBACK);
    }, 6500);
  }

  function flashStoryWordPulse(wordIdx) {
    const pill = el.storyBanner?.querySelector(`[data-story-word="${wordIdx}"]`);
    if (!pill) return;
    pill.classList.remove('pulse-soft');
    void pill.offsetWidth;
    pill.classList.add('pulse-soft');
    clearTimeout(storyPulseTimer);
    storyPulseTimer = setTimeout(() => pill.classList.remove('pulse-soft'), 450);
  }

  function setStoryActiveWord(wordIdx, isStretch = false) {
    storyActiveWord = wordIdx;
    storyActiveWordStretch = Boolean(isStretch);
    syncStoryBanner(latestState);
  }

  function flashStoryScene(idx, ok) {
    clearTimeout(storySceneTimer);
    storySceneTransient = { idx, ok: Boolean(ok) };
    lastStoryBannerKey = '';
    syncStoryBanner(latestState);
    storySceneTimer = setTimeout(() => {
      storySceneTransient = null;
      lastStoryBannerKey = '';
      syncStoryBanner(latestState);
    }, ok ? 2400 : 800);
  }

  function setCaption(text) {
    if (!el.caption) return;
    clearTimeout(captionTimer);
    const msg = captionsOn ? String(text ?? '').trim() : '';
    if (!msg) {
      el.caption.classList.remove('show');
      el.caption.textContent = '';
      return;
    }
    el.caption.textContent = msg;
    el.caption.classList.add('show');
    captionTimer = setTimeout(() => {
      el.caption.classList.remove('show');
    }, 4500);
  }

  function setAudioPrefs(prefs = {}) {
    audioPrefs = {
      voice: prefs.voice !== false,
      sfx: prefs.sfx !== false,
      music: prefs.music !== false,
    };
    syncAudioUi();
  }

  function flyStarToStreak(startX, startY, isBig = true, onArrive = null) {
    if (!el.streakPill || typeof document === 'undefined') {
      onArrive?.();
      return;
    }
    const rect = el.streakPill.getBoundingClientRect();
    const endX = rect.left + rect.width * 0.5;
    const endY = rect.top + rect.height * 0.5;
    const sx = Number.isFinite(startX) ? startX : window.innerWidth * 0.5;
    const sy = Number.isFinite(startY) ? startY : window.innerHeight * 0.52;
    const ctrlX = (sx + endX) * 0.5 + (sx < endX ? -40 : 40);
    const ctrlY = Math.min(sy, endY) - 110;
    const size = isBig ? 36 : 28;

    const star = document.createElement('div');
    star.className = 'flying-star';
    star.style.width = `${size}px`;
    star.style.height = `${size}px`;
    star.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`;
    star.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.4l2.85 5.78 6.38.93-4.61 4.5 1.09 6.35L12 16.96l-5.71 3 1.09-6.35-4.61-4.5 6.38-.93z" fill="${isBig ? '#ffd23f' : '#ffcf7a'}" stroke="#b5700f" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
    document.body.appendChild(star);

    const t0 = performance.now();
    const DUR = 650;
    const tick = (now) => {
      const raw = Math.min(1, (now - t0) / DUR);
      const t = 1 - Math.pow(1 - raw, 3);
      const inv = 1 - t;
      const x = inv * inv * sx + 2 * inv * t * ctrlX + t * t * endX;
      const y = inv * inv * sy + 2 * inv * t * ctrlY + t * t * endY;
      const sc = 0.9 + 0.35 * Math.sin(raw * Math.PI);
      const rot = raw * 220;
      star.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${sc.toFixed(2)}) rotate(${rot.toFixed(0)}deg)`;
      if (raw < 1) {
        requestAnimationFrame(tick);
      } else {
        star.remove();
        el.streakPill.classList.remove('pop');
        void el.streakPill.offsetWidth;
        el.streakPill.classList.add('pop');
        setTimeout(() => el.streakPill?.classList.remove('pop'), 280);
        const curBead = el.beadDots?.querySelector('.bead.current') || el.beadDots?.querySelector('.bead.done:last-child');
        if (curBead) {
          curBead.classList.add('bloom');
          setTimeout(() => curBead.classList.remove('bloom'), 460);
        }
        onArrive?.();
      }
    };
    requestAnimationFrame(tick);
  }

  function showMilestone({ icon = '\u2B50', title = '', subtitle = '' } = {}) {
    if (!el.milestoneCard || !title) return;
    clearTimeout(milestoneTimer);
    if (el.milestoneIco) el.milestoneIco.textContent = icon;
    if (el.milestoneTitle) el.milestoneTitle.textContent = title;
    if (el.milestoneSub) el.milestoneSub.textContent = subtitle;
    el.milestoneCard.classList.add('show');
    milestoneTimer = setTimeout(() => {
      el.milestoneCard?.classList.remove('show');
    }, 3200);
  }

  function resetAllCached() {
    lastMode = -1;
    lastDiff = -1;
    lastEffDiff = -1;
    lastMissCfg = -1;
    lastPinnedMode = -1;
    lastPreset = -1;
    lastStreak = -1;
    lastHatched = -1;
    lastProgressKey = '';
    lastMasteryKey = '';
    lastPromptKey = '';
    lastBoardKey = '';
    lastStoryBannerKey = '';
    lastHuntLayoutKey = '';
    lastCrateLayoutKey = '';
    lastBeadsKey = '';
    lastBuoysKey = '';
    lastArchiveKey = '';
  }

  return {
    sync,
    setMuted,
    setAudioPrefs,
    setTalking,
    openMenu,
    closeMenu,
    openArchive,
    closeArchive,
    flashHuntWrong,
    flashCrateFlip,
    flashRodBounce,
    flashStoryWordPulse,
    setStoryActiveWord,
    flashStoryScene,
    setCaption,
    flyStarToStreak,
    showMilestone,
    resetAllCached,
  };
}
