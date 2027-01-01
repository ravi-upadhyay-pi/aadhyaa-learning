/**
 * Draws letters and numbers the way children learn to write them: balls and sticks, with a
 * one-story `a` and `g`. A shape is a list of strokes, and a stroke is a list of `[x, y]` points.
 * `y` is 0 on the writing line and 1 at the top of a small letter.
 */
import { TILE_INK } from './tiles.ts';

type Point = [number, number];
type Stroke = Point[];

const arc = (cx: number, cy: number, rx: number, from: number, to: number, ry = rx): Stroke =>
  Array.from({ length: 25 }, (_, i): Point => {
    const angle = ((from + ((to - from) * i) / 24) * Math.PI) / 180;
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)];
  });
const bowl: Stroke = arc(0.5, 0.5, 0.5, 0, 360);
const hump = (x: number, r: number): Stroke => [
  [x, 0], [x, 1 - r], ...arc(x + r, 1 - r, r, 180, 0), [x + 2 * r, 0],
];

const LETTER_STROKES: Record<string, Stroke[]> = {
  a: [bowl, [[1, 1], [1, 0]]],
  b: [[[0, 1.82], [0, 0]], bowl],
  c: [arc(0.5, 0.5, 0.5, 48, 312)],
  d: [bowl, [[1, 1.82], [1, 0]]],
  e: [[[0.02, 0.52], ...arc(0.5, 0.5, 0.5, 2, 312)]],
  f: [[...arc(0.6, 1.48, 0.34, 35, 180), [0.26, 0]], [[-0.08, 1], [0.66, 1]]],
  g: [bowl, [[1, 1], [1, -0.32], ...arc(0.5, -0.32, 0.5, 0, -145)]],
  h: [[[0, 1.82], [0, 0]], hump(0, 0.44)],
  i: [[[0, 1], [0, 0]], [[0, 1.48], [0, 1.48]]],
  j: [[[0.4, 1], [0.4, -0.38], ...arc(0.02, -0.38, 0.38, 0, -130)], [[0.4, 1.48], [0.4, 1.48]]],
  k: [[[0, 1.82], [0, 0]], [[0.74, 1], [0, 0.36]], [[0.27, 0.6], [0.8, 0]]],
  l: [[[0, 1.82], [0, 0]]],
  m: [[[0, 1], [0, 0]], hump(0, 0.36), hump(0.72, 0.36)],
  n: [[[0, 1], [0, 0]], hump(0, 0.44)],
  o: [bowl],
  p: [[[0, 1], [0, -0.78]], bowl],
  q: [bowl, [[1, 1], [1, -0.78], [1.24, -0.56]]],
  r: [[[0, 1], [0, 0]], [[0, 0.56], ...arc(0.44, 0.56, 0.44, 180, 48)]],
  s: [[...arc(0.42, 0.76, 0.33, 36, 270, 0.25), ...arc(0.42, 0.25, 0.36, 90, -144, 0.26)]],
  t: [[[0.34, 1.56], [0.34, 0.2], ...arc(0.56, 0.2, 0.22, 180, 290)], [[-0.04, 1.04], [0.72, 1.04]]],
  u: [[[0, 1], [0, 0.44], ...arc(0.44, 0.44, 0.44, 180, 360), [0.88, 1]], [[0.88, 1], [0.88, 0]]],
  v: [[[0, 1], [0.44, 0], [0.88, 1]]],
  w: [[[0, 1], [0.34, 0], [0.68, 0.94], [1.02, 0], [1.36, 1]]],
  x: [[[0, 1], [0.84, 0]], [[0.84, 1], [0, 0]]],
  y: [[[0, 1], [0.45, 0.04]], [[0.9, 1], [0.12, -0.78]]],
  z: [[[0.02, 1], [0.8, 1], [0, 0], [0.84, 0]]],
};

const UPPERCASE_STROKES: Record<string, Stroke[]> = {
  A: [[[0, 0], [0.46, 1.6], [0.92, 0]], [[0.18, 0.56], [0.74, 0.56]]],
  B: [
    [[0, 1.6], [0, 0]],
    [[0, 1.6], [0.46, 1.6], ...arc(0.46, 1.2, 0.4, 90, -90, 0.4), [0, 0.8]],
    [[0, 0.8], [0.5, 0.8], ...arc(0.5, 0.4, 0.44, 90, -90, 0.4), [0, 0]],
  ],
  C: [arc(0.58, 0.8, 0.58, 48, 312, 0.8)],
  D: [[[0, 1.6], [0, 0]], [[0, 1.6], [0.3, 1.6], ...arc(0.3, 0.8, 0.68, 90, -90, 0.8), [0, 0]]],
  E: [[[0.82, 1.6], [0, 1.6], [0, 0], [0.84, 0]], [[0, 0.82], [0.68, 0.82]]],
  F: [[[0.8, 1.6], [0, 1.6], [0, 0]], [[0, 0.84], [0.64, 0.84]]],
  G: [[...arc(0.6, 0.8, 0.6, 48, 360, 0.8), [1.2, 0.8], [0.66, 0.8]]],
  H: [[[0, 1.6], [0, 0]], [[0.92, 1.6], [0.92, 0]], [[0, 0.82], [0.92, 0.82]]],
  I: [[[0.4, 1.6], [0.4, 0]], [[0.12, 1.6], [0.68, 1.6]], [[0.12, 0], [0.68, 0]]],
  J: [[[0.78, 1.6], [0.78, 0.44], ...arc(0.4, 0.44, 0.38, 0, -165, 0.44)], [[0.48, 1.6], [1.0, 1.6]]],
  K: [[[0, 1.6], [0, 0]], [[0.88, 1.6], [0, 0.72]], [[0.26, 0.96], [0.92, 0]]],
  L: [[[0, 1.6], [0, 0], [0.84, 0]]],
  M: [[[0, 0], [0, 1.6], [0.58, 0.54], [1.16, 1.6], [1.16, 0]]],
  N: [[[0, 0], [0, 1.6], [0.92, 0], [0.92, 1.6]]],
  O: [arc(0.56, 0.8, 0.56, 0, 360, 0.8)],
  P: [[[0, 1.6], [0, 0]], [[0, 1.6], [0.46, 1.6], ...arc(0.46, 1.18, 0.42, 90, -90, 0.42), [0, 0.76]]],
  Q: [arc(0.56, 0.8, 0.56, 0, 360, 0.8), [[0.68, 0.36], [1.12, -0.06]]],
  R: [
    [[0, 1.6], [0, 0]],
    [[0, 1.6], [0.46, 1.6], ...arc(0.46, 1.18, 0.42, 90, -90, 0.42), [0, 0.76]],
    [[0.38, 0.76], [0.94, 0]],
  ],
  S: [[...arc(0.46, 1.2, 0.4, 32, 270, 0.4), ...arc(0.46, 0.4, 0.44, 90, -148, 0.4)]],
  T: [[[0, 1.6], [0.96, 1.6]], [[0.48, 1.6], [0.48, 0]]],
  U: [[[0, 1.6], [0, 0.46], ...arc(0.46, 0.46, 0.46, 180, 360, 0.46), [0.92, 1.6]]],
  V: [[[0, 1.6], [0.48, 0], [0.96, 1.6]]],
  W: [[[0, 1.6], [0.28, 0], [0.64, 1.2], [1.0, 0], [1.28, 1.6]]],
  X: [[[0, 1.6], [0.92, 0]], [[0.92, 1.6], [0, 0]]],
  Y: [[[0, 1.6], [0.48, 0.78], [0.96, 1.6]], [[0.48, 0.78], [0.48, 0]]],
  Z: [[[0, 1.6], [0.92, 1.6], [0, 0], [0.94, 0]]],
};

const DIGIT_STROKES: Record<string, Stroke[]> = {
  0: [arc(0.42, 0.7, 0.4, 0, 360, 0.68)],
  1: [[[0.18, 1.1], [0.44, 1.38], [0.44, 0]], [[0.18, 0], [0.7, 0]]],
  2: [[[0.08, 1.05], ...arc(0.42, 1.04, 0.34, 165, -20, 0.34), [0.06, 0], [0.78, 0]]],
  3: [arc(0.40, 1.04, 0.33, 150, -90, 0.33), arc(0.40, 0.36, 0.36, 90, -155, 0.36)],
  4: [[[0.62, 0], [0.62, 1.38], [0.06, 0.44], [0.80, 0.44]]],
  5: [[[0.72, 1.36], [0.16, 1.36], [0.12, 0.82], ...arc(0.42, 0.44, 0.38, 125, -145, 0.44)]],
  6: [[...arc(0.46, 0.96, 0.38, 55, 195, 0.42), [0.08, 0.42], ...arc(0.44, 0.42, 0.36, 180, 540, 0.42)]],
  7: [[[0.08, 1.36], [0.76, 1.36], [0.28, 0]]],
  8: [arc(0.42, 1.04, 0.30, 0, 360, 0.32), arc(0.42, 0.38, 0.36, 0, 360, 0.38)],
  9: [arc(0.42, 0.94, 0.35, 0, 360, 0.38), [[0.77, 0.94], [0.77, 0.42], ...arc(0.42, 0.38, 0.35, 0, -145, 0.38)]],
};

const svg = (width: number, content: string): string => `<svg viewBox="0 0 ${width} 100" aria-hidden="true">${content}</svg>`;

interface DrawOptions {
  left: number;
  bottom: number;
  scale: number;
  thickness: number;
  ink: string;
}

/** Draws strokes with their origin at `left`, `bottom`, enlarged by `scale`. */
function drawStrokes(strokes: Stroke[], { left, bottom, scale, thickness, ink }: DrawOptions): string {
  const at = ([x, y]: Point): string => `${(left + x * scale).toFixed(1)} ${(bottom - y * scale).toFixed(1)}`;
  return strokes.map((points) => {
    const path = points.map((point, i) => `${i ? 'L' : 'M'}${at(point)}`).join('');
    return `<path d="${path}" fill="none" stroke="${ink}" stroke-width="${thickness}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join('');
}

function drawLetter(letter: string, center: number, ink: string): string {
  const strokes = UPPERCASE_STROKES[letter] ?? LETTER_STROKES[letter.toLowerCase()];
  const points = strokes.flat();
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [bottom, top] = [Math.min(...ys), Math.max(...ys)];
  // `l` has no width, so the largest scale is limited.
  const scale = Math.min(50, 62 / (top - bottom), 60 / Math.max(right - left, 0.01));
  return drawStrokes(strokes, {
    left: center - ((left + right) / 2) * scale,
    bottom: 50 + ((bottom + top) / 2) * scale,
    scale,
    thickness: right - left > 1.1 ? 13.8 : 15.6,
    ink,
  });
}

/** Draws a sound of one or two letters. */
export function soundSvg(sound: string, ink = TILE_INK): string {
  if (sound.length === 1) return svg(100, drawLetter(sound, 50, ink));
  return svg(164, drawLetter(sound[0], 42, ink) + drawLetter(sound[1], 122, ink));
}

/** Draws a number of one or two digits. */
export function numberSvg(number: number, ink = TILE_INK): string {
  const digits = [...String(number)];
  const isSingle = digits.length === 1;
  const scale = isSingle ? 44 : 33.5;
  const width = isSingle ? 0.85 : 1.94;
  return svg(100, digits.map((digit, i) => drawStrokes(DIGIT_STROKES[digit], {
    left: 50 + (i * 1.09 - width / 2) * scale,
    bottom: 48 + 0.68 * scale,
    scale,
    thickness: isSingle ? 15 : 11.8,
    ink,
  })).join(''));
}

export const HEART_SVG = svg(100, '<path d="M50 82S16 59 16 36a19 19 0 0 1 34-11A19 19 0 0 1 84 36c0 23-34 46-34 46z" fill="#e23c6c" stroke="#8a1a3d" stroke-width="5" stroke-linejoin="round"/>');
