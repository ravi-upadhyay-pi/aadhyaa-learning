/** The open book in the village, and the baby dinos in the valley. */
import { type CoveState, MODE, type StageLayout } from '../shared/bridge.ts';
import { placeElement, setCssVars } from './motion.ts';
import { BOOK_IMAGE, DINO_IMAGE, type SceneState } from './worlds.ts';

let lastBookRect = '';

export function showBook(element: HTMLImageElement, { layout }: SceneState): void {
  if (!layout) return;
  const { book, page } = layout;
  element.hidden = !book.isShown;
  if (book.isShown) {
    if (!element.getAttribute('src')) element.src = BOOK_IMAGE;
    const rectKey = `${book.x.toFixed(1)},${book.y.toFixed(1)},${book.width.toFixed(1)},${book.height.toFixed(1)}`;
    if (rectKey !== lastBookRect) {
      lastBookRect = rectKey;
      placeElement(element, { x: book.x, y: book.y, width: book.width, height: book.height });
    }
  }
  if (page.width > 0) {
    setCssVars(document.documentElement.style, {
      '--book-cx': `${page.x.toFixed(1)}px`,
      '--book-cy': `${page.y.toFixed(1)}px`,
      '--book-page-w': `${page.width.toFixed(1)}px`,
      '--book-page-h': `${page.height.toFixed(1)}px`,
    });
  }
}

const SUBTRACT = 1;
/** Groups of more than five stand in two rows, so that the dinos stay big enough to count. */
const columnsFor = (count: number): number => (count > 5 ? Math.ceil(count / 2) : count);

export class Dinos {
  private row: HTMLElement;
  private drawn = '';

  constructor(row: HTMLElement, onTap: (group: number) => void = () => {}) {
    this.row = row;
    const fire = (button: HTMLElement, fromPointer: boolean): void => {
      if (fromPointer) button.dataset.tappedAt = String(performance.now());
      button.classList.remove('hop');
      void button.offsetWidth;
      button.classList.add('hop');
      setTimeout(() => button.classList.remove('hop'), 450);
      onTap(Number(button.dataset.group || 0));
      button.blur();
    };
    row.addEventListener('pointerdown', (event) => {
      if (event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
      const button = (event.target as Element | null)?.closest<HTMLElement>('.s25-dino-tap');
      if (!button) return;
      event.stopPropagation();
      event.preventDefault();
      fire(button, true);
    });
    row.addEventListener('click', (event) => {
      const button = (event.target as Element | null)?.closest<HTMLElement>('.s25-dino-tap');
      if (!button) return;
      const last = Number(button.dataset.tappedAt || 0);
      if (event.detail > 0 && last && performance.now() - last < 500) return;
      fire(button, false);
    });
  }

  update({ mode, dinoSubmode, numA, numB }: Pick<CoveState, 'mode' | 'dinoSubmode' | 'numA' | 'numB'>, layout?: StageLayout): void {
    // Compare and balance rounds show their dinos in the board's trays.
    const isSum = mode === MODE.dino && dinoSubmode <= SUBTRACT;
    const isStory = mode === MODE.storyCove;
    this.row.hidden = !isSum && !isStory;
    if (layout && layout.dino.width > 0) {
      setCssVars(this.row.style, {
        '--dino-x': `${layout.dino.x.toFixed(1)}px`,
        '--dino-y': `${layout.dino.y.toFixed(1)}px`,
      });
    }
    const looks = isSum ? `${dinoSubmode} ${numA} ${numB}` : isStory ? 'story' : '';
    if (looks === this.drawn) return;
    this.drawn = looks;
    this.row.className = `s25-dinos-row ${isSum ? 'is-count' : 'is-sidekick'}`;
    this.row.style.setProperty('--columns', String(columnsFor(numA) + columnsFor(numB)));
    this.row.innerHTML = isSum ? drawSum(numA, numB, dinoSubmode === SUBTRACT) : isStory ? drawSidekick() : '';
  }
}

const drawSidekick = (): string => `
  <button type="button" class="s25-dino-tap s25-dino-buddy" data-group="0" data-testid="help-dino" aria-label="Tap baby dino to hear the question">
    ${drawDino('', 0)}
  </button>`;

function drawSum(first: number, second: number, isLeaving: boolean): string {
  if (second === 0) return drawGroup(first, '', 0, 0);
  return `${drawGroup(first, '', 0, 0)}<span class="s25-dino-op">${isLeaving ? '&minus;' : '+'}</span>${drawGroup(second, isLeaving ? 'leaving' : 'joining', first, 1)}`;
}

const drawGroup = (count: number, className: string, before: number, group: number): string => `
  <button type="button" class="s25-dino-group s25-dino-tap" data-group="${group}" data-testid="help-dino-${group}"
    aria-label="Tap to count baby dinos" style="grid-template-columns: repeat(${columnsFor(count)}, auto)">
    ${Array.from({ length: count }, (_, i) => drawDino(className, before + i)).join('')}
  </button>`;

/** Dinos hop in one after the other. */
const drawDino = (className: string, turn: number): string => `
  <img class="s25-baby-dino ${className}" style="--d:${(turn * 0.14).toFixed(2)}s" src="${DINO_IMAGE}" alt="" draggable="false">`;
