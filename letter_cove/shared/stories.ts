/** The stories to read and the small stories that ask a math question. The rules name each by its place. */
import { lettersOnly } from './words.ts';

export interface StoryScene {
  picture: string;
  label: string;
}

export interface Story {
  stage: number;
  title: string;
  lines: string[][];
  correctScene: number;
  scenes: StoryScene[];
}

export interface StoryProblem {
  isSub: boolean;
  a: number;
  b: number;
  noun: string;
  nounPlural: string;
  lines: string[][];
  spoken: string;
  question: string;
}

export const STORIES: readonly Story[] = [
  {
    stage: 1, title: 'Pat and the Tin',
    lines: [
      ['Pat', 'sat', 'in', 'a', 'pit.'],
      ['A', 'pin', 'is', 'in', 'a', 'tin.'],
    ],
    correctScene: 0,
    scenes: [
      { picture: 'pat_pin_tin_meadow', label: 'Pat by tin and pin' },
      { picture: 'pat_bus_meadow', label: 'Pat in a bus' },
      { picture: 'dog_pot_meadow', label: 'Dog by a pot' },
    ],
  },
  {
    stage: 2, title: 'Dog and Pig',
    lines: [
      ['The', 'dog', 'and', 'the', 'pig'],
      ['sit', 'on', 'a', 'mat.'],
      ['Sam', 'is', 'on', 'the', 'map.'],
    ],
    correctScene: 0,
    scenes: [
      { picture: 'dog_pig_mat_meadow', label: 'Dog and pig on mat' },
      { picture: 'dog_pig_pot_meadow', label: 'Dog and pig by pot' },
      { picture: 'fox_hen_map_meadow', label: 'Fox and hen on map' },
    ],
  },
  {
    stage: 3, title: 'My Red Hen',
    lines: [
      ['My', 'red', 'hen', 'is', 'in', 'the', 'pen.'],
      ['The', 'fox', 'can', 'see', 'my', 'hen.'],
    ],
    correctScene: 1,
    scenes: [
      { picture: 'pig_hat_meadow', label: 'Pig in a hat' },
      { picture: 'hen_fox_meadow', label: 'Fox sees red hen' },
      { picture: 'bug_bus_meadow', label: 'Bug on a bus' },
    ],
  },
  {
    stage: 3, title: 'Bug on a Rug',
    lines: [
      ['A', 'bug', 'is', 'on', 'the', 'rug.'],
      ['The', 'cub', 'can', 'hop', 'on', 'the', 'bus.'],
    ],
    correctScene: 2,
    scenes: [
      { picture: 'bug_cup_meadow', label: 'Bug in a cup' },
      { picture: 'hen_bed_meadow', label: 'Hen on a bed' },
      { picture: 'bug_rug_bus_meadow', label: 'Bug on rug & bus' },
    ],
  },
  {
    stage: 4, title: 'To the Van',
    lines: [
      ['We', 'go', 'to', 'the', 'van.'],
      ['The', 'fox', 'and', 'the', 'dog'],
      ['can', 'hop', 'in.'],
    ],
    correctScene: 0,
    scenes: [
      { picture: 'van_fox_dog_meadow', label: 'Fox & dog in van' },
      { picture: 'jet_cat_sky', label: 'Cat by a jet' },
      { picture: 'boat_pig_water', label: 'Pig in a boat' },
    ],
  },
  {
    stage: 5, title: 'King on the Ship',
    lines: [
      ['The', 'king', 'can', 'see', 'a', 'fish'],
      ['on', 'the', 'ship.'],
      ['The', 'duck', 'has', 'a', 'sock.'],
    ],
    correctScene: 1,
    scenes: [
      { picture: 'moth_hat_night', label: 'Moth on a hat' },
      { picture: 'king_fish_ship_duck_sock_water', label: 'King, fish, ship & duck' },
      { picture: 'frog_drum_meadow', label: 'Frog on a drum' },
    ],
  },
  {
    stage: 6, title: 'Green Frog',
    lines: [
      ['We', 'like', 'the', 'green', 'frog'],
      ['on', 'the', 'drum.'],
      ['Sam', 'said', 'the', 'tent', 'is', 'fun.'],
    ],
    correctScene: 0,
    scenes: [
      { picture: 'frog_drum_tent_meadow', label: 'Frog on drum by tent' },
      { picture: 'duck_sock_ship_water', label: 'Duck & sock on ship' },
      { picture: 'fox_box_meadow', label: 'Fox in a box' },
    ],
  },
  {
    stage: 7, title: 'Gift in the Nest',
    lines: [
      ['Here', 'we', 'go!'],
      ['The', 'frog', 'and', 'the', 'duck'],
      ['have', 'a', 'gift', 'in', 'the', 'nest.'],
    ],
    correctScene: 2,
    scenes: [
      { picture: 'cat_mat_meadow', label: 'Cat on a mat' },
      { picture: 'king_ship_water', label: 'King on a ship' },
      { picture: 'frog_duck_gift_nest_meadow', label: 'Frog & duck with gift' },
    ],
  },
];

export const STORY_PROBLEMS: readonly StoryProblem[] = [
  {
    isSub: false, a: 2, b: 1, noun: 'cat', nounPlural: 'cats',
    lines: [['2', 'cats', 'sit', 'in', 'the', 'sun.'], ['1', 'cat', 'hops', 'in.']],
    spoken: 'Two cats sit in the sun. One more cat hops in. How many cats in all?',
    question: 'How many cats in all?',
  },
  {
    isSub: false, a: 3, b: 2, noun: 'pig', nounPlural: 'pigs',
    lines: [['3', 'pigs', 'sit', 'in', 'a', 'pen.'], ['2', 'pigs', 'trot', 'in.']],
    spoken: 'Three pigs sit in a pen. Two more pigs trot in. How many pigs in all?',
    question: 'How many pigs in all?',
  },
  {
    isSub: true, a: 4, b: 2, noun: 'bug', nounPlural: 'bugs',
    lines: [['4', 'bugs', 'sit', 'on', 'a', 'log.'], ['2', 'bugs', 'hop', 'off.']],
    spoken: 'Four bugs sit on a log. Two bugs hop off. How many bugs now?',
    question: 'How many bugs now?',
  },
  {
    isSub: false, a: 3, b: 2, noun: 'hen', nounPlural: 'hens',
    lines: [['3', 'red', 'hens', 'sit', 'in', 'the', 'sun.'], ['2', 'hens', 'hop', 'in.']],
    spoken: 'Three red hens sit in the sun. Two hens hop in. How many hens in all?',
    question: 'How many hens in all?',
  },
  {
    isSub: true, a: 5, b: 2, noun: 'frog', nounPlural: 'frogs',
    lines: [['5', 'frogs', 'sit', 'on', 'a', 'mat.'], ['2', 'frogs', 'hop', 'off.']],
    spoken: 'Five green frogs sit on a mat. Two frogs hop off. How many frogs now?',
    question: 'How many frogs now?',
  },
  {
    isSub: false, a: 4, b: 3, noun: 'duck', nounPlural: 'ducks',
    lines: [['4', 'ducks', 'swim', 'at', 'the', 'pond.'], ['3', 'ducks', 'swim', 'in.']],
    spoken: 'Four ducks swim at the pond. Three more ducks swim in. How many ducks in all?',
    question: 'How many ducks in all?',
  },
  {
    isSub: true, a: 3, b: 3, noun: 'bug', nounPlural: 'bugs',
    lines: [['3', 'bugs', 'sit', 'on', 'a', 'cup.'], ['3', 'bugs', 'hop', 'off.']],
    spoken: 'Three bugs sit on a cup. Three bugs hop off. How many bugs now?',
    question: 'How many bugs now?',
  },
];

/** `cat` for one, `cats` for any other count. */
export const nounFor = (problem: StoryProblem, count: number): string => (count === 1 ? problem.noun : problem.nounPlural);

/** The different words that `mask` picks out of a story. */
export function wordsToSpot(story: Story, mask: number): string[] {
  const picked = story.lines.flat().filter((_, i) => mask & (1 << i));
  return [...new Set(picked.map(lettersOnly))];
}

export interface ParametricStoryAnimal {
  noun: string;
  nounPlural: string;
  place: string;
}

export const PARAMETRIC_STORY_ANIMALS: readonly ParametricStoryAnimal[] = [
  { noun: 'cat', nounPlural: 'cats', place: 'on a mat' },
  { noun: 'pig', nounPlural: 'pigs', place: 'in a pen' },
  { noun: 'bug', nounPlural: 'bugs', place: 'on a log' },
  { noun: 'hen', nounPlural: 'hens', place: 'in the sun' },
  { noun: 'frog', nounPlural: 'frogs', place: 'at the pond' },
  { noun: 'duck', nounPlural: 'ducks', place: 'in the pond' },
  { noun: 'dog', nounPlural: 'dogs', place: 'on a rug' },
  { noun: 'fox', nounPlural: 'foxes', place: 'by the den' },
];

/** Builds an addition, subtraction, or missing-addend story problem for upper math tiers. */
export function buildParametricStoryProblem(opts: {
  animal: ParametricStoryAnimal;
  isSub: boolean;
  missingAddend: boolean;
  a: number;
  b: number;
}): StoryProblem & { answer: number } {
  const { animal, isSub, missingAddend, a, b } = opts;
  const wordA = a === 1 ? animal.noun : animal.nounPlural;
  if (missingAddend) {
    const total = a + b;
    const totalWord = total === 1 ? animal.noun : animal.nounPlural;
    return {
      isSub: false,
      a,
      b: total,
      answer: b,
      noun: animal.noun,
      nounPlural: animal.nounPlural,
      lines: [
        [String(a), wordA, `${animal.place}.`],
        ['We', 'want', String(total), `${totalWord}.`],
      ],
      spoken: `${a} ${wordA} are ${animal.place}. We want ${total} ${totalWord}. How many more ${animal.nounPlural}?`,
      question: `How many more ${animal.nounPlural}?`,
    };
  }
  const wordB = b === 1 ? animal.noun : animal.nounPlural;
  if (isSub) {
    const hopVerb = b === 1 ? 'hops' : 'hop';
    return {
      isSub: true,
      a,
      b,
      answer: a - b,
      noun: animal.noun,
      nounPlural: animal.nounPlural,
      lines: [
        [String(a), wordA, `${animal.place}.`],
        [String(b), wordB, hopVerb, 'off.'],
      ],
      spoken: `${a} ${wordA} sit ${animal.place}. ${b} ${wordB} ${hopVerb} off. How many ${animal.nounPlural} now?`,
      question: `How many ${animal.nounPlural} now?`,
    };
  }
  const joinVerb = b === 1 ? 'joins' : 'join';
  return {
    isSub: false,
    a,
    b,
    answer: a + b,
    noun: animal.noun,
    nounPlural: animal.nounPlural,
    lines: [
      [String(a), wordA, `${animal.place}.`],
      [String(b), wordB, joinVerb, 'in.'],
    ],
    spoken: `${a} ${wordA} sit ${animal.place}. ${b} more ${wordB} ${joinVerb} in. How many ${animal.nounPlural} in all?`,
    question: `How many ${animal.nounPlural} in all?`,
  };
}
