/** Small helpers for changing the page. */
export const byId = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

const shown = new WeakMap<Element, string>();

/** Replaces an element's content only when it is different, so that animations are not restarted. */
export function setContent(element: Element, html: string): void {
  if (shown.get(element) === html) return;
  shown.set(element, html);
  element.innerHTML = html;
}

/** Shows or hides an element that fades. A hidden one cannot be tapped or reached by keyboard. */
export function setShown(element: HTMLElement, isShown: boolean): void {
  element.classList.toggle('show', isShown);
  element.inert = !isShown;
}

/** Plays the CSS animation of a class from its start. */
export function animate(element: Element | null, className: string, ms: number): void {
  if (!element) return;
  element.classList.remove(className);
  void (element as HTMLElement).offsetWidth;
  element.classList.add(className);
  setTimeout(() => element.classList.remove(className), ms);
}

export const hasBit = (mask: number, place: number): boolean => ((mask >> place) & 1) === 1;

export function countBits(mask: number): number {
  let count = 0;
  for (let rest = mask >>> 0; rest > 0; rest &= rest - 1) count++;
  return count;
}
