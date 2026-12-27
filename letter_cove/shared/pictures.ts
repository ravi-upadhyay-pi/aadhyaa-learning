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

export const wordPicture = (word: string): string => (PHOTO_WORDS.has(word) ? `./img/words/${word}.webp` : '');
export const scenePicture = (scene: string): string => `./img/scenes/${scene}.webp`;
