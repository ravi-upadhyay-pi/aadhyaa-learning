/**
 * 2.5D Layered Style 5 Multi-World Diorama Stage (`stage25d.js`).
 *
 * Renders ALL 6 Letter Cove worlds in crisp 60 FPS 2.5D layered Style 5 art
 * (`2688x1512` q95 WebP backdrops + bespoke sprites), 100% wired to Blood WASM:
 *   - Coral Reef (`stage_reef/`): Menu backdrop, Letter Sounds (`safari`), Starts With (`hunt`)
 *   - Toy City (`stage_city/`): Spell the Word (`words`), Missing Letter (`missing`)
 *   - Storybook Village (`stage_village/`): Read the Word (`decode`), Sight Words (`heart`), Story Spotter (`story`)
 *   - Moonbase (`stage_moon/`): Count & Numbers (`stargrid`/`numbers`), Number Blocks (`rocket`)
 *   - Dino Valley (`stage_dino/`): Patterns (`pattern`), Compare & Story Math (`dino`, `storyCove`)
 *   - Critter Sanctuary (`stage_sanctuary/`): My Critters (`home`)
 */
import { EV, FRAME, MODE, PHASE, WORLD } from './bridge.js';
import { LETTERS } from './blocks.js';

const ASSETS = {
  reefBg: './img/stage_reef/bg_coral_reef.webp',
  reefHero: './img/stage_reef/hero_barnaby_sub.webp',
  reefCarrier: './img/stage_reef/prop_log_raft.webp',
  reefFish: './img/stage_reef/prop_clownfish.webp',
  reefFgLeft: './img/stage_reef/fg_coral_left.webp',
  reefFgRight: './img/stage_reef/fg_coral_right.webp',

  cityBg: './img/stage_city/bg_toy_city.webp',
  cityHero: './img/stage_city/hero_barnaby_train.webp',
  cityCarrier: './img/stage_city/prop_train_flatcar.webp',

  villageBg: './img/stage_village/bg_storybook_village.webp',
  villageHero: './img/stage_village/hero_barnaby_village.webp',
  villageBook: './img/stage_village/prop_open_storybook.webp',

  moonBg: './img/stage_moon/bg_moonbase.webp',
  moonHero: './img/stage_moon/hero_barnaby_rover.webp',
  moonCarrier: './img/stage_moon/prop_hover_pad.webp',

  dinoBg: './img/stage_dino/bg_dino_valley.webp',
  dinoHero: './img/stage_dino/hero_barnaby_jeep.webp',
  dinoCarrier: './img/stage_dino/prop_dino_wagon.webp',
  dinoBaby: './img/stage_dino/prop_baby_dino.webp',

  sanctuaryBg: './img/stage_sanctuary/bg_sanctuary.webp',
};

const WORLD_BG = {
  reef: ASSETS.reefBg,
  city: ASSETS.cityBg,
  village: ASSETS.villageBg,
  moon: ASSETS.moonBg,
  dino: ASSETS.dinoBg,
  sanctuary: ASSETS.sanctuaryBg,
};

const WORLD_HERO = {
  reef: { src: ASSETS.reefHero, aspect: 720 / 515 },
  city: { src: ASSETS.cityHero, aspect: 881 / 662 },
  village: { src: ASSETS.villageHero, aspect: 599 / 842 },
  moon: { src: ASSETS.moonHero, aspect: 872 / 860 },
  dino: { src: ASSETS.dinoHero, aspect: 806 / 772 },
  sanctuary: null,
};

const WORLD_CARRIER = {
  reef: { src: ASSETS.reefCarrier, aspect: 420 / 256 },
  city: { src: ASSETS.cityCarrier, aspect: 1016 / 421 },
  village: { src: ASSETS.reefCarrier, aspect: 420 / 256 },
  moon: { src: ASSETS.moonCarrier, aspect: 775 / 481 },
  dino: { src: ASSETS.dinoCarrier, aspect: 814 / 503 },
  sanctuary: null,
};

const CRITTER_WORDS = [
  'cat', 'hat', 'bat', 'van', 'dog', 'fox',
  'pot', 'sun', 'bug', 'bus', 'cup', 'pig',
  'wig', 'bin', 'hen', 'bed', 'jet', 'net',
];

const DIGRAPH_LABELS = { 200: 'sh', 201: 'ch', 202: 'th', 203: 'ck', 204: 'ng', 210: 'ai' };
const NAVY_INK = '#1F3654';
const ROD_HEX = [
  '#E84A38', '#F48C25', '#FFC636', '#3CB049', '#20A8A0',
  '#8B5CF6', '#EC4899', '#3B66D4', '#64748B', '#FFF6E3',
];
const VALLEY_ICON_NAMES = ['Fern', 'Egg', 'Amber', 'Shell', 'Berry'];
const VALLEY_SVGS = [
  `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M18 32V6" stroke="#1d6f33" stroke-width="2.4" stroke-linecap="round"/><path d="M18 7c-5 1-8 5-9 9 4-1 7-3 9-6 2 3 5 5 9 6-1-4-4-8-9-9z" fill="#2EA44F" stroke="#1d6f33" stroke-width="1.3" stroke-linejoin="round"/><path d="M18 14c-6 1-10 5-11 9 4-1 8-3 11-6 3 3 7 5 11 6-1-4-5-8-11-9z" fill="#3fc463" stroke="#1d6f33" stroke-width="1.3" stroke-linejoin="round"/><path d="M18 21c-5 1-9 4-10 8 4-1 7-2 10-5 3 3 6 4 10 5-1-4-5-7-10-8z" fill="#2EA44F" stroke="#1d6f33" stroke-width="1.3" stroke-linejoin="round"/></svg>`,
  `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M18 4c-6.5 0-11 8.5-11 16.5C7 27.8 11.8 32 18 32s11-4.2 11-11.5C29 12.5 24.5 4 18 4z" fill="#52C4B8" stroke="#1e756c" stroke-width="1.8"/><circle cx="14" cy="14" r="2.1" fill="#fffdf5" opacity=".9"/><circle cx="21.5" cy="17" r="2.6" fill="#1e756c" opacity=".55"/><circle cx="15" cy="24" r="2.3" fill="#fffdf5" opacity=".85"/><circle cx="22" cy="25" r="1.6" fill="#1e756c" opacity=".5"/></svg>`,
  `<svg viewBox="0 0 36 36" aria-hidden="true"><polygon points="18,4 30,13 25,31 11,31 6,13" fill="#F59E0B" stroke="#9e5a04" stroke-width="1.8" stroke-linejoin="round"/><polygon points="18,4 24,14 18,31 12,14" fill="#ffd257" opacity=".72"/><polyline points="6,13 12,14 24,14 30,13" fill="none" stroke="#fff6d6" stroke-width="1.3"/></svg>`,
  `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M18 6c7.5 0 13 5.4 13 12.2C31 25.4 25.2 31 17.8 31 10.6 31 5 25.6 5 19c0-5.4 4.2-9.6 9.5-9.6 4.4 0 7.7 3.2 7.7 7.4 0 3.4-2.5 6-5.8 6-2.8 0-4.8-2-4.8-4.5" fill="#F06578" stroke="#9e2a3c" stroke-width="1.8" stroke-linecap="round"/><path d="M18 11c4.5 0 8 3.2 8 7.2 0 4.2-3.4 7.5-7.8 7.5" fill="none" stroke="#ffe1e6" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  `<svg viewBox="0 0 36 36" aria-hidden="true"><path d="M18 5c1 2.2 3.2 3.8 5.6 4-1.5 2-2.2 3.2-5.6 3.2S13.9 11 12.4 9c2.4-.2 4.6-1.8 5.6-4z" fill="#2EA44F" stroke="#1d6f33" stroke-width="1.3" stroke-linejoin="round"/><circle cx="18" cy="21" r="10.5" fill="#8B5CF6" stroke="#4f29a8" stroke-width="1.8"/><path d="M18 14.5l1.6 3.4 3.7.5-2.7 2.6.7 3.7-3.3-1.8-3.3 1.8.7-3.7-2.7-2.6 3.7-.5z" fill="#ffe680" stroke="#a6680a" stroke-width="1" stroke-linejoin="round"/></svg>`,
];

// Montessori ball-and-stick letterforms & numerals (single-storey a and g).
const arc = (cx, cy, rx, a, b, ry = rx) => Array.from({ length: 25 }, (_, i) => {
  const rad = ((a + ((b - a) * i) / 24) * Math.PI) / 180;
  return [cx + rx * Math.cos(rad), cy + ry * Math.sin(rad)];
});
const bowl = arc(0.5, 0.5, 0.5, 0, 360);
const hump = (x, r) => [[x, 0], [x, 1 - r], ...arc(x + r, 1 - r, r, 180, 0), [x + 2 * r, 0]];

const STROKES = {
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

const DIGITS = {
  0: [arc(0.42, 0.7, 0.4, 0, 360, 0.68)],
  1: [[[0.18, 1.1], [0.44, 1.38], [0.44, 0]], [[0.18, 0], [0.7, 0]]],
  2: [[[0.08, 1.05], ...arc(0.42, 1.04, 0.34, 165, -20, 0.34), [0.06, 0], [0.78, 0]]],
  3: [[...arc(0.40, 1.04, 0.33, 150, -90, 0.33)], [...arc(0.40, 0.36, 0.36, 90, -155, 0.36)]],
  4: [[[0.62, 0], [0.62, 1.38], [0.06, 0.44], [0.80, 0.44]]],
  5: [[[0.72, 1.36], [0.16, 1.36], [0.12, 0.82], ...arc(0.42, 0.44, 0.38, 125, -145, 0.44)]],
  6: [[...arc(0.46, 0.96, 0.38, 55, 195, 0.42), [0.08, 0.42], ...arc(0.44, 0.42, 0.36, 180, 540, 0.42)]],
  7: [[[0.08, 1.36], [0.76, 1.36], [0.28, 0]]],
  8: [[arc(0.42, 1.04, 0.30, 0, 360, 0.32)], [arc(0.42, 0.38, 0.36, 0, 360, 0.38)]].flat(),
  9: [[arc(0.42, 0.94, 0.35, 0, 360, 0.38)], [[[0.77, 0.94], [0.77, 0.42], ...arc(0.42, 0.38, 0.35, 0, -145, 0.38)]]].flat(),
};

const glyphSvgCache = new Map();

function renderLetterPaths(ch, cx, color = NAVY_INK) {
  const strokes = STROKES[ch];
  if (!strokes) return '';
  const xs = strokes.flat().map((p) => p[0]);
  const ys = strokes.flat().map((p) => p[1]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const k = Math.min(50, 62 / Math.max(y1 - y0, 0.01), 60 / Math.max(x1 - x0, 0.01));
  const ox = cx - ((x0 + x1) / 2) * k;
  const oy = 50 + ((y0 + y1) / 2) * k;
  const lw = x1 - x0 > 1.1 ? 13.8 : 15.6;
  const out = [];
  for (const s of strokes) {
    if (s.length === 2 && s[0][0] === s[1][0] && s[0][1] === s[1][1]) {
      const x = (ox + s[0][0] * k).toFixed(1);
      const y = (oy - s[0][1] * k).toFixed(1);
      out.push(`<circle cx="${x}" cy="${y}" r="${(lw * 0.56).toFixed(1)}" fill="${color}"/>`);
    } else {
      const d = s
        .map(([x, y], idx) => `${idx ? 'L' : 'M'}${(ox + x * k).toFixed(1)} ${(oy - y * k).toFixed(1)}`)
        .join('');
      out.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${lw}" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
  }
  return out.join('');
}

function getLetterSvg(label, color = NAVY_INK) {
  const key = `L:${String(label || '').toLowerCase()}:${color}`;
  if (glyphSvgCache.has(key)) return glyphSvgCache.get(key);
  const raw = String(label || '').toLowerCase();
  let svg = '';
  if (raw.length === 2 && STROKES[raw[0]] && STROKES[raw[1]]) {
    svg = `<svg viewBox="0 0 164 100" aria-hidden="true">${renderLetterPaths(raw[0], 42, '#5A2B92')}${renderLetterPaths(raw[1], 122, '#5A2B92')}</svg>`;
  } else if (STROKES[raw]) {
    svg = `<svg viewBox="0 0 100 100" aria-hidden="true">${renderLetterPaths(raw, 50, color)}</svg>`;
  } else {
    svg = `<svg viewBox="0 0 100 100" aria-hidden="true"><text x="50" y="68" text-anchor="middle" font-size="60" font-weight="900" fill="${color}">${raw}</text></svg>`;
  }
  glyphSvgCache.set(key, svg);
  return svg;
}

function getNumberSvg(num) {
  const key = `N:${num}`;
  if (glyphSvgCache.has(key)) return glyphSvgCache.get(key);
  const str = String(num);
  const glyphs = [...str].map((d) => DIGITS[d]).filter(Boolean);
  const gap = 0.24;
  const totalW = glyphs.length === 1 ? 0.85 : 1.94;
  const k = glyphs.length === 1 ? 44 : 33.5;
  const lw = glyphs.length === 1 ? 15.0 : 11.8;
  const ox = 50 - (totalW / 2) * k;
  const oy = 50 + 0.68 * k - 2;
  const paths = [];
  glyphs.forEach((strokes, gi) => {
    const dx = gi * (0.85 + gap);
    for (const s of strokes) {
      const d = s.map(([x, y], i) => `${i ? 'L' : 'M'}${(ox + (x + dx) * k).toFixed(1)} ${(oy - y * k).toFixed(1)}`).join('');
      paths.push(`<path d="${d}" fill="none" stroke="${NAVY_INK}" stroke-width="${lw}" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
  });
  const svg = `<svg viewBox="0 0 100 100" aria-hidden="true">${paths.join('')}</svg>`;
  glyphSvgCache.set(key, svg);
  return svg;
}

function getHeartSvg() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 82S16 59 16 36a19 19 0 0 1 34-11A19 19 0 0 1 84 36c0 23-34 46-34 46z" fill="#e23c6c" stroke="#8a1a3d" stroke-width="5" stroke-linejoin="round"/></svg>`;
}

function renderRodHtml(rodLen, showPips) {
  const n = clamp(rodLen | 0, 1, 10);
  const bg = ROD_HEX[n - 1] ?? '#20A8A0';
  const pipStyle = n === 10 ? ' style="background:#E84A38"' : '';
  const cubes = Array.from({ length: n }, (_, u) => {
    const split5 = u === 4 && n > 5 ? ' rod-five' : '';
    const pip = showPips ? `<span class="s25-rod-pip"${pipStyle}></span>` : '';
    return `<span class="s25-rod-cube${split5}" style="background:${bg}">${pip}</span>`;
  }).join('');
  return `<span class="s25-rod-badge">${n}</span><span class="s25-rod-bar">${cubes}</span>`;
}

function worldForMode(mode) {
  switch (mode) {
    case MODE.title:
    case MODE.safari:
    case MODE.hunt:
    case MODE.worlds:
      return 'reef';
    case MODE.words:
    case MODE.missing:
      return 'city';
    case MODE.decode:
    case MODE.heart:
    case MODE.story:
      return 'village';
    case MODE.numbers:
    case MODE.stargrid:
    case MODE.rocket:
      return 'moon';
    case MODE.dino:
    case MODE.pattern:
    case MODE.storyCove:
      return 'dino';
    case MODE.home:
    default:
      return 'sanctuary';
  }
}

function labelFromId(id) {
  if (id === 220) return 'heart';
  if (DIGRAPH_LABELS[id]) return DIGRAPH_LABELS[id];
  if (id >= 0 && id < LETTERS.length) return LETTERS[id];
  if (id >= 301 && id <= 310) return String(id - 300);
  if (id >= 100 && id <= 150) return String(id - 100);
  return 's';
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;

function preloadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getChoiceSeats(count, world, isRocketRod = false) {
  const isReef = world === 'reef';
  const yBase = isReef ? 0.768 : (world === 'city' ? 0.752 : (world === 'moon' ? 0.758 : 0.756));
  const tiltMul = isReef ? 1 : 0;
  // Slightly wider horizontal spread for non-reef worlds (no foreground corner corals!)
  if (count <= 1) return [{ nx: 0.50, ny: yBase, tilt: 0, wFrac: isReef ? 0.14 : 0.16 }];
  if (count === 2) {
    return [
      { nx: 0.38, ny: yBase, tilt: -2.0 * tiltMul, wFrac: isReef ? 0.135 : 0.16 },
      { nx: 0.62, ny: yBase, tilt: 2.0 * tiltMul, wFrac: isReef ? 0.135 : 0.16 },
    ];
  }
  if (count === 3) {
    const xs = isReef ? [0.356, 0.500, 0.644] : (isRocketRod ? [0.27, 0.52, 0.77] : [0.32, 0.52, 0.72]);
    const wF = isReef ? 0.134 : (world === 'city' ? 0.165 : (world === 'moon' ? 0.145 : 0.148));
    return [
      { nx: xs[0], ny: yBase - 0.004, tilt: -2.2 * tiltMul, wFrac: wF },
      { nx: xs[1], ny: yBase + 0.004, tilt: 0.0, wFrac: wF },
      { nx: xs[2], ny: yBase - 0.004, tilt: 2.2 * tiltMul, wFrac: wF },
    ];
  }
  if (count === 4) {
    const xs = isReef ? [0.304, 0.435, 0.565, 0.696] : (isRocketRod ? [0.20, 0.41, 0.62, 0.83] : [0.25, 0.43, 0.61, 0.79]);
    const wF = isReef ? 0.118 : (world === 'city' ? 0.148 : 0.132);
    return xs.map((nx, i) => ({
      nx,
      ny: yBase + (i === 1 || i === 2 ? 0.004 : -0.004),
      tilt: (i - 1.5) * 1.6 * tiltMul,
      wFrac: wF,
    }));
  }
  const xs = isReef ? [0.262, 0.381, 0.500, 0.619, 0.738] : [0.19, 0.355, 0.52, 0.685, 0.85];
  const wF = isReef ? 0.106 : (world === 'city' ? 0.132 : 0.118);
  return xs.map((nx, i) => ({
    nx,
    ny: yBase + (i === 2 ? 0.005 : Math.abs(i - 2) === 1 ? 0 : -0.005),
    tilt: (i - 2) * 1.3 * tiltMul,
    wFrac: wF,
  }));
}

const WORLD_ASSETS = {
  reef: [ASSETS.reefBg, ASSETS.reefHero, ASSETS.reefCarrier, ASSETS.reefFish, ASSETS.reefFgLeft, ASSETS.reefFgRight],
  city: [ASSETS.cityBg, ASSETS.cityHero, ASSETS.cityCarrier],
  village: [ASSETS.villageBg, ASSETS.villageHero, ASSETS.villageBook],
  moon: [ASSETS.moonBg, ASSETS.moonHero, ASSETS.moonCarrier],
  dino: [ASSETS.dinoBg, ASSETS.dinoHero, ASSETS.dinoCarrier, ASSETS.dinoBaby],
  sanctuary: [ASSETS.sanctuaryBg],
};

export function createReefStage25D({
  container,
  onPickLetter,
  onHoverLetter,
  onWaterTap,
  onFishTap,
  onSanctuaryCritterTap,
} = {}) {
  // True lazy on-demand asset loading: boot fetches ONLY the Start Menu backdrop!
  const worldLoadCache = new Map();
  function ensureWorldLoaded(world) {
    if (worldLoadCache.has(world)) return worldLoadCache.get(world);
    const urls = WORLD_ASSETS[world] || [ASSETS.reefBg];
    const p = Promise.all(urls.map(preloadImage));
    worldLoadCache.set(world, p);
    return p;
  }
  const ready = preloadImage(ASSETS.reefBg);

  container.innerHTML = `
    <div class="s25-bg-wrap" aria-hidden="true">
      <img class="s25-bg" src="${ASSETS.reefBg}" alt="" draggable="false">
    </div>
    <canvas class="s25-canvas s25-under" aria-hidden="true"></canvas>
    <div class="s25-fish-layer" hidden></div>
    <div class="s25-prop-layer" aria-hidden="true">
      <img class="s25-storybook-prop" alt="" draggable="false" hidden>
      <div class="s25-dinos-row" hidden></div>
    </div>
    <div class="s25-hero-layer" aria-hidden="true">
      <div class="s25-barnaby" hidden>
        <div class="s25-barnaby-flip">
          <img class="s25-barnaby-img" alt="" draggable="false">
        </div>
      </div>
    </div>
    <div class="s25-rafts-layer" role="group" aria-label="Interactive answer choices"></div>
    <div class="s25-sanctuary-layer" role="group" aria-label="My Critters Sanctuary" hidden></div>
    <canvas class="s25-canvas s25-over" aria-hidden="true"></canvas>
    <div class="s25-fg-layer" aria-hidden="true" hidden>
      <img class="s25-fg s25-fg-left" alt="" draggable="false">
      <img class="s25-fg s25-fg-right" alt="" draggable="false">
    </div>
  `;

  const bgImg = container.querySelector('.s25-bg');
  const underCanvas = container.querySelector('.s25-under');
  const overCanvas = container.querySelector('.s25-over');
  const underCtx = underCanvas.getContext('2d');
  const overCtx = overCanvas.getContext('2d');
  const fishLayer = container.querySelector('.s25-fish-layer');
  const storybookProp = container.querySelector('.s25-storybook-prop');
  const dinosRow = container.querySelector('.s25-dinos-row');
  const raftsLayer = container.querySelector('.s25-rafts-layer');
  const sanctuaryLayer = container.querySelector('.s25-sanctuary-layer');
  const barnabyEl = container.querySelector('.s25-barnaby');
  const barnabyFlipEl = container.querySelector('.s25-barnaby-flip');
  const barnabyImg = container.querySelector('.s25-barnaby-img');
  const fgLayer = container.querySelector('.s25-fg-layer');
  const fgLeft = container.querySelector('.s25-fg-left');
  const fgRight = container.querySelector('.s25-fg-right');

  let active = false;
  let vw = window.innerWidth || 1280;
  let vh = window.innerHeight || 720;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let simTime = 0;
  let activeWorld = 'reef';
  let currentMode = MODE.title;
  let lastRound = -1;
  let lastModeSeen = -1;
  let roundSlotCount = 3;
  let lastDinoSig = '';
  let lastSanctuarySig = '';

  const ptr = { tx: 0, ty: 0, sx: 0, sy: 0 };
  window.addEventListener('pointermove', (e) => {
    ptr.tx = clamp((e.clientX / Math.max(1, vw)) * 2 - 1, -1, 1);
    ptr.ty = clamp((e.clientY / Math.max(1, vh)) * 2 - 1, -1, 1);
  }, { passive: true });

  // ---- Particles & Ripples ------------------------------------------------
  const ripples = [];
  const bubbles = [];
  const drops = [];
  const stars = [];
  const wakeTrail = [];
  const puffs = []; // steam puffs (Toy City) & volcano mist (Dino Valley)

  const glints = Array.from({ length: 24 }, (_, i) => ({
    nx: 0.14 + ((i * 0.371) % 0.72),
    ny: 0.39 + ((i * 0.213) % 0.44),
    phase: i * 1.13,
    freq: 1.2 + (i % 5) * 0.35,
    size: 2.2 + (i % 4) * 1.1,
  }));

  const skyStars = Array.from({ length: 32 }, (_, i) => ({
    nx: 0.04 + ((i * 0.293) % 0.92),
    ny: 0.04 + ((i * 0.173) % 0.34),
    phase: i * 0.91,
    freq: 1.4 + (i % 4) * 0.45,
    size: 2.0 + (i % 3) * 1.2,
  }));

  const vpScale = () => clamp(Math.min(vw / 1280, vh / 720), 0.72, 2.4);

  function spawnRipple(x, y, { maxR = 64, rxRatio = 0.34, alpha = 0.56, lineWidth = 2.4, speed = 46 } = {}) {
    const s = vpScale();
    if (ripples.length > 48) ripples.shift();
    ripples.push({ x, y, r: 10 * s, maxR, rxRatio, alpha, lineWidth: lineWidth * s, speed: speed * s });
  }

  function spawnBubbles(x, y, count = 6, spread = 24, upSpeed = 52) {
    const s = vpScale();
    for (let i = 0; i < count; i++) {
      if (bubbles.length > 90) bubbles.shift();
      bubbles.push({
        x: x + (Math.random() - 0.5) * spread * s,
        y: y + (Math.random() - 0.5) * (spread * 0.45 * s),
        vx: (Math.random() - 0.5) * 32 * s,
        vy: -(upSpeed * s * (0.65 + Math.random() * 0.7)),
        r: (3 + Math.random() * 5.2) * s,
        life: 0,
        maxLife: 0.7 + Math.random() * 0.65,
      });
    }
  }

  function spawnPuff(x, y, { r = 14, vx = -14, vy = -38, alpha = 0.62, maxLife = 1.4 } = {}) {
    const s = vpScale();
    if (puffs.length > 44) puffs.shift();
    puffs.push({
      x, y,
      vx: vx * s + (Math.random() - 0.5) * 12 * s,
      vy: vy * s * (0.85 + Math.random() * 0.3),
      r: r * s,
      alpha,
      life: 0,
      maxLife,
    });
  }

  function spawnSplash(x, y, count = 10) {
    const s = vpScale();
    if (activeWorld === 'reef') {
      spawnRipple(x, y, { maxR: 88 * s, rxRatio: 0.34, alpha: 0.72, lineWidth: 2.8, speed: 78 });
      spawnRipple(x, y, { maxR: 56 * s, rxRatio: 0.34, alpha: 0.55, lineWidth: 2.0, speed: 54 });
      for (let i = 0; i < count; i++) {
        if (drops.length > 80) drops.shift();
        const ang = -Math.PI * (0.18 + Math.random() * 0.64);
        const spd = (85 + Math.random() * 125) * s;
        drops.push({
          x: x + (Math.random() - 0.5) * 28 * s,
          y: y - 4 * s,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35 * s,
          r: (2.5 + Math.random() * 3.4) * s,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.32,
        });
      }
      spawnBubbles(x, y - 6 * s, Math.ceil(count * 0.5), 34, 62);
    } else {
      spawnStars(x, y - 16 * s, Math.max(6, Math.round(count * 0.6)));
    }
  }

  function spawnStars(x, y, count = 14) {
    const s = vpScale();
    const palette = ['#FFD84A', '#FFF1A6', '#FFB830', '#FFE678', '#7CEAE2'];
    for (let i = 0; i < count; i++) {
      if (stars.length > 96) stars.shift();
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.45;
      const spd = (75 + Math.random() * 165) * s;
      stars.push({
        x: x + (Math.random() - 0.5) * 32 * s,
        y: y + (Math.random() - 0.5) * 24 * s,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 55 * s,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7,
        size: (7 + Math.random() * 8) * s,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.6,
        color: palette[i % palette.length],
      });
    }
  }

  // ---- Swimming Clownfish (Coral Reef only) -------------------------------
  const fishes = [
    {
      homeNx: 0.172, homeNy: 0.695, ampX: 0.032, ampY: 0.022, speed: 0.48,
      phase: 0.4, wFrac: 0.049, nx: 0.172, ny: 0.695, facing: 1,
      dartT: 0, dartDx: 1, dartDy: -0.3, el: null,
    },
    {
      homeNx: 0.848, homeNy: 0.752, ampX: 0.034, ampY: 0.020, speed: 0.42,
      phase: 2.65, wFrac: 0.052, nx: 0.848, ny: 0.752, facing: -1,
      dartT: 0, dartDx: -1, dartDy: -0.25, el: null,
    },
    {
      homeNx: 0.132, homeNy: 0.562, ampX: 0.024, ampY: 0.015, speed: 0.36,
      phase: 4.5, wFrac: 0.031, nx: 0.132, ny: 0.562, facing: 1,
      dartT: 0, dartDx: 1, dartDy: -0.2, opacity: 0.92, el: null,
    },
  ];

  fishes.forEach((f, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 's25-fish';
    btn.setAttribute('aria-label', 'Playful clownfish');
    btn.dataset.testid = `reef-fish-${idx}`;
    btn.innerHTML = '<img alt="" draggable="false">';
    if (f.opacity) btn.style.opacity = String(f.opacity);
    btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      f.dartT = 0.85;
      f.dartDx = f.facing >= 0 ? 1 : -1;
      f.dartDy = -0.35;
      spawnBubbles(f.nx * vw, f.ny * vh, 7, 18, 56);
      spawnRipple(f.nx * vw, f.ny * vh + 10, { maxR: 42 * vpScale(), alpha: 0.45, speed: 52 });
      onFishTap?.(idx);
    });
    fishLayer.appendChild(btn);
    f.el = btn;
  });

  // ---- Interactive Choice Carrier Pool (All Worlds) -----------------------
  const RAFT_POOL = 6;
  const rafts = [];

  for (let i = 0; i < RAFT_POOL; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 's25-raft';
    btn.dataset.slot = String(i);
    btn.dataset.testid = `raft-${i}`;
    btn.hidden = true;
    btn.innerHTML = `
      <img class="s25-raft-img" alt="" draggable="false">
      <span class="s25-tile-shadow" aria-hidden="true"></span>
      <span class="s25-tile" aria-hidden="true">
        <span class="s25-tile-face">
          <span class="s25-tile-glyph"></span>
        </span>
      </span>
    `;
    const carrierImg = btn.querySelector('.s25-raft-img');
    const glyphEl = btn.querySelector('.s25-tile-glyph');
    const tileEl = btn.querySelector('.s25-tile');

    const raftState = {
      slot: i,
      el: btn,
      carrierImg,
      glyphEl,
      tileEl,
      visible: false,
      label: '',
      renderKey: '',
      carrierSrc: '',
      nx: 0.5,
      ny: 0.75,
      wPx: 170,
      hPx: 104,
      bobOffset: 0,
      tiltDeg: 0,
      tapBounce: 0,
      hover: false,
      phaseSeed: i * 1.85 + 0.4,
      rippleTimer: (i * 0.95) % 2.6,
      roundShown: -1,
    };

    btn.addEventListener('pointerenter', () => {
      raftState.hover = true;
      if (active && raftState.visible && currentMode !== MODE.title) {
        onHoverLetter?.(i);
      }
    });
    btn.addEventListener('pointerleave', () => {
      raftState.hover = false;
    });
    btn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (!active || !raftState.visible) return;
      raftState.tapBounce = 1.0;
      const sx = raftState.nx * vw;
      const sy = raftState.ny * vh + raftState.hPx * 0.22;
      spawnSplash(sx, sy, 9);
      if (activeWorld === 'reef' && currentMode === MODE.safari) {
        steerBarnabyTo(raftState.nx, raftState.ny - 0.165, true);
      } else {
        barnaby.hopT = Math.max(barnaby.hopT, 0.55);
      }
      onPickLetter?.(i);
    });
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: false }));
      }
    });

    raftsLayer.appendChild(btn);
    rafts.push(raftState);
  }

  // ---- Capt. Barnaby Hero Sprite ------------------------------------------
  const barnaby = {
    nx: 0.30,
    ny: 0.438,
    vx: 0,
    vy: 0,
    targetNx: 0.30,
    targetNy: 0.438,
    manualGoalT: 0,
    facing: 1,
    facingScale: 1,
    hopT: 0,
    wiggleT: 0,
    wakeTimer: 0,
    puffTimer: 0,
    wPx: 314,
    hPx: 224,
    bobY: 0,
    tiltDeg: 0,
    screenX: 384,
    screenY: 342,
    heroSrc: '',
  };

  function steerBarnabyTo(nx, ny, urgent = false) {
    if (activeWorld !== 'reef') return;
    const minY = currentMode === MODE.hunt ? 0.33 : 0.37;
    const maxY = currentMode === MODE.hunt ? 0.44 : 0.58;
    barnaby.targetNx = clamp(nx, 0.20, 0.80);
    barnaby.targetNy = clamp(ny, minY, maxY);
    barnaby.manualGoalT = urgent ? 3.2 : 4.2;
    const dx = barnaby.targetNx - barnaby.nx;
    if (Math.abs(dx) > 0.03) barnaby.facing = dx > 0 ? 1 : -1;
    spawnBubbles(
      barnaby.screenX - barnaby.facing * barnaby.wPx * 0.42,
      barnaby.screenY + barnaby.hPx * 0.14,
      5,
      16,
      38,
    );
  }

  container.addEventListener('pointerdown', (e) => {
    if (!active || activeWorld !== 'reef' || currentMode === MODE.title) return;
    const nx = e.clientX / Math.max(1, vw);
    const ny = e.clientY / Math.max(1, vh);
    if (ny < 0.30 || ny > 0.88) return;
    const s = vpScale();
    spawnRipple(e.clientX, e.clientY, { maxR: 72 * s, rxRatio: 0.35, alpha: 0.65, lineWidth: 2.5, speed: 68 });
    spawnRipple(e.clientX, e.clientY, { maxR: 42 * s, rxRatio: 0.35, alpha: 0.48, lineWidth: 1.8, speed: 48 });
    spawnBubbles(e.clientX, e.clientY, 4, 14, 42);
    steerBarnabyTo(nx, ny - 0.05, false);
    onWaterTap?.(nx, ny);
  });

  let reefSpritesBound = false;
  let lastWasCover = true;

  function setWorldVisuals(world, isCover) {
    if (world === activeWorld && isCover === lastWasCover) return;
    const worldChanged = world !== activeWorld;
    activeWorld = world;
    lastWasCover = isCover;
    container.dataset.world = world;
    const bgSrc = WORLD_BG[world] || ASSETS.reefBg;
    if (bgImg.getAttribute('src') !== bgSrc) bgImg.src = bgSrc;

    // On Start Menu cover, show ONLY the sunlit Coral Reef backdrop (zero extra sprite fetches!)
    if (isCover) {
      barnabyEl.hidden = true;
      fishLayer.hidden = true;
      fgLayer.hidden = true;
      sanctuaryLayer.hidden = true;
      storybookProp.hidden = true;
      return;
    }

    ensureWorldLoaded(world);

    const heroSpec = WORLD_HERO[world];
    if (heroSpec) {
      barnabyEl.hidden = false;
      if (barnaby.heroSrc !== heroSpec.src) {
        barnaby.heroSrc = heroSpec.src;
        barnabyImg.src = heroSpec.src;
      }
    } else {
      barnabyEl.hidden = true;
    }

    if (world === 'reef' && !reefSpritesBound) {
      reefSpritesBound = true;
      fgLeft.src = ASSETS.reefFgLeft;
      fgRight.src = ASSETS.reefFgRight;
      for (const f of fishes) {
        const img = f.el?.querySelector('img');
        if (img && !img.getAttribute('src')) img.src = ASSETS.reefFish;
      }
    }

    fishLayer.hidden = world !== 'reef';
    fgLayer.hidden = world !== 'reef';
    sanctuaryLayer.hidden = world !== 'sanctuary';

    if (worldChanged) {
      // Reset transient world FX cleanly on world switch
      ripples.length = 0;
      wakeTrail.length = 0;
      bubbles.length = 0;
      stars.length = 0;
      puffs.length = 0;
      barnaby.manualGoalT = 0;
      barnaby.facing = 1;
      barnaby.facingScale = 1;
      lastDinoSig = '';
    }
  }
  container.dataset.world = 'reef';

  function syncSanctuaryGrid(U) {
    const unlockedFlags = CRITTER_WORDS.map((_, idx) => (U[WORLD.unlocked + idx] ? '1' : '0')).join('');
    if (unlockedFlags === lastSanctuarySig) return;
    lastSanctuarySig = unlockedFlags;

    const cards = CRITTER_WORDS.map((word, idx) => {
      const unlocked = U[WORLD.unlocked + idx] !== 0;
      const cls = unlocked ? 's25-critter-card unlocked' : 's25-critter-card locked';
      return `<button type="button" class="${cls}" data-critter-idx="${idx}" data-testid="sanctuary-critter-${word}" aria-label="${unlocked ? `${word} — tap to hear` : `Hatch ${word}`}">
        <span class="s25-critter-nest">
          <img src="./img/words/${word}.webp" alt="" draggable="false">
          ${unlocked ? '<span class="s25-critter-star" aria-hidden="true">&#9733;</span>' : '<span class="s25-critter-egg" aria-hidden="true">?</span>'}
        </span>
        <span class="s25-critter-label">${unlocked ? word : 'Spell!'}</span>
      </button>`;
    }).join('');
    sanctuaryLayer.innerHTML = `<div class="s25-sanctuary-grid">${cards}</div>`;

    for (const btn of sanctuaryLayer.querySelectorAll('.s25-critter-card')) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.critterIdx);
        const unlocked = btn.classList.contains('unlocked');
        if (unlocked) {
          btn.classList.remove('hop');
          void btn.offsetWidth;
          btn.classList.add('hop');
          const r = btn.getBoundingClientRect();
          spawnStars(r.left + r.width * 0.5, r.top + r.height * 0.35, 10);
        }
        onSanctuaryCritterTap?.(idx, unlocked);
        btn.blur();
      });
    }
  }

  function syncDinoProps(mode, U) {
    const show = mode === MODE.dino || mode === MODE.storyCove;
    if (!show) {
      if (!dinosRow.hidden) {
        dinosRow.hidden = true;
        dinosRow.innerHTML = '';
        lastDinoSig = '';
      }
      return;
    }
    const sub = U[WORLD.dinoSubmode] | 0;
    const numA = U[WORLD.numA] | 0;
    const numB = U[WORLD.numB] | 0;
    const sig = `${mode}|${sub}|${numA}|${numB}`;
    if (sig === lastDinoSig) return;
    lastDinoSig = sig;
    dinosRow.hidden = false;

    if (mode === MODE.storyCove) {
      dinosRow.className = 's25-dinos-row is-sidekick';
      dinosRow.innerHTML = `<img class="s25-baby-dino" src="${ASSETS.dinoBaby}" alt="" draggable="false">`;
      return;
    }
    if (sub === 0 || sub === 1) {
      const aCount = clamp(numA, 1, 6);
      const bCount = clamp(numB, 0, 5);
      const groupA = Array.from({ length: aCount }, (_, i) => (
        `<img class="s25-baby-dino" style="--d:${(i * 0.14).toFixed(2)}s" src="${ASSETS.dinoBaby}" alt="" draggable="false">`
      )).join('');
      const groupB = Array.from({ length: bCount }, (_, i) => (
        `<img class="s25-baby-dino ${sub === 1 ? 'leaving' : 'joining'}" style="--d:${((i + aCount) * 0.14).toFixed(2)}s" src="${ASSETS.dinoBaby}" alt="" draggable="false">`
      )).join('');
      const opSign = sub === 1 ? '&minus;' : '+';
      dinosRow.className = 's25-dinos-row is-count';
      dinosRow.innerHTML = `<div class="s25-dino-group">${groupA}</div>${bCount > 0 ? `<span class="s25-dino-op">${opSign}</span><div class="s25-dino-group">${groupB}</div>` : ''}`;
    } else {
      dinosRow.className = 's25-dinos-row is-pair';
      dinosRow.innerHTML = `
        <img class="s25-baby-dino" style="--d:0s" src="${ASSETS.dinoBaby}" alt="" draggable="false">
        <img class="s25-baby-dino flipped" style="--d:0.35s" src="${ASSETS.dinoBaby}" alt="" draggable="false">
      `;
    }
  }

  function resize() {
    vw = window.innerWidth || 1280;
    vh = window.innerHeight || 720;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [underCanvas, overCanvas]) {
      c.width = Math.max(1, Math.round(vw * dpr));
      c.height = Math.max(1, Math.round(vh * dpr));
      c.style.width = `${vw}px`;
      c.style.height = `${vh}px`;
    }
  }
  resize();

  function setActive(on) {
    const next = Boolean(on);
    if (active === next) return;
    active = next;
    container.classList.toggle('active', active);
    container.setAttribute('aria-hidden', String(!active));
    document.body.classList.toggle('stage-25d-active', active);
    if (active) resize();
  }

  function onEvent(kind, a, b, c) {
    if (!active) return;
    if (kind === EV.found || kind === EV.pick) {
      const ch = labelFromId(kind === EV.found ? a : b);
      const hit = rafts.find((r) => r.visible && r.label === ch);
      if (hit) {
        hit.tapBounce = 1.0;
        const sx = hit.nx * vw;
        const sy = hit.ny * vh;
        spawnSplash(sx, sy + hit.hPx * 0.22, 12);
        spawnStars(sx, sy - hit.hPx * 0.55, 14);
        if (activeWorld === 'reef') {
          const side = barnaby.nx <= hit.nx ? -0.10 : 0.10;
          steerBarnabyTo(clamp(hit.nx + side, 0.22, 0.78), hit.ny - 0.175, true);
          barnaby.facing = hit.nx >= barnaby.nx ? 1 : -1;
        }
      }
      barnaby.hopT = 0.85;
      if (activeWorld === 'city') {
        spawnPuff(barnaby.screenX + barnaby.wPx * 0.26, barnaby.screenY - barnaby.hPx * 0.34, { r: 22, vy: -64, alpha: 0.78 });
      }
    } else if (
      kind === EV.anchor || kind === EV.word || kind === EV.hatch
      || kind === EV.decodeGood || kind === EV.heartGood || kind === EV.numGood
      || kind === EV.patternGood || kind === EV.storyCoveGood
      || (kind === EV.unlockPage && b === 1)
    ) {
      barnaby.hopT = 1.0;
      spawnStars(barnaby.screenX, barnaby.screenY - barnaby.hPx * 0.3, 20);
      if (activeWorld === 'reef') {
        spawnBubbles(barnaby.screenX, barnaby.screenY + barnaby.hPx * 0.25, 10, 80, 72);
        spawnRipple(barnaby.screenX, barnaby.screenY + barnaby.hPx * 0.34, {
          maxR: 130 * vpScale(), rxRatio: 0.30, alpha: 0.72, lineWidth: 3.0, speed: 92,
        });
      } else if (activeWorld === 'city') {
        for (let k = 0; k < 3; k++) {
          spawnPuff(barnaby.screenX + barnaby.wPx * 0.26, barnaby.screenY - barnaby.hPx * 0.34, {
            r: 18 + k * 5, vx: -18 - k * 10, vy: -55 - k * 15, alpha: 0.75,
          });
        }
      }
    } else if (kind === EV.other || kind === EV.huntWrong || kind === EV.crateFlip || kind === EV.rodBounce || kind === EV.seesawHint) {
      barnaby.wiggleT = 1.0;
    } else if (kind === EV.huntGood) {
      const allDone = c === 1;
      barnaby.hopT = allDone ? 1.0 : 0.72;
      const heroRaft = rafts[0];
      if (heroRaft?.visible) {
        heroRaft.tapBounce = 1.0;
        spawnStars(heroRaft.nx * vw, heroRaft.ny * vh - heroRaft.hPx * 0.4, allDone ? 20 : 10);
      }
      spawnStars(barnaby.screenX, barnaby.screenY - barnaby.hPx * 0.32, allDone ? 16 : 8);
    } else if (kind === EV.dock || kind === EV.waveSweep) {
      barnaby.hopT = Math.max(barnaby.hopT, 0.65);
      if (activeWorld === 'city') {
        spawnPuff(barnaby.screenX + barnaby.wPx * 0.26, barnaby.screenY - barnaby.hPx * 0.34, { r: 20, vy: -58, alpha: 0.72 });
      }
    } else if (kind === EV.askLetter || kind === EV.askHunt) {
      if (barnaby.manualGoalT <= 0.2) barnaby.facing = 1;
    }
  }

  function drawStar(ctx, x, y, r, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(180, 108, 14, 0.85)';
    ctx.stroke();
    ctx.restore();
  }

  function update(dtRaw, cove, layout) {
    if (!active) return;
    const dt = clamp(dtRaw || 1 / 60, 0.001, 0.05);
    simTime += dt;

    const { F, U } = cove;
    const mode = U[WORLD.mode];
    const phase = U[WORLD.phase];
    const round = U[WORLD.round];
    const isCover = mode === MODE.title || mode === MODE.worlds;
    const world = isCover ? 'reef' : worldForMode(mode);
    setWorldVisuals(world, isCover);

    const isHunt = mode === MODE.hunt;
    const isReef = world === 'reef';
    const isRocketRod = mode === MODE.rocket && (U[WORLD.rocketSubmode] | 0) === 0;
    const isPatternIcon = mode === MODE.pattern && (U[WORLD.patternKind] | 0) < 4;
    const numTheme = U[WORLD.numTheme] | 0;
    const showPips = Boolean(U[WORLD.cpaStepdown]) || ((U[WORLD.effDiff] ?? U[WORLD.diff] ?? 0) < 2);
    currentMode = mode;

    // Detect round / mode change
    if (mode !== lastModeSeen || round !== lastRound) {
      lastModeSeen = mode;
      lastRound = round;
      for (const rf of rafts) rf.roundShown = -1;
      if (isHunt) {
        roundSlotCount = 1;
        barnaby.manualGoalT = 0;
      } else if (isCover || mode === MODE.home || mode === MODE.decode || mode === MODE.story) {
        roundSlotCount = 0;
        barnaby.manualGoalT = 0;
      } else {
        let cnt = 0;
        for (let i = 0; i < Math.min(RAFT_POOL, layout.letterCap); i++) {
          const st = F[layout.letter + i * layout.letterStride];
          if (st === 1 || st === 3 || st === 5) cnt++;
        }
        roundSlotCount = clamp(cnt || 3, 1, 5);
      }
    } else if (!isCover && !isHunt && phase === PHASE.play && mode !== MODE.home && mode !== MODE.decode && mode !== MODE.story) {
      let cnt = 0;
      for (let i = 0; i < Math.min(RAFT_POOL, layout.letterCap); i++) {
        if (F[layout.letter + i * layout.letterStride] === 1) cnt++;
      }
      if (cnt > 0) roundSlotCount = clamp(cnt, 1, 5);
    }

    const sc = vpScale();

    // ---- Parallax ---------------------------------------------------------
    ptr.sx = lerp(ptr.sx, ptr.tx, 1 - Math.exp(-dt * 4.5));
    ptr.sy = lerp(ptr.sy, ptr.ty, 1 - Math.exp(-dt * 4.5));
    const subParallax = isReef ? (barnaby.nx - 0.35) * 0.55 : 0;
    const bgX = -(ptr.sx * 8 + subParallax * 11);
    const bgY = -(ptr.sy * 4);
    const bgScale = 1.028 + 0.003 * Math.sin(simTime * 0.42);
    bgImg.style.transform = `translate3d(${bgX.toFixed(2)}px, ${bgY.toFixed(2)}px, 0) scale(${bgScale.toFixed(4)})`;

    if (isReef) {
      const fgX = bgX * 1.8;
      const fgY = bgY * 1.35;
      const swayL = Math.sin(simTime * 0.85) * 1.1;
      const swayR = Math.sin(simTime * 0.85 + 1.4) * 1.1;
      fgLeft.style.transform = `translate3d(${fgX.toFixed(2)}px, ${fgY.toFixed(2)}px, 0) rotate(${swayL.toFixed(2)}deg)`;
      fgRight.style.transform = `translate3d(${fgX.toFixed(2)}px, ${fgY.toFixed(2)}px, 0) rotate(${swayR.toFixed(2)}deg)`;
    }

    // ---- World Props: Open Storybook (Village) & Baby Dinos (Dino Valley) --
    // Book stays firmly spine-locked (zero pointer parallax drift) and publishes exact
    // cream-page inset CSS variables so #story-banner & #board stay dead-center at all sizes!
    const showBook = !isCover && world === 'village' && (mode === MODE.story || mode === MODE.decode);
    storybookProp.hidden = !showBook;
    if (showBook) {
      if (!storybookProp.getAttribute('src')) storybookProp.src = ASSETS.villageBook;
      const isStory = mode === MODE.story;
      const bookW = isStory
        ? clamp(Math.min(vw * 0.68, vh * 1.15), 540, 1520)
        : clamp(Math.min(vw * 0.44, vh * 0.75), 350, 920);
      const bookH = bookW * (542 / 896);
      const bx = (isStory ? 0.545 : 0.50) * vw;
      const by = (isStory ? 0.535 : 0.445) * vh;
      storybookProp.style.width = `${bookW.toFixed(1)}px`;
      storybookProp.style.height = `${bookH.toFixed(1)}px`;
      storybookProp.style.transform = `translate3d(${(bx - bookW * 0.5).toFixed(1)}px, ${(by - bookH * 0.5).toFixed(1)}px, 0)`;

      // Cream page interior in prop_open_storybook.webp spans y=11%..79% (center=45% of bookH),
      // so center is 0.05*bookH above geometric center; usable width ~75% of bookW, height ~64% of bookH.
      const pageCy = by - bookH * 0.05;
      const pageW = bookW * (isStory ? 0.76 : 0.74);
      const pageH = bookH * (isStory ? 0.64 : 0.60);
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--book-cx', `${bx.toFixed(1)}px`);
      rootStyle.setProperty('--book-cy', `${pageCy.toFixed(1)}px`);
      rootStyle.setProperty('--book-page-w', `${pageW.toFixed(1)}px`);
      rootStyle.setProperty('--book-page-h', `${pageH.toFixed(1)}px`);
    }

    syncDinoProps(mode, U);
    if (!isCover && world === 'sanctuary') syncSanctuaryGrid(U);

    // ---- Capt. Barnaby Hero Sprite Positioning & Physics ------------------
    const heroSpec = isCover ? null : WORLD_HERO[world];
    if (heroSpec) {
      let homeNx = 0.302;
      let homeNy = 0.436;
      let heroW = clamp(Math.min(vw * 0.244, vh * 0.435), 210, 640);

      if (world === 'reef') {
        homeNx = isHunt ? 0.305 : (isCover ? 0.28 : 0.302);
        homeNy = isHunt ? 0.388 : (isCover ? 0.46 : 0.436);
        heroW = isHunt
          ? clamp(Math.min(vw * 0.212, vh * 0.378), 178, 540)
          : clamp(Math.min(vw * 0.244, vh * 0.435), 210, 640);
      } else if (world === 'city') {
        homeNx = 0.165;
        homeNy = 0.548;
        heroW = clamp(Math.min(vw * 0.23, vh * 0.40), 205, 560);
      } else if (world === 'village') {
        homeNx = mode === MODE.story ? 0.118 : 0.165;
        homeNy = 0.545;
        const targetH = clamp(Math.min(vh * 0.36, vw * 0.22), 175, 450);
        heroW = targetH * heroSpec.aspect;
      } else if (world === 'moon') {
        homeNx = 0.175;
        homeNy = 0.505;
        heroW = clamp(Math.min(vw * 0.20, vh * 0.35), 175, 480);
      } else if (world === 'dino') {
        homeNx = 0.165;
        homeNy = 0.515;
        heroW = clamp(Math.min(vw * 0.20, vh * 0.35), 175, 475);
      }

      if (world === 'reef') {
        if (barnaby.manualGoalT > 0) {
          barnaby.manualGoalT = Math.max(0, barnaby.manualGoalT - dt);
        } else {
          const idleSpanX = isHunt ? 0.016 : 0.025;
          const idleSpanY = isHunt ? 0.008 : 0.012;
          barnaby.targetNx = homeNx + Math.sin(simTime * 0.36) * idleSpanX;
          barnaby.targetNy = homeNy + Math.sin(simTime * 0.72 + 0.6) * idleSpanY;
          barnaby.facing = 1;
        }
        const dxB = barnaby.targetNx - barnaby.nx;
        const dyB = barnaby.targetNy - barnaby.ny;
        const springK = barnaby.manualGoalT > 0 ? 5.2 : 2.2;
        const damping = barnaby.manualGoalT > 0 ? 3.8 : 2.9;
        barnaby.vx += (dxB * springK - barnaby.vx * damping) * dt;
        barnaby.vy += (dyB * springK - barnaby.vy * damping) * dt;
        barnaby.nx = clamp(barnaby.nx + barnaby.vx * dt, 0.16, 0.84);
        barnaby.ny = clamp(barnaby.ny + barnaby.vy * dt, 0.30, 0.62);
        if (barnaby.manualGoalT > 0 && Math.abs(barnaby.vx) > 0.015) {
          barnaby.facing = barnaby.vx > 0 ? 1 : -1;
        }
      } else {
        // Non-reef worlds: smoothly settle Barnaby at his cozy world perch
        barnaby.nx = lerp(barnaby.nx, homeNx, 1 - Math.exp(-dt * 8));
        barnaby.ny = lerp(barnaby.ny, homeNy, 1 - Math.exp(-dt * 8));
        barnaby.vx = 0;
        barnaby.vy = 0;
        barnaby.facing = 1;
      }

      barnaby.facingScale = lerp(barnaby.facingScale, barnaby.facing, 1 - Math.exp(-dt * 9));
      if (barnaby.hopT > 0) barnaby.hopT = Math.max(0, barnaby.hopT - dt * 1.6);
      if (barnaby.wiggleT > 0) barnaby.wiggleT = Math.max(0, barnaby.wiggleT - dt * 2.0);
      if ((F[FRAME.bearPose] || 0) === 2 && barnaby.wiggleT < 0.2 && (F[FRAME.bearPoseT] || 9) < 0.25) {
        barnaby.wiggleT = 0.9;
      }

      const hopArc = Math.sin(barnaby.hopT * Math.PI) * 26 * sc;
      const hopSquashX = 1 + Math.sin(barnaby.hopT * Math.PI * 2) * 0.055;
      const hopSquashY = 1 - Math.sin(barnaby.hopT * Math.PI * 2) * 0.055;
      const wiggleRot = Math.sin(barnaby.wiggleT * Math.PI * 5) * barnaby.wiggleT * 5.8;

      const heroH = heroW / heroSpec.aspect;
      barnaby.wPx = heroW;
      barnaby.hPx = heroH;

      const idleBobAmp = world === 'reef' ? 4.5 : (world === 'moon' ? 5.2 : (world === 'city' ? 1.8 : 2.2));
      const idleBobFreq = world === 'city' ? 5.5 : 1.95;
      barnaby.bobY = Math.sin(simTime * idleBobFreq) * idleBobAmp * sc - hopArc;

      const speedNorm = Math.hypot(barnaby.vx, barnaby.vy);
      const bankDeg = world === 'reef' ? clamp(barnaby.vx * 22, -7.5, 7.5) : 0;
      const baseRock = world === 'reef' ? Math.sin(simTime * 1.45 + 0.8) * 1.7
        : (world === 'moon' ? Math.sin(simTime * 1.3) * 1.8 : Math.sin(simTime * 1.8) * 0.9);
      barnaby.tiltDeg = baseRock + bankDeg * barnaby.facing + wiggleRot;

      barnaby.screenX = barnaby.nx * vw + bgX * 0.45;
      barnaby.screenY = barnaby.ny * vh + bgY * 0.35 + barnaby.bobY;

      barnabyEl.style.width = `${heroW.toFixed(1)}px`;
      barnabyEl.style.height = `${heroH.toFixed(1)}px`;
      barnabyEl.style.transform = `translate3d(${(barnaby.screenX - heroW * 0.5).toFixed(1)}px, ${(barnaby.screenY - heroH * 0.5).toFixed(1)}px, 0) rotate(${barnaby.tiltDeg.toFixed(2)}deg) scale(${hopSquashX.toFixed(3)}, ${hopSquashY.toFixed(3)})`;
      barnabyFlipEl.style.transform = `scaleX(${barnaby.facingScale.toFixed(3)})`;

      if (world === 'reef') {
        barnaby.wakeTimer += dt * (1.2 + speedNorm * 14);
        if (barnaby.wakeTimer > 0.22) {
          barnaby.wakeTimer = 0;
          const sternX = barnaby.screenX - barnaby.facing * (heroW * 0.44);
          const sternY = barnaby.screenY + heroH * 0.26;
          if (wakeTrail.length > 36) wakeTrail.shift();
          wakeTrail.push({
            x: sternX,
            y: sternY,
            age: 0,
            maxAge: 1.35 + Math.random() * 0.45,
            size: (11 + speedNorm * 42) * (heroW / 314),
          });
          if (speedNorm > 0.05) spawnBubbles(sternX, sternY - 4, 1, 10, 26);
        }
      } else if (world === 'city') {
        barnaby.puffTimer += dt;
        if (barnaby.puffTimer > 0.72) {
          barnaby.puffTimer = 0;
          spawnPuff(barnaby.screenX + heroW * 0.24, barnaby.screenY - heroH * 0.36, {
            r: 13, vx: -16, vy: -42, alpha: 0.58, maxLife: 1.45,
          });
        }
      } else if (world === 'dino') {
        barnaby.puffTimer += dt;
        if (barnaby.puffTimer > 1.1) {
          barnaby.puffTimer = 0;
          spawnPuff(vw * 0.39 + bgX * 0.6, vh * 0.14 + bgY * 0.5, {
            r: 18, vx: 12, vy: -22, alpha: 0.30, maxLife: 2.4,
          });
        }
      }
    }

    // ---- Swimming Clownfish (Coral Reef only) -----------------------------
    if (isReef) {
      for (const f of fishes) {
        const tF = simTime * f.speed + f.phase;
        const prevNx = f.nx;
        let targetNx = f.homeNx + Math.sin(tF) * f.ampX;
        let targetNy = f.homeNy + Math.sin(tF * 2) * f.ampY;
        if (f.dartT > 0) {
          f.dartT = Math.max(0, f.dartT - dt * 1.45);
          const burst = Math.sin(f.dartT * Math.PI);
          targetNx += f.dartDx * burst * 0.055;
          targetNy += f.dartDy * burst * 0.032;
        }
        f.nx = lerp(f.nx, targetNx, 1 - Math.exp(-dt * 6));
        f.ny = lerp(f.ny, targetNy, 1 - Math.exp(-dt * 6));
        const velX = (f.nx - prevNx) / dt;
        if (Math.abs(velX) > 0.002) {
          f.facing = lerp(f.facing, velX > 0 ? 1 : -1, 1 - Math.exp(-dt * 8));
        }
        const fW = clamp(Math.min(vw * f.wFrac, vh * f.wFrac * 1.78), 30, 148);
        const fH = fW * (165 / 256);
        const fx = f.nx * vw + bgX * 0.85;
        const fy = f.ny * vh + bgY * 0.65;
        const swimRot = Math.sin(simTime * 5.2 + f.phase) * 3.5 + (f.dartT > 0 ? Math.sin(f.dartT * 24) * 9 : 0);
        f.el.style.width = `${fW.toFixed(1)}px`;
        f.el.style.height = `${fH.toFixed(1)}px`;
        f.el.style.transform = `translate3d(${(fx - fW * 0.5).toFixed(1)}px, ${(fy - fH * 0.5).toFixed(1)}px, 0) scaleX(${(f.facing >= 0 ? 1 : -1)}) rotate(${swimRot.toFixed(2)}deg)`;
      }
    }

    // ---- Interactive Choice Carriers (Rafts / Flatcars / Pads / Wagons) ---
    const carrierSpec = WORLD_CARRIER[world] || WORLD_CARRIER.reef;
    const hideAllChoices = isCover || mode === MODE.home || mode === MODE.decode || mode === MODE.story
      || (mode === MODE.stargrid && (U[WORLD.gridFilledMask] !== undefined && phase === PHASE.play && (U[WORLD.numKind] | 0) === 1))
      || (mode === MODE.rocket && (U[WORLD.rocketSubmode] | 0) === 1)
      || (mode === MODE.dino && (U[WORLD.dinoSubmode] | 0) === 2);

    const seats = getChoiceSeats(roundSlotCount, world, isRocketRod);

    for (let i = 0; i < RAFT_POOL; i++) {
      const r = rafts[i];
      let show = false;
      let tokenId = 0;
      let label = '';
      let seat = null;
      let glow = false;
      let wrongWobble = 0;
      let popScale = 1;
      let liftY = 0;
      let opacity = 1;
      let interactive = false;
      let dim = 0;

      if (!hideAllChoices) {
        if (isHunt) {
          if (i === 0) {
            const o = layout.letter;
            const st = F[o];
            show = true;
            tokenId = st > 0 ? Math.round(F[o + 1]) : (U[WORLD.target] | 0);
            label = labelFromId(tokenId);
            seat = { nx: 0.568, ny: 0.472, tilt: 1.0, wFrac: 0.132 };
            glow = true;
            wrongWobble = clamp(F[o + 22] || 0, 0, 1);
            interactive = phase === PHASE.play;
          }
        } else {
          const o = layout.letter + i * layout.letterStride;
          const st = i < layout.letterCap ? F[o] : 0;
          const belongsToRound = i < roundSlotCount && (
            st === 1 || st === 3 || st === 5 || (st === 2 && r.roundShown === round)
          );
          if (belongsToRound) {
            if (st === 1) r.roundShown = round;
            show = true;
            tokenId = Math.round(F[o + 1]);
            label = labelFromId(tokenId);
            seat = seats[Math.min(i, seats.length - 1)];
            const age = F[o + 9] || 0;
            const hint = clamp(F[o + 20] || 0, 0, 1);
            wrongWobble = clamp(F[o + 22] || 0, 0, 1);
            dim = i < 4 && FRAME.choiceDim !== undefined ? clamp(F[FRAME.choiceDim + i] || 0, 0, 1) : 0;
            glow = r.hover || hint > 0.15 || st === 3 || st === 5;
            interactive = st === 1 && phase === PHASE.play;

            if (st === 1) {
              const popT = clamp((age + 0.08) / 0.36, 0, 1);
              const easeOut = 1 - Math.pow(1 - popT, 3);
              const overshoot = popT < 1 ? Math.sin(popT * Math.PI) * 0.07 : 0;
              popScale = Math.max(0.01, easeOut + overshoot);
              liftY = (1 - easeOut) * 28;
              opacity = clamp(age * 4 + 0.5, 0, 1) * (1 - dim * 0.48);
            } else if (st === 2) {
              const diveT = clamp(age / 0.45, 0, 1);
              popScale = Math.max(0.01, 1 - diveT * 0.35);
              liftY = diveT * 36;
              opacity = Math.max(0, 1 - diveT * 1.3);
            } else if (st === 3 || st === 5) {
              const cheerLift = st === 5 ? 30 + Math.sin(simTime * 4.5) * 6 : 22;
              liftY = -cheerLift;
              popScale = st === 5 ? 1.12 : 1.08;
              opacity = 1;
            }
          }
        }
      }

      if (show && seat) {
        r.visible = true;
        r.el.hidden = false;
        r.el.disabled = !interactive;
        r.el.style.pointerEvents = interactive ? 'auto' : 'none';

        if (r.carrierSrc !== carrierSpec.src) {
          r.carrierSrc = carrierSpec.src;
          r.carrierImg.src = carrierSpec.src;
        }

        // Determine visual token shape (Material Separation Pact!)
        const isDigraph = tokenId >= 200 && tokenId <= 219;
        const isHeartBadge = tokenId === 220;
        const isRod = tokenId >= 301 && tokenId <= 310;
        const isNum = tokenId >= 100 && tokenId <= 150;
        const iconIdx = isPatternIcon && isNum ? (((numTheme + (tokenId - 100)) % 5) + 5) % 5 : -1;
        const renderKey = `${world}|${tokenId}|${iconIdx}|${showPips ? 1 : 0}`;

        if (r.renderKey !== renderKey) {
          r.renderKey = renderKey;
          r.label = label;
          r.el.dataset.letter = label;
          r.tileEl.classList.toggle('is-digraph', isDigraph);
          r.tileEl.classList.toggle('is-medallion', isNum);
          r.tileEl.classList.toggle('is-moon-med', isNum && world === 'moon');
          r.tileEl.classList.toggle('is-dino-med', isNum && world === 'dino');
          r.tileEl.classList.toggle('is-rod', isRod);
          r.tileEl.classList.toggle('is-heart', isHeartBadge);

          if (isHeartBadge) {
            r.glyphEl.innerHTML = getHeartSvg();
            r.el.setAttribute('aria-label', 'Stamp heart');
          } else if (isRod) {
            const len = tokenId - 300;
            r.glyphEl.innerHTML = renderRodHtml(len, showPips);
            r.el.setAttribute('aria-label', `Number block ${len}`);
          } else if (iconIdx >= 0) {
            r.glyphEl.innerHTML = `<span class="s25-valley-ico">${VALLEY_SVGS[iconIdx]}<span class="s25-valley-lbl">${VALLEY_ICON_NAMES[iconIdx]}</span></span>`;
            r.el.setAttribute('aria-label', VALLEY_ICON_NAMES[iconIdx]);
          } else if (isNum) {
            const nVal = tokenId - 100;
            r.glyphEl.innerHTML = getNumberSvg(nVal);
            r.el.setAttribute('aria-label', `Number ${nVal}`);
          } else {
            r.glyphEl.innerHTML = getLetterSvg(label);
            r.el.setAttribute('aria-label', `Letter ${label}`);
          }
        }

        if (r.tapBounce > 0) r.tapBounce = Math.max(0, r.tapBounce - dt * 3.4);
        const squashX = 1 + Math.sin(r.tapBounce * Math.PI * 2) * r.tapBounce * 0.11;
        const squashY = 1 - Math.sin(r.tapBounce * Math.PI * 2) * r.tapBounce * 0.11;

        const wPx = clamp(Math.min(vw * seat.wFrac, vh * seat.wFrac * 1.78), 118, 360);
        const hPx = wPx / carrierSpec.aspect;
        r.wPx = wPx;
        r.hPx = hPx;
        r.nx = seat.nx;
        r.ny = seat.ny;

        const waveY = isReef
          ? Math.sin(simTime * 2.15 + r.phaseSeed) * 4.0 * sc
          : (world === 'moon' ? Math.sin(simTime * 2.4 + r.phaseSeed) * 5.0 * sc : Math.sin(simTime * 2.8 + r.phaseSeed) * 1.4 * sc);
        const waveTilt = isReef ? Math.cos(simTime * 1.7 + r.phaseSeed) * 2.2 : 0;
        const hoverLift = r.hover && interactive ? -7 * sc : 0;
        const wrongShake = Math.sin(wrongWobble * 24) * wrongWobble * 7.5 * sc;
        const wrongRot = Math.sin(wrongWobble * 20) * wrongWobble * 5.0;

        r.bobOffset = waveY + liftY * sc + hoverLift;
        r.tiltDeg = seat.tilt + waveTilt + wrongRot;

        const rx = r.nx * vw + bgX * 0.65 + wrongShake;
        const ry = r.ny * vh + bgY * 0.5 + r.bobOffset;
        const scaleTotal = popScale * (r.hover && interactive ? 1.04 : 1.0);

        r.el.style.width = `${wPx.toFixed(1)}px`;
        r.el.style.height = `${hPx.toFixed(1)}px`;
        r.el.style.opacity = opacity.toFixed(3);
        r.el.style.transform = `translate3d(${(rx - wPx * 0.5).toFixed(1)}px, ${(ry - hPx * 0.5).toFixed(1)}px, 0) rotate(${r.tiltDeg.toFixed(2)}deg) scale(${(scaleTotal * squashX).toFixed(3)}, ${(scaleTotal * squashY).toFixed(3)})`;

        r.tileEl.classList.toggle('is-glow', glow);
        r.tileEl.classList.toggle('is-wrong', wrongWobble > 0.08);

        if (isReef) {
          r.rippleTimer += dt;
          if (r.rippleTimer > 2.35 && opacity > 0.5) {
            r.rippleTimer = Math.random() * 0.45;
            spawnRipple(rx, ry + hPx * 0.24, {
              maxR: wPx * 0.84,
              rxRatio: 0.30,
              alpha: 0.46,
              lineWidth: 2.0,
              speed: 24,
            });
          }
        }
      } else if (r.visible || !r.el.hidden) {
        r.visible = false;
        r.el.hidden = true;
        r.hover = false;
      }
    }

    // ---- Step FX particles ------------------------------------------------
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += rp.speed * dt;
      if (rp.r >= rp.maxR) ripples.splice(i, 1);
    }
    for (let i = wakeTrail.length - 1; i >= 0; i--) {
      const w = wakeTrail[i];
      w.age += dt;
      if (w.age >= w.maxAge) wakeTrail.splice(i, 1);
    }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += 16 * sc * dt;
      if (p.life >= p.maxLife) puffs.splice(i, 1);
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.life += dt;
      b.x += (b.vx + Math.sin(simTime * 7 + i) * 14) * dt;
      b.y += b.vy * dt;
      b.vx *= Math.exp(-dt * 2.5);
      if (b.life >= b.maxLife) bubbles.splice(i, 1);
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.life += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 420 * sc * dt;
      if (d.life >= d.maxLife) drops.splice(i, 1);
    }
    for (let i = stars.length - 1; i >= 0; i--) {
      const s = stars[i];
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 210 * sc * dt;
      s.vx *= Math.exp(-dt * 1.4);
      s.rot += s.vrot * dt;
      if (s.life >= s.maxLife) stars.splice(i, 1);
    }

    // ---- Render Under-Canvas (Ambient FX + Contact Shadows) ---------------
    underCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    underCtx.clearRect(0, 0, vw, vh);

    if (world === 'reef') {
      // Sunlit turquoise shimmer ribbons & sparkling glints
      underCtx.save();
      for (let row = 0; row < 5; row++) {
        const yBase = vh * (0.41 + row * 0.088);
        const alpha = 0.07 + 0.03 * Math.sin(simTime * 1.1 + row * 1.4);
        underCtx.strokeStyle = `rgba(220, 255, 252, ${alpha.toFixed(3)})`;
        underCtx.lineWidth = (2.0 + row * 0.35) * sc;
        underCtx.beginPath();
        const xStart = vw * 0.14;
        const xEnd = vw * 0.86;
        for (let x = xStart; x <= xEnd; x += 28) {
          const wy = yBase + Math.sin(x * 0.016 + simTime * 1.35 + row * 2.1) * 5.5
            + Math.cos(x * 0.009 - simTime * 0.9 + row) * 3.0;
          if (x === xStart) underCtx.moveTo(x, wy);
          else underCtx.lineTo(x, wy);
        }
        underCtx.stroke();
      }
      for (const g of glints) {
        const tw = Math.pow(0.5 + 0.5 * Math.sin(simTime * g.freq + g.phase), 4);
        if (tw < 0.15) continue;
        const gx = g.nx * vw + Math.sin(simTime * 0.8 + g.phase) * 7 + bgX * 0.4;
        const gy = g.ny * vh + bgY * 0.3;
        const r = g.size * sc * (0.7 + tw * 0.9);
        underCtx.fillStyle = `rgba(255, 254, 240, ${(tw * 0.52).toFixed(3)})`;
        underCtx.beginPath();
        underCtx.moveTo(gx, gy - r * 1.5);
        underCtx.quadraticCurveTo(gx, gy, gx + r * 2.2, gy);
        underCtx.quadraticCurveTo(gx, gy, gx, gy + r * 1.5);
        underCtx.quadraticCurveTo(gx, gy, gx - r * 2.2, gy);
        underCtx.closePath();
        underCtx.fill();
      }
      underCtx.restore();

      for (const f of fishes) {
        const fW = clamp(Math.min(vw * f.wFrac, vh * f.wFrac * 1.78), 30, 148);
        const sx = f.nx * vw + bgX * 0.85;
        const sy = f.ny * vh + bgY * 0.65 + fW * 0.42;
        const grad = underCtx.createRadialGradient(sx, sy, 2, sx, sy, fW * 0.48);
        grad.addColorStop(0, 'rgba(10, 62, 78, 0.24)');
        grad.addColorStop(1, 'rgba(10, 62, 78, 0)');
        underCtx.fillStyle = grad;
        underCtx.beginPath();
        underCtx.ellipse(sx, sy, fW * 0.48, fW * 0.16, 0, 0, Math.PI * 2);
        underCtx.fill();
      }

      if (wakeTrail.length > 0) {
        underCtx.save();
        for (const w of wakeTrail) {
          const k = w.age / w.maxAge;
          const a = (1 - k) * 0.42;
          const rx = w.size * (1 + k * 2.1);
          const ry = rx * 0.34;
          underCtx.strokeStyle = `rgba(242, 253, 255, ${(a * 0.95).toFixed(3)})`;
          underCtx.lineWidth = Math.max(1, 2.4 * sc * (1 - k));
          underCtx.beginPath();
          underCtx.ellipse(w.x, w.y, rx, ry, 0, 0, Math.PI * 2);
          underCtx.stroke();
        }
        underCtx.restore();
      }
    } else if (world === 'moon') {
      // Twinkling lunar sky stars
      underCtx.save();
      for (const st of skyStars) {
        const tw = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(simTime * st.freq + st.phase), 3);
        const sx = st.nx * vw + bgX * 0.25;
        const sy = st.ny * vh + bgY * 0.2;
        const r = st.size * sc * (0.75 + tw * 0.65);
        underCtx.fillStyle = `rgba(232, 248, 255, ${(tw * 0.72).toFixed(3)})`;
        underCtx.beginPath();
        underCtx.moveTo(sx, sy - r * 1.8);
        underCtx.quadraticCurveTo(sx, sy, sx + r * 1.8, sy);
        underCtx.quadraticCurveTo(sx, sy, sx, sy + r * 1.8);
        underCtx.quadraticCurveTo(sx, sy, sx - r * 1.8, sy);
        underCtx.closePath();
        underCtx.fill();
      }
      underCtx.restore();
    }

    // Contact shadow beneath Barnaby (all hero worlds!)
    if (heroSpec) {
      const hopFactor = clamp(1 - Math.sin(barnaby.hopT * Math.PI) * 0.28, 0.65, 1);
      const sx = barnaby.screenX + barnaby.facing * (barnaby.wPx * 0.04);
      const sy = barnaby.ny * vh + bgY * 0.35 + barnaby.hPx * (world === 'village' ? 0.46 : 0.44);
      const rx = barnaby.wPx * 0.45 * hopFactor;
      const ry = barnaby.hPx * 0.14 * hopFactor;
      const shCol = world === 'reef' ? '9, 60, 82'
        : (world === 'moon' ? '26, 22, 58' : '48, 30, 14');
      const gSub = underCtx.createRadialGradient(sx, sy, rx * 0.12, sx, sy, rx);
      gSub.addColorStop(0, `rgba(${shCol}, ${(0.40 * hopFactor).toFixed(3)})`);
      gSub.addColorStop(0.58, `rgba(${shCol}, ${(0.20 * hopFactor).toFixed(3)})`);
      gSub.addColorStop(1, `rgba(${shCol}, 0)`);
      underCtx.save();
      underCtx.translate(sx, sy);
      underCtx.scale(1, ry / Math.max(1, rx));
      underCtx.fillStyle = gSub;
      underCtx.beginPath();
      underCtx.arc(0, 0, rx, 0, Math.PI * 2);
      underCtx.fill();
      underCtx.restore();

      if (world === 'reef') {
        const ringPulse = (simTime * 0.42) % 1;
        const rRx = barnaby.wPx * (0.43 + ringPulse * 0.18);
        const rRy = rRx * 0.25;
        underCtx.save();
        underCtx.strokeStyle = `rgba(255, 255, 255, ${((1 - ringPulse) * 0.34 * hopFactor).toFixed(3)})`;
        underCtx.lineWidth = 1.8 * sc;
        underCtx.beginPath();
        underCtx.ellipse(sx, sy - 2, rRx, rRy, 0, 0, Math.PI * 2);
        underCtx.stroke();
        underCtx.restore();

        const foamVis = clamp(1 - Math.sin(barnaby.hopT * Math.PI) * 1.4, 0, 1);
        if (foamVis > 0.05) {
          underCtx.save();
          underCtx.translate(barnaby.screenX, barnaby.screenY);
          underCtx.rotate((barnaby.tiltDeg * Math.PI) / 180);
          underCtx.scale(barnaby.facingScale, 1);
          underCtx.globalAlpha = foamVis;
          const w = barnaby.wPx;
          const h = barnaby.hPx;
          const bowFoam = underCtx.createRadialGradient(w * 0.22, h * 0.40, w * 0.04, w * 0.16, h * 0.42, w * 0.38);
          bowFoam.addColorStop(0, 'rgba(255, 255, 255, 0.56)');
          bowFoam.addColorStop(0.55, 'rgba(232, 252, 255, 0.28)');
          bowFoam.addColorStop(1, 'rgba(220, 250, 255, 0)');
          underCtx.save();
          underCtx.translate(w * 0.14, h * 0.42);
          underCtx.scale(1.0, 0.26);
          underCtx.fillStyle = bowFoam;
          underCtx.beginPath();
          underCtx.arc(0, 0, w * 0.40, 0, Math.PI * 2);
          underCtx.fill();
          underCtx.restore();
          underCtx.restore();
        }
      }
    }

    // Contact shadows / cyan hover glows beneath every visible choice carrier
    for (const r of rafts) {
      if (!r.visible) continue;
      const rx = r.nx * vw + bgX * 0.65;
      const ry = r.ny * vh + bgY * 0.5 + r.hPx * 0.38;
      const radX = r.wPx * 0.54;
      const radY = r.hPx * 0.30;
      if (world === 'moon') {
        const pulse = 0.78 + 0.22 * Math.sin(simTime * 3.2 + r.phaseSeed);
        const gMoon = underCtx.createRadialGradient(rx, ry, radX * 0.1, rx, ry, radX * 1.15);
        gMoon.addColorStop(0, `rgba(105, 232, 255, ${(0.45 * pulse).toFixed(3)})`);
        gMoon.addColorStop(0.55, `rgba(74, 186, 240, ${(0.22 * pulse).toFixed(3)})`);
        gMoon.addColorStop(1, 'rgba(74, 186, 240, 0)');
        underCtx.save();
        underCtx.translate(rx, ry);
        underCtx.scale(1, (radY * 1.1) / Math.max(1, radX));
        underCtx.fillStyle = gMoon;
        underCtx.beginPath();
        underCtx.arc(0, 0, radX * 1.15, 0, Math.PI * 2);
        underCtx.fill();
        underCtx.restore();
      } else {
        const shCol = world === 'reef' ? '11, 66, 82' : '48, 30, 14';
        const gR = underCtx.createRadialGradient(rx, ry, radX * 0.15, rx, ry, radX);
        gR.addColorStop(0, `rgba(${shCol}, 0.38)`);
        gR.addColorStop(0.62, `rgba(${shCol}, 0.18)`);
        gR.addColorStop(1, `rgba(${shCol}, 0)`);
        underCtx.save();
        underCtx.translate(rx, ry);
        underCtx.scale(1, radY / Math.max(1, radX));
        underCtx.fillStyle = gR;
        underCtx.beginPath();
        underCtx.arc(0, 0, radX, 0, Math.PI * 2);
        underCtx.fill();
        underCtx.restore();
      }
    }

    if (world === 'reef') {
      underCtx.save();
      for (const rp of ripples) {
        const k = rp.r / rp.maxR;
        const a = rp.alpha * (1 - k) * (1 - k * 0.4);
        if (a <= 0.01) continue;
        underCtx.strokeStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
        underCtx.lineWidth = Math.max(0.8, rp.lineWidth * (1 - k * 0.5));
        underCtx.beginPath();
        underCtx.ellipse(rp.x, rp.y, rp.r, rp.r * rp.rxRatio, 0, 0, Math.PI * 2);
        underCtx.stroke();
      }
      underCtx.restore();
    }

    // ---- Render Over-Canvas (Steam Puffs + Splash + Bubbles + Stars) ------
    overCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    overCtx.clearRect(0, 0, vw, vh);

    // Steam & volcano puffs
    overCtx.save();
    for (const p of puffs) {
      const k = p.life / p.maxLife;
      const a = p.alpha * (1 - k) * (k < 0.18 ? k / 0.18 : 1);
      const grad = overCtx.createRadialGradient(p.x, p.y, p.r * 0.15, p.x, p.y, p.r);
      grad.addColorStop(0, `rgba(255, 252, 245, ${a.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 252, 245, 0)');
      overCtx.fillStyle = grad;
      overCtx.beginPath();
      overCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      overCtx.fill();
    }
    overCtx.restore();

    overCtx.save();
    for (const d of drops) {
      const k = d.life / d.maxLife;
      const a = (1 - k) * 0.85;
      overCtx.fillStyle = `rgba(232, 252, 255, ${a.toFixed(3)})`;
      overCtx.beginPath();
      overCtx.arc(d.x, d.y, d.r * (1 - k * 0.35), 0, Math.PI * 2);
      overCtx.fill();
    }
    overCtx.restore();

    overCtx.save();
    for (const b of bubbles) {
      const k = b.life / b.maxLife;
      const a = (1 - k) * 0.78;
      overCtx.fillStyle = `rgba(218, 252, 255, ${(a * 0.38).toFixed(3)})`;
      overCtx.strokeStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
      overCtx.lineWidth = 1.4 * sc;
      overCtx.beginPath();
      overCtx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      overCtx.fill();
      overCtx.stroke();
    }
    overCtx.restore();

    for (const s of stars) {
      const k = s.life / s.maxLife;
      const a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      const scStar = 0.7 + 0.45 * Math.sin(k * Math.PI);
      drawStar(overCtx, s.x, s.y, s.size * scStar, s.rot, s.color, clamp(a, 0, 1));
    }
  }

  return {
    ready,
    ensureWorldLoaded,
    isActive: () => active,
    setActive,
    resize,
    onEvent,
    update,
    getWorld: () => activeWorld,
    getCelebrationOrigin: () => [
      barnabyEl.hidden ? vw * 0.5 : barnaby.screenX,
      barnabyEl.hidden ? vh * 0.45 : barnaby.screenY - barnaby.hPx * 0.2,
    ],
    getRaftRects: () => rafts
      .filter((r) => r.visible)
      .map((r) => ({ slot: r.slot, label: r.label, rect: r.el.getBoundingClientRect() })),
    // ALL 6 worlds & ALL game modes now run in crisp Style 5 2.5D (zero fallback to old 3D!)
    shouldUseForState: () => true,
  };
}
