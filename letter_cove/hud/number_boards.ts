/** The boards for counting, adding, comparing, and patterns. */
import { type CoveState, DIFF, PHASE } from '../shared/bridge.ts';
import { wordPicture } from '../shared/pictures.ts';
import { STORY_PROBLEMS } from '../shared/stories.ts';
import { blockColor } from '../shared/tiles.ts';
import { valleyItem } from '../shared/valley.ts';
import { CORAL_STAR, GOLD_STAR } from './icons.ts';
import { hasBit } from './page.ts';
import { numberTile, sign } from './tiles.ts';

export interface BoardBounce {
  tried: number;
  wanted: number;
}

/** The rules set this bit once the right number is on its way to the board. */
const isSolved = ({ filled, phase }: Pick<CoveState, 'filled' | 'phase'>): boolean => hasBit(filled, 1) || phase === PHASE.cheer;

/** Count & Numbers: count stars that hide after a moment, or put stars into a frame. */
export function starBoard(state: CoveState): string {
  const count = state.gridTargetVal;
  const isFilling = state.stargridSubmode === 1;
  const starAt = (place: number): string => (place % 10 < 5 ? CORAL_STAR : GOLD_STAR);
  const cell = (place: number): string => {
    const hasStar = isFilling ? hasBit(state.gridFilledMask, place) : place < count;
    const [on, star] = hasStar ? ['on', starAt(place)] : ['', ''];
    if (!isFilling) return `<div class="tf-cell ${on}">${star}</div>`;
    return `<button type="button" class="pod-cell ${on}" data-action="pickCell" data-value="${place}" data-testid="pod-cell-${place}"
      aria-label="Star socket ${place + 1}">${star}</button>`;
  };
  const frame = (start: number): string => `<div class="ten-frame">${Array.from({ length: 10 }, (_, i) => cell(start + i)).join('')}</div>`;
  const frames = `<div class="ten-frames">${frame(0)}${count > 10 ? frame(10) : ''}</div>`;
  if (isFilling) return `<div class="num-strip">${numberTile(count)}${sign('=')}${frames}</div>`;

  const isOpen = state.shutterOpen || isSolved(state);
  return `<div class="num-strip">
    <div class="ten-frame-wrap">
      ${frames}
      <div class="star-shutter ${isOpen ? 'open' : ''}" aria-hidden="${isOpen}">&#10022; Peek-a-Boo Pod &#10022;</div>
    </div>
    ${sign('=')}
    ${numberTile(count, isSolved(state))}
  </div>`;
}

/** Number Blocks: find the block that fills the gap, or split one in two. `bounce` is the last wrong try. */
export function blockBoard(state: CoveState, { bounce }: { bounce: BoardBounce | null }): string {
  const { rocketWhole: whole, rocketPartA: part } = state;
  const isSplitting = state.rocketSubmode === 1;
  const hasDots = Boolean(state.cpaStepdown) || state.effDiff < DIFF.hard;
  const unit = (classes: string, length: number): string => {
    const isPale = length === 10;
    const dot = hasDots ? `<span class="rod-pip ${isPale ? 'on-pale' : ''}" aria-hidden="true"></span>` : '';
    return `<span class="rod-unit ${classes}"${length ? ` style="background:${blockColor(length)}"` : ''}>${dot}</span>`;
  };
  const units = Array.from({ length: whole }, (_, i) => {
    const fifth = i === 4 && whole > 5 ? 'anchor-5' : '';
    if (isSplitting) return unit(fifth, whole);
    if (i < part) return unit(fifth, part);
    return isSolved(state) ? unit(`solved ${fifth}`, whole - part) : unit(`gap ${fifth}`, 0);
  });
  if (!isSplitting) units.splice(part, 0, '<span class="num-op in-rod" aria-hidden="true">+</span>');

  return `<div class="rocket-wrap">
    <div class="rocket-gantry ${bounce ? 'rod-bounce' : ''}">
      <div class="rod-track" aria-label="${isSplitting ? `Block of ${whole}` : `${part} plus a missing block equals ${whole}`}">${units.join('')}</div>
      ${sign('=')}
      ${numberTile(whole)}
    </div>
    ${isSplitting && state.phase === PHASE.play ? cutButtons(whole) : ''}
    ${bounce ? bounceNote(part, whole, bounce) : ''}
  </div>`;
}

const cutButtons = (whole: number): string => `<div class="cut-wedge-row">${Array.from({ length: whole - 1 }, (_, i) => `
  <button type="button" class="cut-wedge-btn" data-action="pickCell" data-value="${i + 1}" data-testid="cut-wedge-${i + 1}"
    aria-label="Split ${i + 1} and ${whole - i - 1}"><span>&#9986;</span><span>${i + 1} + ${whole - i - 1}</span></button>`).join('')}</div>`;

const bounceNote = (part: number, whole: number, { tried, wanted }: BoardBounce): string => `
  <div class="rod-hint-pill" role="status">${part} + ${tried} = ${part + tried} \u2014 ${tried > wanted ? 'too long' : 'too short'} for ${whole}!</div>`;

const DINO = { add: 0, subtract: 1, compare: 2, balance: 3 } as const;

export function dinoBoard(state: CoveState): string {
  if (state.dinoSubmode === DINO.compare) return compareBoard(state);
  if (state.dinoSubmode === DINO.balance) return balanceBoard(state);
  return `<div class="num-strip">
    ${numberTile(state.numA)}
    <span class="num-op plus" aria-hidden="true">${state.dinoSubmode === DINO.subtract ? '-' : '+'}</span>
    ${numberTile(state.numB)}
    ${sign('=')}
    ${numberTile(state.target, isSolved(state))}
  </div>`;
}

function compareBoard(state: CoveState): string {
  const [kind, badge] = state.numKind === 1
    ? ['fewer', '<span class="seesaw-badge fewer">&#9660; FEWER</span>']
    : ['more', '<span class="seesaw-badge more">&#9650; MORE</span>'];
  // Without the numbers, children have to count.
  const hidesCounts = state.effDiff === DIFF.hard && !isSolved(state);
  const tray = (id: number, name: string, count: number): string => `
    <button type="button" class="seesaw-btn tap-prompt" data-action="pickTray" data-value="${id}" data-testid="seesaw-${id}"
      aria-label="${name} tray with ${count} dinos">${dinoTray(count, hidesCounts ? name : count)}</button>`;
  return `<div class="seesaw-board">
    <div class="seesaw-cue ${kind}" data-testid="seesaw-cue">${badge}</div>
    <div class="seesaw-wrap">
      ${tray(0, 'Left', state.dinoLeft)}${seesaw(state, '&#9650;')}${tray(1, 'Right', state.dinoRight)}
    </div>
  </div>`;
}

const balanceBoard = (state: CoveState): string => `<div class="seesaw-board">
  <div class="seesaw-cue" data-testid="seesaw-cue"><span class="seesaw-badge more">= BALANCE</span></div>
  <div class="seesaw-wrap">
    <div class="seesaw-btn">${dinoTray(state.dinoLeft, state.dinoLeft)}</div>
    ${seesaw(state, '=')}
    <div class="seesaw-btn">${dinoTray(state.dinoRight, `${state.dinoRight} + ?`)}</div>
  </div>
</div>`;

const seesaw = ({ seesawTilt }: Pick<CoveState, 'seesawTilt'>, symbol: string): string => `<div class="seesaw-beam" aria-hidden="true">
  <div class="seesaw-plank" style="transform: rotate(${(seesawTilt * 45).toFixed(1)}deg)"></div>
  <span>${symbol}</span>
</div>`;

/** One row for up to four dinos, two even rows above that, so children can count at a glance. */
function dinoTray(count: number, label: string | number): string {
  const columns = count > 4 ? Math.ceil(count / 2) : count;
  const dinos = '<img class="tray-dino" src="./img/stage_dino/prop_baby_dino.webp" alt="" draggable="false">'.repeat(count);
  return `<div class="dino-tray" style="grid-template-columns: repeat(${columns}, auto)">${dinos}</div><span class="tray-label">${label}</span>`;
}

/** The kinds of patterns below this one use pictures. */
const GROWING = 4;
/** What one dot stands for when counting in steps, and how it looks. */
const STEPS: Record<number, { size: number; look: string }> = {
  5: { size: 1, look: '' },
  6: { size: 5, look: 'flower' },
  7: { size: 10, look: 'pod' },
};

export function patternBoard(state: CoveState): string {
  const stones = state.patternSeq.slice(0, state.patternLen).map((value, i) => {
    if (i === state.patternMissingIdx && !isSolved(state)) {
      return '<div class="stone-pad missing-slot" data-testid="pattern-missing"><span class="tile-q">?</span></div>';
    }
    return `<div class="stone-pad" data-testid="pattern-pad-${i}">${stone(state, value % 100)}</div>`;
  });
  return `<div class="pattern-strip" data-testid="pattern-strip">${stones.join('')}</div>`;
}

function stone({ patternKind, numTheme }: Pick<CoveState, 'patternKind' | 'numTheme'>, value: number): string {
  if (patternKind < GROWING) {
    const { name, svg } = valleyItem(numTheme, value);
    return `${svg}<span class="stone-lbl">${name}</span>`;
  }
  const number = `<span class="stone-num">${value}</span>`;
  if (patternKind === GROWING) {
    const block = `<span class="stone-block" style="background:${blockColor(value)}"></span>`;
    return `<div class="stone-dots by-five">${block.repeat(value)}</div>${number}`;
  }
  const { size, look } = STEPS[patternKind];
  return `<div class="stone-dots">${`<span class="stone-dot ${look}"></span>`.repeat(value / size)}</div>${number}`;
}

/** Story Math, before the story opens: matching noun pictures showing the problem visually. */
export function storyMathBoard({ storyCoveId }: Pick<CoveState, 'storyCoveId'>): string {
  const { noun, a, b, isSub } = STORY_PROBLEMS[storyCoveId];
  const pic = wordPicture(noun);
  const rowA = `<img class="cove-story-pic" src="${pic}" alt="">`.repeat(a);
  const rowB = `<img class="cove-story-pic ${isSub ? 'leaving' : ''}" src="${pic}" alt="">`.repeat(b);
  return `<div class="cove-visual-board" data-testid="cove-visual-board">
    <button type="button" class="cove-visual-group" data-action="hear" data-value="${noun}" data-testid="cove-badge-${noun}" aria-label="Hear ${noun}">
      <span class="cove-pic-cluster">${rowA}</span>
      <span class="cove-visual-op">${isSub ? '&minus;' : '+'}</span>
      <span class="cove-pic-cluster">${rowB}</span>
      <span class="cove-visual-op">=</span>
      <span class="cove-visual-q">?</span>
    </button>
  </div>`;
}
