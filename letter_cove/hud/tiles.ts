/** The tiles that make up words and sums on the board. */
import type { CoveState } from '../shared/bridge.ts';
import { numberSvg, soundSvg } from '../shared/glyphs.ts';
import { NUMBER_INK, readTile, soundInk } from '../shared/tiles.ts';

const QUESTION_MARK = '<span class="tile-q" aria-hidden="true">?</span>';

export const drawSound = (sound: string): string => soundSvg(sound, soundInk(sound));

/** Two letters need a wider tile. */
export const widthClass = (sound: string): string => (sound.length === 2 ? 'digraph' : '');

/** The sounds of the word that the rules are asking for. */
export const readSounds = ({ wordToks, wordLen }: Pick<CoveState, 'wordToks' | 'wordLen'>): string[] =>
  wordToks.slice(0, wordLen).map((id) => readTile(id).sound ?? '');

/** A letter that says its sound when tapped. */
export function soundTile(sound: string, place: number, classes = ''): string {
  return `<button type="button" class="tile filled clickable ${widthClass(sound)} ${classes}" data-action="hearSound" data-value="${place}"
    data-testid="car-${place}" aria-label="Sound ${sound}">${drawSound(sound)}<span class="sr-only">${sound}</span></button>`;
}

/** An empty place. */
export const gapTile = (classes: string, testId = ''): string => `
  <div class="tile ${classes}" data-testid="${testId}">${QUESTION_MARK}<span class="sr-only">?</span></div>`;

/** A number, or a question mark in its place until it is known. */
export function numberTile(number: number, isKnown = true): string {
  if (!isKnown) return gapTile('numeral-medallion missing-slot');
  return `<div class="tile filled numeral-medallion celebrate">${numberSvg(number, NUMBER_INK)}<span class="sr-only">${number}</span></div>`;
}

export const sign = (text: string): string => `<span class="num-op" aria-hidden="true">${text}</span>`;
