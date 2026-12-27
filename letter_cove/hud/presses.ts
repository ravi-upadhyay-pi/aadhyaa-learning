/**
 * Connects buttons to actions. A button says what it does with `data-action`, and with what in
 * `data-value`: `<button data-action="pickCard" data-value="2">` calls `actions.pickCard(2)`.
 */

const SELECTOR = '[data-action]';
const SCROLL_DRIFT_PX = 24;
const POINTER_DEDUP_MS = 500;

export type ActionValue = string | number | undefined;
export type ActionMap = Record<string, (value?: never) => void>;

function valueOf({ value }: DOMStringMap): ActionValue {
  if (value === undefined) return undefined;
  return value.trim() === '' || Number.isNaN(Number(value)) ? value : Number(value);
}

function isDisabled(element: HTMLElement): boolean {
  return 'disabled' in element && Boolean((element as HTMLButtonElement).disabled);
}

export function listenForPresses(actions: Record<string, (arg: never) => void>, onHover: (place: number, target: string) => void): void {
  const handledAt = new WeakMap<HTMLElement, number>();
  let scrollTap: { element: HTMLElement; pointerId: number; x: number; y: number } | null = null;

  const press = (element: HTMLElement, fromPointer = false): void => {
    if (fromPointer) handledAt.set(element, performance.now());
    const action = element.dataset.action;
    if (action && action in actions) actions[action](valueOf(element.dataset) as never);
    element.blur();
  };

  // Gameplay buttons fire immediately on pointerdown so toddler finger wiggle never cancels a tap.
  // Buttons inside scrollable drawers fire on pointerup with generous 24px drift tolerance.
  document.addEventListener('pointerdown', (event) => {
    if (event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const element = (event.target as Element | null)?.closest<HTMLElement>(SELECTOR);
    if (!element || isDisabled(element)) return;
    if (element.closest('.drawer-body, .menu-panel')) {
      scrollTap = { element, pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      return;
    }
    event.preventDefault();
    press(element, true);
  });

  document.addEventListener('pointerup', (event) => {
    if (!scrollTap || event.pointerId !== scrollTap.pointerId) return;
    const { element, x, y } = scrollTap;
    scrollTap = null;
    if (!element.isConnected || isDisabled(element)) return;
    if (Math.hypot(event.clientX - x, event.clientY - y) <= SCROLL_DRIFT_PX) {
      press(element, true);
    }
  });

  document.addEventListener('pointercancel', (event) => {
    if (scrollTap && event.pointerId === scrollTap.pointerId) scrollTap = null;
  });

  document.addEventListener('click', (event) => {
    const element = (event.target as Element | null)?.closest<HTMLElement>(SELECTOR);
    if (!element || isDisabled(element)) return;
    const last = handledAt.get(element);
    if (event.detail > 0 && last && performance.now() - last < POINTER_DEDUP_MS) return;
    press(element);
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement | null;
    if (!['Enter', ' '].includes(event.key) || !target?.matches(`[role="button"]${SELECTOR}`)) return;
    event.preventDefault();
    press(target);
  });
  listenForHovers(onHover);
}

function listenForHovers(onHover: (place: number, target: string) => void): void {
  let hovered: HTMLElement | null = null;
  document.querySelector('.hud')?.addEventListener('pointerover', (event) => {
    if ((event as PointerEvent).pointerType !== 'mouse') return;
    const element = (event.target as Element | null)?.closest<HTMLElement>(SELECTOR) ?? null;
    if (element && element !== hovered) {
      onHover(Number(element.dataset.value) || 0, element.dataset.testid ?? '');
    }
    hovered = element;
  });
}
