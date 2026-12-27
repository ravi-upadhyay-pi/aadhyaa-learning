/**
 * Says and plays what happens in the game. `NARRATION` has one entry for each event of the rules,
 * and `ids.blood` lists what the event's three numbers mean.
 */
import { BIOME, type Cove, type CoveEvent, DIFF, EV, MODE, PHASE, WORLD, type WorldKey } from '../shared/bridge.ts';
import { STORIES, STORY_PROBLEMS, nounFor, wordsToSpot } from '../shared/stories.ts';
import { LETTERS, readTile } from '../shared/tiles.ts';
import { valleyItem } from '../shared/valley.ts';
import {
  ANCHORS, HEART_WORDS, WORD_BANK, capitalize, findDifference, firstSound, lettersOnly, spokenAs,
  splitSounds,
} from '../shared/words.ts';

export type NarrationKind = 'answer' | 'correction' | 'celebration' | 'prompt';

export interface NarrationPart {
  gap?: number;
  say?: string;
  clip?: string;
  sound?: string;
  level?: number;
  blend?: string[];
  word?: string;
  number?: number;
}

export interface NarratorEffects {
  harp: (from: number, count: number, spacing?: number) => void;
  fanfare: () => void;
  tapPop: () => void;
  splash: (power: number) => void;
  softBonk: () => void;
  clack: () => void;
  steamChug: () => void;
  bubblePop: (step: number) => void;
  marimba: (step: number, at?: number, level?: number) => void;
  whistle: () => void;
  stamp: () => void;
  woodTap: () => void;
  pageTurn: () => void;
  boing: () => void;
  seesawCreak: () => void;
  eggCrack: () => void;
  footstep: (walker: number) => void;
  starCollect: () => void;
  hoverTick: (place: number, target: string) => void;
  waterDrop: () => void;
}

export interface NarratorVoice {
  stop: () => void;
  say: (line: { kind: NarrationKind; parts: NarrationPart[]; key?: string; lockMs?: number }) => void;
}

export interface NarratorSound {
  effects: NarratorEffects;
  voice: NarratorVoice;
}

export interface NarratorHud {
  board: { showBounce: (tried: number, wanted: number) => void };
  story: { pulseWord: (place: number) => void; wiggleScene: (scene: number) => void; markWord: (place: number) => void };
  wiggleCard: (card: number) => void;
  wiggleCrate: (crate: number) => void;
  showNews: (news: { icon: string; title: string; subtitle: string }) => void;
  setCaption: (text: string) => void;
}

const GREAT_JOB: NarrationPart = { say: 'Great job!' };
const AWESOME: NarrationPart = { say: 'Awesome!' };
const TRY_AGAIN: NarrationPart = { say: 'Try again!' };

/** What the rules' small numbers mean inside an event. */
const STORY_WORD = { other: 0, found: 1, stretched: 2 } as const;
const SUM = { add: 1, subtract: 2 } as const;
const DINO = { add: 0, subtract: 1, compare: 2, balance: 3 } as const;
const COUNT_BY: Record<number, number> = { 5: 2, 6: 5, 7: 10 };

const storyWord = (id: number, place: number): string => lettersOnly(STORIES[id].lines.flat()[place]);

export class Narrator {
  private cove: Pick<Cove, 'U'>;
  sound: NarratorSound;
  effects: NarratorEffects;
  hud?: NarratorHud;
  events: CoveEvent[] = [];

  constructor({ cove, sound, hud }: { cove: Pick<Cove, 'U'>; sound: NarratorSound; hud?: NarratorHud }) {
    this.cove = cove;
    this.sound = sound;
    this.effects = sound.effects;
    this.hud = hud;
  }

  /** Tells one step of the game, given its events as `[kind, a, b, c]`. */
  tell(events: CoveEvent[]): void {
    this.events = events;
    for (const [kind, a, b, c] of events) NARRATION[kind]?.(this, a, b, c);
  }

  /** Speaks a line and shows it as a caption. `Voice` explains its parts, and `VoiceQueue` its kind. */
  say(
    kind: NarrationKind,
    parts: NarrationPart[],
    { caption = captionFor(parts), ...line }: { caption?: string; key?: string; lockMs?: number } = {},
  ): void {
    this.hud?.setCaption(caption);
    this.sound.voice.say({ kind, parts, ...line });
  }

  greet(wordId: number): void {
    this.effects.marimba(5 + (wordId % 4), 0, 0.2);
    this.effects.marimba(7 + (wordId % 4), 0.1, 0.2);
    this.say('answer', [{ word: `${WORD_BANK[wordId]}!` }]);
  }

  read(name: WorldKey): number {
    return this.cove.U[WORLD[name]];
  }

  readList(name: WorldKey, length: number): number[] {
    return Array.from(this.cove.U.subarray(WORLD[name], WORLD[name] + length));
  }

  /** Picture patterns use number tiles to stand for things of the valley. */
  get isPicturePattern(): boolean {
    return this.read('mode') === MODE.pattern && this.read('patternKind') < 4;
  }

  valleyName(number: number): string {
    return valleyItem(this.read('numTheme'), number).name;
  }

  /** The part of a line that says what is on a tile. */
  nameTile(id: number): NarrationPart {
    const { sound, number, block, heart } = readTile(id);
    if (heart) return { word: 'heart' };
    if (sound) return { sound };
    if (block !== undefined) return { number: block };
    return this.isPicturePattern ? { word: this.valleyName(number ?? 0) } : { number };
  }
}

function captionFor(parts: NarrationPart[]): string {
  return parts
    .map(({ say, word, sound, number }) => say ?? word ?? (sound ? `/${sound}/` : number ?? ''))
    .filter((text) => text !== '')
    .join(' ');
}

/** Puts a pause between parts. */
const spaced = (parts: NarrationPart[], gap: number): NarrationPart[] => parts.flatMap((part, i) => (i === 0 ? [part] : [{ gap }, part]));

/** Speaks every target heart word clearly without double "and and" phrasing. */
function targetWordParts(words: readonly string[]): NarrationPart[] {
  return words.flatMap((word, i): NarrationPart[] => (
    i === 0
      ? [{ say: 'Tap every' }, { gap: 140 }, { word }]
      : [{ gap: 200 }, { say: 'and tap every' }, { gap: 140 }, { word }]
  ));
}

type NarrationHandler = (narrator: Narrator, a: number, b: number, c: number) => void;

const NARRATION: Record<number, NarrationHandler> = {
  // ---- letters --------------------------------------------------------------

  [EV.askLetter](narrator, letter, isRepeat) {
    const sound = LETTERS[letter];
    narrator.say('prompt', [
      { gap: isRepeat ? 0 : 120 },
      { say: 'Find the sound!' },
      { gap: 140 },
      { sound },
      { gap: 180 },
      { word: ANCHORS[sound] },
      { gap: 200 },
      { sound },
    ], { key: `askLetter:${sound}` });
  },

  [EV.found](narrator, letter) {
    narrator.effects.harp(4, 7);
    narrator.say('answer', [{ sound: LETTERS[letter] }]);
  },

  [EV.anchor](narrator, letter) {
    const sound = LETTERS[letter];
    narrator.effects.fanfare();
    narrator.say('celebration', [{ gap: 260 }, { sound }, { gap: 160 }, { word: `${ANCHORS[sound]}!` }]);
  },

  [EV.pick](narrator, place, tile) {
    narrator.effects.tapPop();
    if (narrator.read('biome') === BIOME.reef) narrator.effects.splash(0.7);
    narrator.effects.harp(2 + place * 2, 4, 0.07);
    narrator.say('answer', [narrator.nameTile(tile)]);
  },

  [EV.other](narrator, tapped, wanted) {
    narrator.effects.softBonk();
    const tile = readTile(tapped);
    const name = narrator.nameTile(tapped);
    if (tile.number !== undefined && narrator.isPicturePattern) {
      narrator.say('correction', [name, { gap: 240 }, TRY_AGAIN], { caption: `${narrator.valleyName(tile.number)} — listen to the pattern again!` });
    } else if (tile.number !== undefined) {
      narrator.say('correction', wanted >= 0 ? [name, { gap: 260 }, TRY_AGAIN] : [name]);
    } else if (tile.sound && wanted >= 0) {
      narrator.say('correction', spaced([name, { say: 'Almost, listen closely!' }, narrator.nameTile(wanted)], 220));
    } else if (!tile.block) {
      narrator.say('correction', [name]);
    }
  },

  [EV.dock](narrator, place) {
    narrator.effects.clack();
    if (narrator.read('biome') === BIOME.city) narrator.effects.steamChug();
    narrator.effects.marimba(2 + place * 2);
  },

  [EV.hint](narrator, level) {
    narrator.effects.harp(6 + level, 4, 0.09);
  },

  [EV.splash](narrator, percent) {
    narrator.effects.splash(percent / 100);
  },

  // ---- starting sounds ------------------------------------------------------

  [EV.askHunt](narrator, letter, _, isRepeat) {
    const sound = LETTERS[letter];
    narrator.say('prompt', [
      { gap: isRepeat ? 0 : 260 },
      { say: 'Find all the words that start with' },
      { gap: 160 },
      { sound },
      { gap: 200 },
      { word: ANCHORS[sound] },
    ]);
  },

  [EV.huntGood](narrator, card, wordId, isLast) {
    const word = WORD_BANK[wordId];
    narrator.effects.bubblePop(card);
    narrator.effects.harp(4 + card, 6, 0.06);
    if (isLast) {
      narrator.effects.fanfare();
      narrator.say('celebration', [{ word: `${word}!` }, { gap: 180 }, GREAT_JOB]);
    } else {
      narrator.say('answer', [{ word: `${word}!` }, { gap: 150 }, { sound: LETTERS[narrator.read('target')] }, { word }]);
    }
  },

  [EV.huntWrong](narrator, card, wordId, letter) {
    narrator.hud?.wiggleCard(card);
    narrator.effects.softBonk();
    narrator.say('correction', [
      { word: WORD_BANK[wordId] }, { gap: 150 }, { sound: LETTERS[letter] }, { gap: 200 }, TRY_AGAIN,
    ]);
  },

  // ---- spelling -------------------------------------------------------------

  [EV.askWord](narrator, wordId, hintedTile, isRepeat) {
    const word = WORD_BANK[wordId];
    const hint: NarrationPart[] = hintedTile < 0 ? [] : [
      { gap: 260 },
      ...splitSounds(word).flatMap((sound): NarrationPart[] => [{ sound }, { gap: 110 }]),
      { gap: 220 },
      narrator.nameTile(hintedTile),
    ];
    const isHard = narrator.read('effDiff') === DIFF.hard;
    narrator.say('prompt', [
      { gap: isRepeat ? 0 : 280 }, { say: 'Spell the word!' }, { gap: 180 }, { word }, ...hint,
    ], { ...(isHard ? { caption: 'Listen and spell the word!' } : {}), key: `askWord:${word}` });
  },

  [EV.next](narrator, tile) {
    const sound = readTile(tile).sound ?? '';
    narrator.say('prompt', [{ gap: 360 }, { sound }], { caption: `Find /${spokenAs(sound)}/!` });
  },

  [EV.blend](narrator, place, tile) {
    narrator.effects.marimba(4 + place * 2, 0, 0.26);
    narrator.say('answer', [narrator.nameTile(tile)]);
  },

  [EV.word](narrator, wordId) {
    [4, 6, 8].forEach((step, i) => narrator.effects.marimba(step, i * 0.12, 0.2));
    narrator.say('celebration', [{ word: `${WORD_BANK[wordId]}!` }]);
  },

  [EV.waveSweep](narrator, wordId) {
    const word = WORD_BANK[wordId];
    narrator.effects.whistle();
    narrator.effects.steamChug();
    narrator.say('celebration', [{ blend: splitSounds(word), word }, { gap: 140 }, GREAT_JOB], {
      caption: word, key: `wave:${word}`,
    });
  },

  [EV.askMissing](narrator, wordId, _, isRepeat) {
    const question: NarrationPart[] = [{ gap: isRepeat ? 0 : 280 }, { say: 'Find the missing letter!' }];
    if (narrator.read('effDiff') === DIFF.easy) {
      narrator.say('prompt', [...question, { gap: 200 }, { word: WORD_BANK[wordId] }]);
    } else {
      narrator.say('prompt', question, { caption: 'Which letter is missing?' });
    }
  },

  [EV.askHeart](narrator, id) {
    const { word, sentence } = HEART_WORDS[id];
    narrator.say('prompt', [{ gap: 200 }, { say: 'Tap the sounds and stamp the heart!' }, { gap: 160 }, { word }], {
      caption: `"${word}" — ${sentence}`,
    });
  },

  [EV.heartStamp](narrator, _place, _tile, isLast) {
    narrator.effects.stamp();
    if (isLast) narrator.effects.harp(5, 4, 0.05);
  },

  [EV.heartGood](narrator, id, followsRules) {
    const word = `${HEART_WORDS[id].word}!`;
    narrator.effects.fanfare();
    if (followsRules) {
      narrator.say('celebration', [{ word }, { gap: 160 }, { say: 'Sound it out! Every letter follows the rules!' }], {
        caption: `${word} Sound it out!`,
      });
    } else {
      narrator.say('celebration', [{ word }, { gap: 160 }, GREAT_JOB]);
    }
  },

  // ---- reading --------------------------------------------------------------

  [EV.askDecode](narrator, _wordId, _count, isRepeat) {
    narrator.effects.harp(4, 3, 0.06);
    narrator.say('prompt', [{ gap: isRepeat ? 0 : 180 }, { say: 'Read the word and pick the matching crate!' }]);
  },

  [EV.crateFlip](narrator, crate, wordId, fallbackPlace) {
    const picked = WORD_BANK[wordId];
    const wanted = WORD_BANK[narrator.read('word')];
    const { place, otherPlace } = findDifference(wanted, picked, fallbackPlace);
    const wantedSound = splitSounds(wanted)[place];
    narrator.hud?.wiggleCrate(crate);
    narrator.effects.softBonk();
    narrator.say('correction', [
      { say: "That's" }, { word: picked }, { gap: 160 }, { sound: splitSounds(picked)[otherPlace] }, { gap: 200 }, { sound: wantedSound },
    ], { lockMs: 600, caption: `That's ${picked} — listen for /${spokenAs(wantedSound)}/ in ${wanted}!` });
  },

  [EV.stretch](narrator, wordId) {
    const blend = splitSounds(WORD_BANK[wordId]);
    narrator.effects.harp(5, 3, 0.06);
    narrator.say('correction', [{ blend }], { lockMs: 400, caption: blend.join(' — ') });
  },

  [EV.rescue](narrator, _crate, wordId) {
    const word = WORD_BANK[wordId];
    narrator.effects.harp(4, 5, 0.06);
    narrator.say('celebration', [{ blend: splitSounds(word), word }], { caption: word });
  },

  [EV.decodeGood](narrator, _crate, wordId) {
    narrator.effects.fanfare();
    narrator.say('celebration', [{ word: `${WORD_BANK[wordId]}!` }, { gap: 180 }, GREAT_JOB]);
  },

  [EV.askStory](narrator, id, isReading, isRepeat) {
    const gap: NarrationPart = { gap: isRepeat ? 0 : 200 };
    if (!isReading) {
      const words = wordsToSpot(STORIES[id], narrator.read('storyTargetMask'));
      narrator.say('prompt', [gap, ...targetWordParts(words)], {
        caption: `Tap every '${words.join("' & '")}'!`,
      });
      return;
    }
    // The last word was found in this same step, and is said first.
    const found = narrator.events.find(([kind, , result]) => kind === EV.storyWord && result === STORY_WORD.found);
    const opening: NarrationPart[] = found ? [{ word: `${storyWord(id, found[1])}!` }, { gap: 200 }] : [gap];
    narrator.effects.pageTurn();
    narrator.say('prompt', [...opening, { say: 'Which picture matches the story?' }], {
      caption: 'Tap any word to sound it out, then pick the matching picture!',
    });
  },

  [EV.storyWord](narrator, place, result, id) {
    const word = storyWord(id, place);
    if (result === STORY_WORD.other) {
      const sound = firstSound(word);
      narrator.effects.woodTap();
      narrator.hud?.story.pulseWord(place);
      narrator.say('answer', [{ sound, level: 0.48 }]);
    } else if (result === STORY_WORD.found) {
      narrator.effects.stamp();
      const isLast = narrator.events.some(([kind]) => kind === EV.askStory);
      if (!isLast) narrator.say('answer', [{ word: `${word}!` }]);
    } else if (result === STORY_WORD.stretched) {
      const blend = splitSounds(word);
      narrator.hud?.story.markWord(place);
      narrator.say('answer', [{ blend }], { caption: blend.join(' — ') });
    } else {
      narrator.hud?.story.markWord(place);
      narrator.say('answer', [{ word: `${word}!` }]);
    }
  },

  [EV.unlockPage](narrator, _id, isRight, scene) {
    if (isRight) {
      narrator.effects.pageTurn();
      narrator.effects.fanfare();
      narrator.say('celebration', [{ gap: 160 }, { say: 'Page unlocked in your Storybook Archive!' }]);
    } else {
      narrator.hud?.story.wiggleScene(scene);
      narrator.effects.softBonk();
      narrator.say('correction', [TRY_AGAIN]);
    }
  },

  // ---- numbers --------------------------------------------------------------

  [EV.numStep](narrator, number) {
    narrator.effects.marimba(2 + (number % 7), 0, 0.18);
    narrator.say('answer', [{ number }]);
  },

  [EV.numGood](narrator, answer, operation, start) {
    narrator.effects.fanfare();
    if (operation === SUM.subtract && answer === 0) {
      narrator.say('celebration', [{ gap: 180 }, { say: 'Empty wagon, zero dinos left!' }]);
      return;
    }
    const equals: NarrationPart[] = [{ word: 'equals' }, { number: answer }, { gap: 180 }, AWESOME];
    if (operation === SUM.add) {
      narrator.say('celebration', [{ gap: 180 }, { number: start }, { word: 'plus' }, { number: answer - start }, ...equals]);
    } else if (operation === SUM.subtract) {
      narrator.say('celebration', [{ gap: 180 }, { number: start }, { say: 'minus' }, { number: start - answer }, ...equals]);
    } else {
      narrator.say('celebration', [{ gap: 180 }, { number: answer }, { gap: 180 }, GREAT_JOB]);
    }
  },

  [EV.askStargrid](narrator, isFilling, count) {
    if (isFilling) {
      narrator.say('prompt', [{ gap: 180 }, { say: 'Load the star pod!' }, { gap: 140 }, { number: count }], {
        caption: `Load ${count} star-gems!`,
      });
    } else {
      narrator.say('prompt', [{ gap: 220 }, { say: 'How many stars did you see?' }]);
    }
  },

  [EV.stargridPeek](narrator) {
    narrator.effects.harp(5, 4, 0.05);
    narrator.say('answer', [{ say: 'Let us peek again!' }]);
  },

  [EV.askRocket](narrator, isSplitting, whole, part) {
    narrator.effects.harp(3, 4, 0.06);
    if (isSplitting) {
      narrator.say('prompt', [
        { gap: 150 }, { say: 'Split the booster rod!' }, { gap: 100 }, { say: `Split the ${whole}-block into two boosters!` },
      ], { caption: `Split ${whole} = ? + ?` });
    } else {
      narrator.say('prompt', [
        { gap: 150 }, { say: `Our rocket needs ${whole}!` }, { gap: 100 }, { say: `We have ${part}. Which block fills the gap?` },
      ], { caption: `${part} + ? = ${whole}` });
    }
  },

  [EV.rodBounce](narrator, tried, wanted, isTooLong) {
    const part = narrator.read('rocketPartA');
    narrator.effects.boing();
    narrator.effects.softBonk();
    narrator.hud?.board.showBounce(tried, wanted);
    // The board shows this sum, so the caption stays empty.
    narrator.say('correction', [
      { number: part }, { word: 'plus' }, { number: tried }, { say: 'makes' }, { number: part + tried },
      { gap: 150 }, { say: isTooLong > 0 ? 'too long!' : 'too short!' },
    ], { caption: '' });
  },

  [EV.askDino](narrator, question, first, second) {
    if (question === DINO.compare || question === DINO.balance) narrator.effects.seesawCreak();
    else narrator.effects.harp(4, 3, 0.06);
    const builder: Record<number, () => [string[], string]> = {
      [DINO.add]: () => [
        [`${first} baby dinos on the wagon!`, `${second} more hop aboard!`, 'How many dinos now?'],
        `${first} + ${second} dinos!`,
      ],
      [DINO.subtract]: () => [
        [`${first} baby dinos on the wagon!`, `${second} dinos hop off!`, 'How many are left?'],
        `${first} - ${second} dinos!`,
      ],
      [DINO.compare]: () => (narrator.read('numKind') === 1
        ? [['Tap the lighter side, fewer!'], 'Tap the lighter side — FEWER!']
        : [['Tap the heavier side, more!'], 'Tap the heavier side — MORE!']),
      [DINO.balance]: () => [
        [`Left has ${first}! Right has ${second}.`, 'Make both sides equal!'],
        'Make both sides equal!',
      ],
    };
    const [lines, caption] = builder[question]();
    narrator.say('prompt', [{ gap: 140 }, ...spaced(lines.map((say) => ({ say })), 100)], { caption });
  },

  [EV.seesawHint](narrator, _side, left, right) {
    narrator.effects.softBonk();
    narrator.effects.seesawCreak();
    narrator.say('correction', spaced([{ number: left }, { number: right }, TRY_AGAIN], 160));
  },

  [EV.askPattern](narrator, kind) {
    narrator.effects.harp(4, 3, 0.06);
    if (kind in COUNT_BY) {
      const step = COUNT_BY[kind];
      narrator.say('prompt', [{ gap: 160 }, { say: 'Skip count together!' }, { gap: 140 }, { number: step }], {
        caption: `Skip count by ${step}s!`,
      });
      return;
    }
    const missing = narrator.read('patternMissingIdx');
    const names = narrator.readList('patternSeq', narrator.read('patternLen'))
      .map((value): NarrationPart => (narrator.isPicturePattern ? { word: narrator.valleyName(value) } : { number: value % 100 }));
    const parts = names.flatMap((name, i): NarrationPart[] => (i === missing ? [{ word: 'hmm' }, { gap: 140 }] : [name, { gap: 150 }]));
    const labels = names.map(({ word, number }, i) => (i === missing ? '?' : word ?? number));
    narrator.say('prompt', [{ gap: 160 }, ...parts, { say: 'What comes next in the pattern?' }], {
      caption: `${labels.join(narrator.isPicturePattern ? ' · ' : ', ')} — What comes next?`,
    });
  },

  [EV.patternGood](narrator, answer) {
    narrator.effects.fanfare();
    const name: NarrationPart = narrator.isPicturePattern ? { word: `${narrator.valleyName(answer)}!` } : { number: answer };
    narrator.say('celebration', [{ gap: 150 }, name, { gap: 160 }, GREAT_JOB]);
  },

  [EV.askStoryCove](narrator, id) {
    const { spoken } = STORY_PROBLEMS[id];
    const sentences = (spoken.match(/[^.!?]+[.!?]/g) ?? [spoken]).map((say): NarrationPart => ({ say: say.trim() }));
    narrator.say('prompt', [{ gap: 150 }, ...spaced(sentences, 110)], { caption: spoken });
  },

  [EV.storyCoveGood](narrator, answer, id) {
    const word = nounFor(STORY_PROBLEMS[id], answer);
    narrator.effects.fanfare();
    narrator.say('celebration', [{ gap: 150 }, { number: answer }, { gap: 100 }, { word }, { gap: 160 }, AWESOME], {
      caption: `${answer} ${word}! Awesome!`,
    });
  },

  // ---- critters and worlds --------------------------------------------------

  [EV.hatch](narrator, wordId) {
    narrator.effects.eggCrack();
    narrator.effects.fanfare();
    narrator.hud?.showNews({
      icon: '\u{1F423}',
      title: `${capitalize(WORD_BANK[wordId])} Hatched!`,
      subtitle: 'Welcome to Critter Sanctuary Meadow!',
    });
  },

  [EV.greet](narrator, wordId) {
    narrator.greet(wordId);
  },

  [EV.step](narrator, critter) {
    narrator.effects.footstep(critter);
  },

  [EV.home](narrator) {
    narrator.effects.harp(3, 6);
  },

  [EV.mode](narrator) {
    narrator.sound.voice.stop();
    narrator.hud?.setCaption('');
  },

  [EV.diff](narrator) {
    narrator.effects.harp(4, 3, 0.05);
  },

  [EV.biome](narrator) {
    narrator.effects.harp(3, 5, 0.06);
  },

  [EV.helpCoach](narrator, who, tierOrMode, modeOrSub) {
    coachHelp(narrator, who, tierOrMode, modeOrSub);
  },
};

function countBits(mask: number): number {
  let count = 0;
  for (let rest = mask >>> 0; rest > 0; rest &= rest - 1) count++;
  return count;
}

function playWorldFoley(effects: NarratorEffects, biome: number): void {
  if (biome === BIOME.reef) {
    effects.bubblePop(3);
    effects.splash(0.5);
  } else if (biome === BIOME.city) {
    effects.whistle();
    effects.steamChug();
  } else if (biome === BIOME.space) {
    effects.starCollect();
  } else {
    effects.harp(4, 4, 0.05);
  }
}

function coachHelp(narrator: Narrator, who: number, tierOrMode: number, modeOrSub: number): void {
  const { effects } = narrator;
  if (who >= 1) {
    effects.marimba(5, 0, 0.18);
    if (tierOrMode === MODE.storyCove) {
      const problem = STORY_PROBLEMS[narrator.read('storyCoveId')];
      if (!problem) return;
      narrator.say('prompt', [{ say: `${problem.question} Tap a wagon!` }]);
      return;
    }
    const count = who === 1 ? narrator.read('numA') : narrator.read('numB');
    const parts: NarrationPart[] = [];
    for (let i = 1; i <= count; i++) parts.push({ number: i }, { gap: 140 });
    parts.push({ say: modeOrSub === DINO.subtract && who === 2 ? 'hopped away!' : 'baby dinos!' });
    narrator.say('prompt', parts);
    return;
  }

  playWorldFoley(effects, narrator.read('biome'));
  const tier = Math.max(1, tierOrMode);
  const mode = modeOrSub;
  const { parts, caption } = coachLineForMode(narrator, mode, tier);
  if (parts.length > 0) narrator.say('prompt', parts, caption !== undefined ? { caption } : undefined);
}

function coachLineForMode(narrator: Narrator, mode: number, tier: number): { parts: NarrationPart[]; caption?: string } {
  if (mode === MODE.safari) {
    const sound = LETTERS[narrator.read('target')] ?? 's';
    const anchor = ANCHORS[sound] ?? 'sun';
    if (tier === 1) return { parts: [{ say: 'Listen!' }, { sound }, { gap: 120 }, { word: anchor }, { say: 'Tap the letter that says' }, { sound }] };
    if (tier === 2) return { parts: [{ say: 'Look at the rafts! Which one says' }, { sound }, { say: 'like' }, { word: anchor }] };
    return { parts: [{ say: 'There it is!' }, { sound }] };
  }
  if (mode === MODE.hunt) {
    const sound = LETTERS[narrator.read('target')] ?? 's';
    const remaining = countBits(narrator.read('huntMatchMask')) - countBits(narrator.read('huntMatchMask') & narrator.read('huntFoundMask'));
    if (tier >= 2 && remaining === 1) return { parts: [{ say: 'One more' }, { sound }, { say: 'picture to find!' }] };
    if (tier >= 2) return { parts: [{ say: 'Say each picture! Which ones start with' }, { sound }] };
    return { parts: [{ say: 'Find the pictures that start with' }, { sound }, { say: 'Tap them!' }] };
  }
  if (mode === MODE.words) {
    const word = WORD_BANK[narrator.read('word')] ?? 'cat';
    const len = narrator.read('wordLen');
    const filled = narrator.read('filled');
    const toks = narrator.readList('wordToks', 4);
    let nextSound = '';
    for (let i = 0; i < len; i++) {
      if ((filled & (1 << i)) === 0) {
        nextSound = readTile(toks[i]).sound ?? '';
        break;
      }
    }
    const isHard = narrator.read('effDiff') === DIFF.hard;
    const hideWordCaption = isHard ? 'Listen carefully and tap the next sound!' : undefined;
    if (!nextSound || narrator.read('phase') !== PHASE.play) {
      return { parts: [{ say: 'Yay! Tap the whistle to hear the word!' }] };
    }
    if (tier === 1 && filled === 0) {
      const soundParts: NarrationPart[] = splitSounds(word).flatMap((sound) => [{ sound }, { gap: 90 }]);
      return {
        parts: [{ say: 'Let us spell' }, { word }, ...soundParts, { say: 'Tap' }, { sound: nextSound }, { say: 'first!' }],
        caption: hideWordCaption,
      };
    }
    if (tier === 1) return { parts: [{ say: 'Next sound is' }, { sound: nextSound }, { say: 'Tap' }, { sound: nextSound }], caption: hideWordCaption };
    return { parts: [{ say: 'Tap' }, { sound: nextSound }, { say: 'on a train car!' }], caption: hideWordCaption };
  }
  if (mode === MODE.missing) {
    const word = WORD_BANK[narrator.read('word')] ?? 'cat';
    const toks = narrator.readList('wordToks', 4);
    const missSlot = narrator.read('missSlot');
    const missSound = readTile(toks[missSlot]).sound ?? 'c';
    const soundParts: NarrationPart[] = splitSounds(word).flatMap((sound) => [{ sound }, { gap: 90 }]);
    if (tier === 1) {
      return { parts: [{ say: 'A letter is missing from' }, { word }, ...soundParts, { say: 'Tap' }, { sound: missSound }] };
    }
    return { parts: [{ say: 'Listen closely!' }, { sound: missSound }, { word }, { say: 'Find' }, { sound: missSound }, { say: 'on a train car!' }] };
  }
  if (mode === MODE.decode) {
    const word = WORD_BANK[narrator.read('word')] ?? 'cat';
    if (tier === 1) return { parts: [{ say: 'Tap the dots to hear each sound, then tap the matching picture!' }] };
    return { parts: [{ say: 'Listen!' }, ...splitSounds(word).flatMap((sound): NarrationPart[] => [{ sound }, { gap: 110 }]), { say: 'Which picture is it?' }] };
  }
  if (mode === MODE.heart) {
    const { word } = HEART_WORDS[narrator.read('heartId')] ?? HEART_WORDS[0];
    const len = narrator.read('wordLen');
    const mask = narrator.read('heartMask');
    const filled = narrator.read('filled');
    const complete = (1 << len) - 1;
    const onlyHeartLeft = mask !== 0 && ((filled | mask) === complete) && (filled & mask) === 0;
    if (onlyHeartLeft) return { parts: [{ say: 'Now tap the pink heart to stamp the tricky part!' }] };
    if (tier >= 2) return { parts: [{ say: 'Listen for each letter in' }, { word }, { say: 'and tap it below!' }] };
    return { parts: [{ say: 'Let us build' }, { word }, { say: 'Tap the letters below!' }] };
  }
  if (mode === MODE.story) {
    if (narrator.read('storyPass') === 0) {
      const story = STORIES[narrator.read('storyId')];
      const words = story ? wordsToSpot(story, narrator.read('storyTargetMask')) : [];
      if (words.length > 0) {
        return {
          parts: [...targetWordParts(words), { gap: 120 }, { say: 'in the story!' }],
          caption: `Tap every '${words.join("' & '")}' in the story!`,
        };
      }
      return { parts: [{ say: 'Tap every sight word in the story!' }] };
    }
    return { parts: [{ say: 'Tap any word to hear it! Then tap the picture that matches the story!' }] };
  }
  if (mode === MODE.stargrid) {
    const target = narrator.read('gridTargetVal');
    if (narrator.read('stargridSubmode') === 1) {
      const left = target - countBits(narrator.read('gridFilledMask'));
      if (left > 0 && left < target) return { parts: [{ say: 'Tap' }, { number: left }, { say: 'more boxes!' }] };
      return { parts: [{ say: 'Tap the empty boxes to put' }, { number: target }, { say: 'stars inside!' }] };
    }
    if (tier === 1) return { parts: [{ say: 'Let us peek again! Count the stars, then tap the number!' }] };
    return { parts: [{ say: 'Count the stars! Tap the matching number below!' }] };
  }
  if (mode === MODE.rocket) {
    const whole = narrator.read('rocketWhole');
    const part = narrator.read('rocketPartA');
    if (narrator.read('rocketSubmode') === 1) {
      return { parts: [{ say: 'Tap a pair below to split' }, { number: whole }, { say: 'into two pieces!' }] };
    }
    if (tier >= 2) return { parts: [{ say: 'Which block adds with' }, { number: part }, { say: 'to make' }, { number: whole }] };
    return { parts: [{ say: 'We have' }, { number: part }, { say: 'and need' }, { number: whole }, { say: 'Tap the block that fills the space!' }] };
  }
  if (mode === MODE.pattern) {
    const kind = narrator.read('patternKind');
    const missing = narrator.read('patternMissingIdx');
    const names = narrator.readList('patternSeq', narrator.read('patternLen'))
      .filter((_, i) => i !== missing)
      .map((value): NarrationPart => (narrator.isPicturePattern ? { word: narrator.valleyName(value) } : { number: value % 100 }));
    if (kind in COUNT_BY) return { parts: [{ say: 'Count with me!' }, ...names, { say: 'Tap what comes next!' }] };
    return { parts: [{ say: 'Listen!' }, ...names, { say: 'What comes next? Tap a wagon!' }] };
  }
  if (mode === MODE.dino) {
    const sub = narrator.read('dinoSubmode');
    if (sub === DINO.add) {
      return { parts: [{ say: 'Count all the baby dinos!' }, { number: narrator.read('numA') }, { word: 'plus' }, { number: narrator.read('numB') }, { say: 'Tap the answer on a wagon!' }] };
    }
    if (sub === DINO.subtract) {
      return { parts: [{ number: narrator.read('numA') }, { say: 'dinos, and' }, { number: narrator.read('numB') }, { say: 'hopped away! Count who is left and tap a wagon!' }] };
    }
    if (sub === DINO.compare) {
      return {
        parts: [{
          say: narrator.read('numKind') === 1
            ? 'Look at both sides! Tap the side with fewer dinos!'
            : 'Look at both sides! Tap the side with more dinos!',
        }],
      };
    }
    return { parts: [{ say: 'Make both sides match! Tap a wagon!' }] };
  }
  if (mode === MODE.storyCove) {
    const problem = STORY_PROBLEMS[narrator.read('storyCoveId')];
    return problem ? { parts: [{ say: `${problem.spoken} Tap a wagon!` }], caption: problem.question } : { parts: [] };
  }
  if (mode === MODE.home) {
    return narrator.read('hatched') === 0
      ? { parts: [{ say: 'Tap any mystery shadow to spell its word and hatch a friend!' }] }
      : { parts: [{ say: 'Tap a friend to say hi, or tap a shadow to hatch a new one!' }] };
  }
  return { parts: [{ say: 'Tap an activity to play!' }] };
}
