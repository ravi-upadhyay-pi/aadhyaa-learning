/** Where the picture of a word or a story scene is. Pictures load when they are first shown. */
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

export const SCENE_SLUGS: readonly string[] = [
  'boat_pig_water', 'bug_bus_meadow', 'bug_cup_meadow', 'bug_rug_bus_meadow',
  'cat_mat_meadow', 'cat_pot_meadow', 'dog_pig_mat_meadow', 'dog_pig_pot_meadow',
  'dog_pot_meadow', 'duck_sock_ship_water', 'fox_box_meadow', 'fox_hen_map_meadow',
  'frog_drum_meadow', 'frog_drum_tent_meadow', 'frog_duck_gift_nest_meadow',
  'hen_bed_meadow', 'hen_fox_meadow', 'jet_cat_sky',
  'king_fish_ship_duck_sock_water', 'king_ship_water', 'moth_hat_night',
  'pat_bus_meadow', 'pat_pin_tin_meadow',
  'pig_hat_meadow', 'rat_mat_meadow', 'van_fox_dog_meadow',
];

export const wordPicture = (word: string): string => (PHOTO_WORDS.has(word) ? `./img/words/${word}.webp` : '');
export const scenePicture = (scene: string): string => `./img/scenes/${scene}.webp`;
