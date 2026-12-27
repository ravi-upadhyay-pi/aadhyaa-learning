/**
 * Pure-JS lazy URL lookup for Montessori real-world `.webp` word icons and
 * Storybook scene illustrations. Images load strictly on demand when displayed.
 */
export const WORD_LIST = [
  'cat', 'hat', 'bat', 'van', 'dog', 'fox', 'pot', 'sun', 'bug', 'bus',
  'cup', 'pig', 'wig', 'bin', 'hen', 'bed', 'jet', 'net',
];

export const WORD_BANK = [
  ...WORD_LIST,
  'map', 'pen', 'mop', 'rug', 'box', 'cap',
  'apple', 'ball', 'boat', 'cake', 'car', 'drum', 'duck', 'egg',
  'fish', 'frog', 'gift', 'goat', 'grapes', 'heart', 'igloo', 'jam',
  'jar', 'key', 'king', 'kite', 'leaf', 'lion', 'lollipop', 'moon',
  'nest', 'octopus', 'queen', 'ring', 'rocket', 'sock', 'star', 'tent',
  'turtle', 'umbrella', 'vase', 'vest', 'web', 'whale', 'yo-yo', 'zebra',
  'ship', 'chin', 'moth', 'sat', 'sip', 'mat', 'man', 'rat',
];

export const PHOTO_WORDS = new Set([
  'apple', 'ball', 'bat', 'bed', 'bee', 'bin', 'boat', 'box', 'bug', 'bus',
  'cake', 'cap', 'car', 'cat', 'chin', 'cow', 'cup', 'dog', 'drum', 'duck',
  'egg', 'fan', 'fish', 'fox', 'frog', 'gift', 'goat', 'grapes', 'hat', 'heart',
  'hen', 'igloo', 'jam', 'jar', 'jet', 'jug', 'key', 'king', 'kite', 'leaf',
  'lion', 'log', 'lollipop', 'man', 'map', 'mat', 'moon', 'mop', 'moth', 'mug',
  'nest', 'net', 'nut', 'octopus', 'owl', 'pen', 'pig', 'pot', 'queen', 'rat',
  'ring', 'rocket', 'rug', 'sat', 'ship', 'sip', 'sock', 'star', 'sun', 'tent',
  'turtle', 'umbrella', 'van', 'vase', 'vest', 'web', 'whale', 'wig', 'yo-yo', 'zebra',
]);

export const SCENE_SLUGS = [
  'boat_pig_water', 'bug_bus_meadow', 'bug_cup_meadow', 'bug_rug_bus_meadow',
  'cat_mat_meadow', 'cat_pot_meadow', 'dog_pig_mat_meadow', 'dog_pig_pot_meadow',
  'dog_pot_meadow', 'duck_sock_ship_water', 'fox_box_meadow', 'fox_hen_map_meadow',
  'frog_drum_meadow', 'frog_drum_tent_meadow', 'frog_duck_gift_nest_meadow',
  'hen_bed_meadow', 'hen_fox_meadow', 'jet_cat_sky',
  'king_fish_ship_duck_sock_water', 'king_ship_water', 'moth_hat_night',
  'pat_bus_meadow', 'pat_pin_tin_meadow',
  'pig_hat_meadow', 'rat_mat_meadow', 'van_fox_dog_meadow',
];
const SCENE_SLUG_SET = new Set(SCENE_SLUGS);

export class Pictures {
  constructor() {
    this.cache = new Map();
  }

  /** Returns a lazy asset URL for a Montessori word cutout or `scene:...` card. */
  get(word) {
    const key = String(word ?? '');
    if (!key) return '';
    if (this.cache.has(key)) return this.cache.get(key);
    let url = '';
    if (key.startsWith('scene:')) {
      const slug = key.slice(6).replace(/[+|]+/g, '_');
      if (SCENE_SLUG_SET.has(slug)) {
        url = `./img/scenes/${slug}.webp`;
      }
    } else if (PHOTO_WORDS.has(key)) {
      url = `./img/words/${key}.webp`;
    }
    if (url) this.cache.set(key, url);
    return url;
  }
}
