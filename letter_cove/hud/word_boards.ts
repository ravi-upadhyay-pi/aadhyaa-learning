/** The boards on which words are spelled and read. */
import { type CoveState, MODE, PHASE } from '../shared/bridge.ts';
import { HEART_WORDS, WORD_BANK, findDifference, splitSounds } from '../shared/words.ts';
import { ICONS } from './icons.ts';
import { hasBit } from './page.ts';
import { drawSound, gapTile, readSounds, soundTile, widthClass } from './tiles.ts';

export interface Comparison {
  crate: number;
  word: string;
  place: number;
  otherPlace: number;
}

/** Spell the Word and Missing Letter: the word, with a gap for each letter that is not there yet. */
export function spellingBoard(state: CoveState): string {
  const sounds = readSounds(state);
  const placed = state.filled | state.landed;
  const nextPlace = sounds.findIndex((_, place) => !hasBit(state.filled, place));
  const singingPlace = state.waveSweep > 0 ? Math.min(sounds.length - 1, Math.floor(state.waveSweep * sounds.length)) : -1;
  const isCelebrating = state.phase === PHASE.blend || state.phase === PHASE.hatch || state.phase === PHASE.parade;

  const tiles = sounds.map((sound, place) => {
    if (hasBit(placed, place)) {
      return soundTile(sound, place, `${isCelebrating ? 'celebrate' : ''} ${place === singingPlace ? 'sweep-active' : ''}`);
    }
    const isAsked = state.mode === MODE.missing && place === state.missSlot;
    const isNext = state.mode === MODE.words && place === nextPlace && state.phase === PHASE.play;
    return gapTile(`${isAsked ? 'missing-slot' : isNext ? 'active-slot' : 'empty'} ${widthClass(sound)}`);
  });

  const isComplete = state.landed === (1 << sounds.length) - 1;
  const canBlend = Boolean(state.waveReady) || state.waveSweep > 0 || state.phase === PHASE.readyBlend || isComplete;
  return `<div class="word-strip">${tiles.join('')}</div>${canBlend ? blendButton(state.waveSweep > 0) : ''}`;
}

const blendButton = (isBlending: boolean): string => `
  <button type="button" id="wave-buoy" data-testid="wave-buoy" class="${isBlending ? 'sweeping' : ''}" data-action="blendWord"
    aria-label="Blend word sounds">${ICONS.whistle}<span>Blend</span></button>`;

/** Sight Words: letters to find, and a tricky part to stamp with a heart. */
export function heartWordBoard(state: CoveState): string {
  const sounds = readSounds(state);
  const isCelebrating = state.phase === PHASE.cheer || state.phase === PHASE.blend;
  const isDone = (place: number): boolean => isCelebrating || hasBit(state.filled | state.landed, place);
  const isTricky = (place: number): boolean => hasBit(state.heartMask, place);
  const nextPlace = sounds.findIndex((_, place) => !isTricky(place) && !isDone(place));

  const tiles = sounds.map((sound, place) => {
    if (isDone(place)) {
      return soundTile(sound, place, `${isCelebrating ? 'celebrate' : ''} ${isTricky(place) ? 'heart-stamped heart-slot' : ''}`);
    }
    if (isTricky(place)) return trickyTile(sound, place);
    const isNext = place === nextPlace && state.phase === PHASE.play;
    return gapTile(`${isNext ? 'active-slot' : 'empty'} ${widthClass(sound)}`, `heart-empty-${place}`);
  });

  return `<div class="bakery-wrap">
    <div class="bakery-bun-row">${tiles.map((tile) => `<div class="bun-cradle">${tile}</div>`).join('')}</div>
    <div class="bakery-foot">
      <div class="bakery-cue">${HEART_WORDS[state.heartId].sentence}</div>
      ${heartButton(state, sounds.findIndex((_, place) => isTricky(place) && !isDone(place)))}
    </div>
  </div>`;
}

const trickyTile = (sound: string, place: number): string => `
  <button type="button" class="tile heart-tricky ${widthClass(sound)}" data-action="stampHeart" data-value="${place}"
    data-testid="heart-slot-${place}" aria-label="Stamp heart on ${sound}">${drawSound(sound)}<span class="sr-only">${sound}</span></button>`;

function heartButton(state: CoveState, trickyPlace: number): string {
  const isPlaying = state.phase === PHASE.play;
  if (state.heartMask === 0) {
    const button = '<button type="button" id="heart-stamp-btn" class="follows-rules" data-testid="heart-stamp-btn" data-action="stampHeart" data-value="0"><span>\u2605</span><span>Sound-It-Out!</span></button>';
    return `<div class="sound-seal" data-testid="sound-seal">\u2605 Sound-It-Out!</div>${isPlaying ? button : ''}`;
  }
  if (trickyPlace < 0 || !isPlaying) return '<div class="sound-seal baked">\u2764 Heart Baked!</div>';
  return `<button type="button" id="heart-stamp-btn" data-testid="heart-stamp-btn" data-action="stampHeart" data-value="${trickyPlace}"
    aria-label="Stamp heart on tricky part"><span>\u2764</span><span>Stamp Heart</span></button>`;
}

/**
 * After a wrong crate in Read the Word, the sounds that tell the two words apart are marked.
 * Returns null while there is nothing to compare.
 */
export function readComparison(state: CoveState): Comparison | null {
  const crate = state.decodeFlipIdx;
  if (state.roundMisses === 0 || crate >= state.huntCount) return null;
  const word = WORD_BANK[state.huntWords[crate]];
  return { crate, word, ...findDifference(WORD_BANK[state.word], word, state.decodeDiffSlot) };
}

/** Read the Word: every letter, with a dot under it to hear its sound. */
export function readingBoard(state: CoveState): string {
  const comparison = readComparison(state);
  const columns = readSounds(state).map((sound, place) => `
    <div class="car-col">
      ${soundTile(sound, place, comparison?.place === place ? 'diff-amber' : '')}
      <button type="button" class="phoneme-dot" data-action="hearSound" data-value="${place}" data-testid="decode-phoneme-${place}"
        aria-label="Hear sound ${place + 1}"><span class="phoneme-dot-core" aria-hidden="true"></span></button>
    </div>`);
  const compared = comparison ? `<div class="crate-flip-word on-board" aria-label="Compare ${comparison.word}">${comparedWord(comparison)}</div>` : '';
  return `<div class="word-strip">${columns.join('')}</div>${compared}`;
}

/** A word in small letters, with the sound that makes it different marked. */
export const comparedWord = ({ word, otherPlace }: Pick<Comparison, 'word' | 'otherPlace'>): string => splitSounds(word).map((sound, place) => `
  <span class="crate-letter ${widthClass(sound)} ${place === otherPlace ? 'diff-amber' : ''}">${drawSound(sound)}<span class="sr-only">${sound}</span></span>`).join('');
