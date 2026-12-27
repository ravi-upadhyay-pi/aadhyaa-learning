/** Small helpers for moving and drawing things. */
export const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
export const mix = (from: number, to: number, t: number): number => from + (to - from) * t;

/** Moves a value toward a goal, by the same amount in a second whatever the frame rate is. */
export const approach = (value: number, goal: number, speed: number, dt: number): number => mix(value, goal, 1 - Math.exp(-dt * speed));

/** Puts an element's center at a point of the stage, in pixels. */
export function placeElement(
  element: HTMLElement,
  { x, y, width, height, turn = '' }: { x: number; y: number; width: number; height: number; turn?: string },
): void {
  element.style.width = `${width.toFixed(1)}px`;
  element.style.height = `${height.toFixed(1)}px`;
  element.style.transform = `translate3d(${(x - width / 2).toFixed(1)}px, ${(y - height / 2).toFixed(1)}px, 0) ${turn}`;
}

const cssVarCache = new WeakMap<CSSStyleDeclaration, Map<string, string>>();

/** Sets CSS custom properties only when their values actually change to prevent 60 Hz style recalc. */
export function setCssVars(style: CSSStyleDeclaration, vars: Record<string, string>): void {
  let cache = cssVarCache.get(style);
  if (!cache) {
    cache = new Map();
    cssVarCache.set(style, cache);
  }
  for (const [name, value] of Object.entries(vars)) {
    if (cache.get(name) === value) continue;
    cache.set(name, value);
    style.setProperty(name, value);
  }
}

export interface GlowSpec {
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
  inner: number;
  stops: readonly [number, string][];
}

/** Draws a soft oval. `stops` holds `[distance from the center, color]`. */
export function drawGlow(context: CanvasRenderingContext2D, { x, y, radiusX, radiusY, inner, stops }: GlowSpec): void {
  const gradient = context.createRadialGradient(0, 0, inner, 0, 0, radiusX);
  for (const [distance, color] of stops) gradient.addColorStop(distance, color);
  context.save();
  context.translate(x, y);
  context.scale(1, radiusY / radiusX);
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(0, 0, radiusX, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

/** Draws a twinkle with four points. */
export function drawTwinkle(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  { radiusX, radiusY, color }: { radiusX: number; radiusY: number; color: string },
): void {
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(x, y - radiusY);
  context.quadraticCurveTo(x, y, x + radiusX, y);
  context.quadraticCurveTo(x, y, x, y + radiusY);
  context.quadraticCurveTo(x, y, x - radiusX, y);
  context.quadraticCurveTo(x, y, x, y - radiusY);
  context.fill();
}
