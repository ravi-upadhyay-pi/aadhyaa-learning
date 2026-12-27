/** Keeps children out of the settings: hold the button for two seconds, then answer a times table. */
import { byId } from './page.ts';

const HOLD_MS = 2000;
const RING_LENGTH = 125.66;
const QUESTIONS = [
  { a: 4, b: 6, choices: [18, 24, 28, 32] },
  { a: 7, b: 8, choices: [48, 54, 56, 64] },
  { a: 6, b: 9, choices: [45, 54, 56, 63] },
  { a: 8, b: 4, choices: [24, 28, 32, 36] },
  { a: 7, b: 6, choices: [36, 42, 48, 49] },
  { a: 9, b: 4, choices: [27, 32, 36, 45] },
] as const;

export class ParentCheck {
  private answer = 0;

  constructor() {
    const button = byId<HTMLButtonElement>('parent-gate-btn');
    const ring = byId('gate-ring-fg').style;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const letGo = (): void => {
      clearTimeout(timer);
      button.classList.remove('holding');
      ring.transition = '';
      ring.strokeDashoffset = String(RING_LENGTH);
    };
    button.addEventListener('pointerdown', (event) => {
      if (event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
      button.setPointerCapture?.(event.pointerId);
      button.classList.add('holding');
      ring.transition = `stroke-dashoffset ${HOLD_MS}ms linear`;
      ring.strokeDashoffset = '0';
      timer = setTimeout(() => {
        letGo();
        this.ask();
      }, HOLD_MS);
    });
    for (const event of ['pointerup', 'pointercancel']) button.addEventListener(event, letGo);
    button.addEventListener('pointerleave', (event) => {
      if (!button.hasPointerCapture?.(event.pointerId)) letGo();
    });
  }

  private ask(): void {
    const { a, b, choices } = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
    this.answer = a * b;
    byId('gate-msg').textContent = '';
    byId('gate-q').textContent = `${a} \u00D7 ${b} = ?`;
    const list = byId('gate-choices');
    list.innerHTML = choices.map((choice) => `
      <button type="button" class="gate-choice" data-action="answerParentCheck" data-value="${choice}" data-testid="gate-opt-${choice}">${choice}</button>`).join('');
    byId('parent-gate-overlay').hidden = false;
    (list.firstElementChild as HTMLElement | null)?.focus();
  }

  /** Returns whether a grown-up answered. */
  check(answer: number): boolean {
    const isRight = answer === this.answer;
    if (!isRight) byId('gate-msg').textContent = 'Not quite \u2014 try again!';
    return isRight;
  }
}
