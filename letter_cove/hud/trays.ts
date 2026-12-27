/** The pictures to pick from: cards for Starts With, and crates for Read the Word. */
import { type CoveState, MODE, PHASE } from '../shared/bridge.ts';
import { wordPicture } from '../shared/pictures.ts';
import { WORD_BANK } from '../shared/words.ts';
import { ICONS } from './icons.ts';
import { animate, byId, hasBit, setContent, setShown } from './page.ts';
import { type Comparison, comparedWord, readComparison } from './word_boards.ts';

const WIGGLE_MS = 500;

export function showTrays(state: CoveState): void {
  const words = state.huntWords.slice(0, state.huntCount).map((id) => WORD_BANK[id]);
  showTray(byId('hunt-tray'), state.mode === MODE.hunt, () => words.map((word, i) => pictureCard(word, i, hasBit(state.huntFoundMask, i))));
  showTray(byId('crate-tray'), state.mode === MODE.decode, () => {
    const comparison = readComparison(state);
    const isSolved = state.phase === PHASE.cheer || state.phase === PHASE.hatch || state.phase === PHASE.parade;
    return words.map((word, i) => crate(word, i, {
      isFound: isSolved && i === state.decodeTargetIdx,
      isFaded: hasBit(state.decodeFadeMask, i),
      comparison: comparison?.crate === i ? comparison : null,
    }));
  });
}

/** Changes only the cards that are different, so that the others keep their animation. */
function showTray(tray: HTMLElement, isShown: boolean, drawCards: () => string[]): void {
  setShown(tray, isShown);
  if (!isShown) return;
  const cards = drawCards();
  setContent(tray, '<div class="tray-place"></div>'.repeat(cards.length));
  cards.forEach((card, i) => setContent(tray.children[i], card));
}

const pictureCard = (word: string, i: number, isFound: boolean): string => `
  <button type="button" class="hunt-card ${isFound ? 'found' : ''}" data-action="pickCard" data-value="${i}"
    data-testid="hunt-card-${i}" aria-label="${isFound ? word : `Picture card ${i + 1}`}">
    <span class="hunt-star">${ICONS.foundStar}</span>
    <img src="${wordPicture(word)}" alt="">
    <span class="hunt-word">${isFound ? word : ''}</span>
  </button>`;

const crate = (
  word: string,
  i: number,
  { isFound, isFaded, comparison }: { isFound: boolean; isFaded: boolean; comparison: Comparison | null },
): string => `
  <button type="button" class="crate-card ${isFound ? 'found' : ''} ${isFaded ? 'faded' : ''} ${comparison ? 'flipped' : ''}"
    data-action="pickCrate" data-value="${i}" data-testid="crate-${i}" aria-label="Mystery crate ${i + 1}">
    <span class="crate-face"><img src="${wordPicture(word)}" alt=""></span>
    <span class="crate-flip-word">${comparison ? comparedWord(comparison) : ''}</span>
  </button>`;

export const wiggleCard = (i: number): void => animate(byId('hunt-tray').children[i]?.firstElementChild ?? null, 'wiggle', WIGGLE_MS);
export const wiggleCrate = (i: number): void => animate(byId('crate-tray').children[i]?.firstElementChild ?? null, 'wiggle', WIGGLE_MS);
