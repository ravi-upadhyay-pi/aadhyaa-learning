/** The tiles a child picks from. Each stands on something that belongs to the world, such as a raft. */
import { type Cove, type CoveEvent, type CoveState, DIFF, EV, FRAME, LETTER, LETTER_STATE, MODE, PHASE, type SeatLayout } from '../shared/bridge.ts';
import { HEART_SVG, numberSvg, soundSvg } from '../shared/glyphs.ts';
import { TILE_INK, blockColor, readTile, soundInk } from '../shared/tiles.ts';
import { valleyItem } from '../shared/valley.ts';
import type { Barnaby } from './barnaby.ts';
import { clamp, drawGlow, placeElement, setCssVars } from './motion.ts';
import type { Particles } from './particles.ts';
import { type SceneState, type StageActions, WORLDS, type WorldName } from './worlds.ts';

const MOST_ANSWERS = 6;
const { floating, diving, flying, carried } = LETTER_STATE;
const TILE_BOTTOM: Partial<Record<WorldName, number>> = { reef: 0.41, city: 0.54, village: 0.41, moon: 0.48, dino: 0.46 };
const TILE_WIDTH: Partial<Record<WorldName, number>> = { reef: 0.615, city: 0.52, village: 0.615, moon: 0.64, dino: 0.58 };
const DEFAULT_SEAT: SeatLayout = { x: 512, y: 300, width: 140, carrierHeight: 86, boxHeight: 136, tilt: 1 };

interface AnswerSlot {
  slot: number;
  element: HTMLButtonElement;
  carrier: HTMLImageElement;
  tile: HTMLElement;
  glyph: HTMLElement;
  pips: HTMLElement;
  round: number;
  tileId: number;
  drawn: string;
  seat: SeatLayout;
  width: number;
  height: number;
  bounce: number;
  isHovered: boolean;
  tappedAt: number;
  offbeat: number;
  sinceRipple: number;
}

interface AnswerView {
  id: number;
  seat: SeatLayout;
  isOpen: boolean;
  isGlowing: boolean;
  wobble: number;
  size: number;
  lift: number;
  opacity: number;
}

/** Some questions are answered on the board or with pictures instead. */
function hasAnswers({ mode, stargridSubmode, rocketSubmode, dinoSubmode }: Pick<CoveState, 'mode' | 'stargridSubmode' | 'rocketSubmode' | 'dinoSubmode'>): boolean {
  switch (mode) {
    case MODE.stargrid: return stargridSubmode === 0;
    case MODE.rocket: return rocketSubmode === 0;
    case MODE.dino: return dinoSubmode !== 2;
    default: return mode !== MODE.title && mode !== MODE.home && mode !== MODE.decode && mode !== MODE.story;
  }
}

export class Answers {
  private scene: SceneState;
  private particles: Particles;
  private barnaby: Barnaby;
  private actions: Pick<StageActions, 'tapTile' | 'hover'>;
  private round = -1;
  private answers: AnswerSlot[];

  constructor(
    layer: HTMLElement,
    scene: SceneState,
    { particles, barnaby, actions }: { particles: Particles; barnaby: Barnaby; actions: Pick<StageActions, 'tapTile' | 'hover'> },
  ) {
    this.scene = scene;
    this.particles = particles;
    this.barnaby = barnaby;
    this.actions = actions;
    this.answers = Array.from({ length: MOST_ANSWERS }, (_, slot) => this.addAnswer(layer, slot));
  }

  private addAnswer(layer: HTMLElement, slot: number): AnswerSlot {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 's25-raft';
    element.dataset.testid = `raft-${slot}`;
    element.hidden = true;
    element.innerHTML = `
      <img class="s25-raft-img" alt="" draggable="false">
      <span class="s25-tile-shadow" aria-hidden="true"></span>
      <span class="s25-tile" aria-hidden="true"><span class="s25-tile-face"><span class="s25-tile-glyph"></span></span></span>
      <span class="s25-hunt-pips" aria-hidden="true" hidden></span>`;
    const answer: AnswerSlot = {
      slot,
      element,
      carrier: element.querySelector('.s25-raft-img')!,
      tile: element.querySelector('.s25-tile')!,
      glyph: element.querySelector('.s25-tile-glyph')!,
      pips: element.querySelector('.s25-hunt-pips')!,
      /** The round this answer was last offered in. */
      round: -1,
      tileId: -1,
      drawn: '',
      seat: DEFAULT_SEAT,
      width: 170,
      height: 104,
      bounce: 0,
      isHovered: false,
      tappedAt: 0,
      // Keeps the answers from moving in step.
      offbeat: slot * 1.85 + 0.4,
      sinceRipple: (slot * 0.95) % 2.6,
    };
    element.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      answer.isHovered = true;
      this.actions.hover(slot, `tile ${slot}`);
    });
    element.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'mouse') return;
      answer.isHovered = false;
    });
    element.addEventListener('pointerdown', (event) => {
      if (event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
      event.stopPropagation();
      event.preventDefault();
      answer.tappedAt = performance.now();
      this.tap(answer);
    });
    element.addEventListener('click', (event) => {
      if (event.detail === 0 || !answer.tappedAt || performance.now() - answer.tappedAt > 500) this.tap(answer);
    });
    layer.append(element);
    return answer;
  }

  private tap(answer: AnswerSlot): void {
    const { mode } = this.scene;
    answer.bounce = 1;
    this.particles.splash(answer.seat.x, answer.seat.y + answer.height * 0.22, 9);
    if (mode === MODE.safari) this.barnaby.steerTo(answer.seat.x / this.scene.width, (answer.seat.y / this.scene.height) - 0.165, 3.2);
    else this.barnaby.jump(0.55);
    this.actions.tapTile(answer.slot);
  }

  /** Celebrates a right answer where it stands. */
  tell([kind, a, tileId, isLast]: CoveEvent): void {
    if (kind === EV.huntGood) {
      this.cheer(this.answers[0], 0.4, isLast ? 20 : 10);
    } else if (kind === EV.found || kind === EV.pick) {
      const picked = kind === EV.found ? a : tileId;
      const answer = this.answers.find((other) => !other.element.hidden && other.tileId === picked);
      if (!answer) return;
      const { x, y } = answer.seat;
      this.particles.splash(x, y + answer.height * 0.22, 12);
      this.cheer(answer, 0.55, 14);
      const nx = x / this.scene.width;
      const ny = y / this.scene.height;
      const side = this.barnaby.place.x <= nx ? -0.1 : 0.1;
      this.barnaby.steerTo(clamp(nx + side, 0.22, 0.78), ny - 0.175, 3.2);
    }
  }

  private cheer({ seat, height, slot }: AnswerSlot, rise: number, stars: number): void {
    this.answers[slot].bounce = 1;
    this.particles.star(seat.x, seat.y - height * rise, stars);
  }

  /** How many answer slots are currently active in `round`, so Blood layout can space them. */
  seatCount(cove: Pick<Cove, 'F' | 'layout'>, state: CoveState): number {
    if (state.round !== this.round) {
      this.round = state.round;
      for (const answer of this.answers) answer.round = -1;
    }
    if (!hasAnswers(state)) return 0;
    if (state.mode === MODE.hunt) return 1;
    const isOffered = (at: number): boolean => at === floating || at === flying || at === carried;
    let last = 0;
    for (let slot = 0; slot < MOST_ANSWERS; slot++) {
      const tileState = cove.F[cove.layout.letter + slot * cove.layout.letterStride + LETTER.state];
      if (tileState === floating) this.answers[slot].round = state.round;
      if (isOffered(tileState) || this.answers[slot].round === state.round) last = slot;
    }
    return last + 1;
  }

  update(dt: number, cove: Pick<Cove, 'F' | 'layout'>, state: CoveState): void {
    if (state.round !== this.round) {
      this.round = state.round;
      for (const answer of this.answers) answer.round = -1;
    }
    const views = hasAnswers(state) ? this.readViews(cove, state) : [];
    for (const answer of this.answers) {
      const view = views[answer.slot];
      answer.element.hidden = !view;
      if (view) this.show(answer, view, dt, state);
      else answer.isHovered = false;
    }
  }

  /** What each answer looks like now, or null for the empty ones. */
  private readViews({ F, layout }: Pick<Cove, 'F' | 'layout'>, state: CoveState): (AnswerView | null)[] {
    const tiles = this.answers.map(({ slot }) => {
      const at = layout.letter + slot * layout.letterStride;
      return {
        state: F[at + LETTER.state],
        id: F[at + LETTER.id],
        age: F[at + LETTER.age],
        hint: F[at + LETTER.hint],
        wobble: F[at + LETTER.wobble],
      };
    });
    const seats = this.scene.layout?.seats ?? [];
    if (state.mode === MODE.hunt) {
      return [{ id: state.target, seat: seats[0] ?? DEFAULT_SEAT, isOpen: state.phase === PHASE.play, isGlowing: true, wobble: tiles[0].wobble, size: 1, lift: 0, opacity: 1 }];
    }
    // An answer keeps its seat after it leaves for the board, so the others never move.
    const isOffered = (at: number): boolean => at === floating || at === flying || at === carried;
    return tiles.map((tile, i): AnswerView | null => {
      if (tile.state === floating) this.answers[i].round = state.round;
      const isLeaving = tile.state === diving && this.answers[i].round === state.round;
      if (!isOffered(tile.state) && !isLeaving) return null;
      return {
        id: tile.id,
        seat: seats[i] ?? DEFAULT_SEAT,
        isOpen: tile.state === floating && state.phase === PHASE.play,
        isGlowing: this.answers[i].isHovered || tile.hint > 0.15 || tile.state === flying || tile.state === carried,
        wobble: clamp(tile.wobble, 0, 1),
        ...this.pose(tile, i < 4 ? F[FRAME.choiceDim + i] : 0),
      };
    });
  }

  /** How big, how high, and how clear a tile is while it comes and goes. `lift` is downward. */
  private pose({ state, age }: { state: number; age: number }, dimness: number): { size: number; lift: number; opacity: number } {
    if (state === floating) {
      const t = clamp((age + 0.08) / 0.36, 0, 1);
      const arrived = 1 - (1 - t) ** 3;
      return {
        size: Math.max(0.01, arrived + Math.sin(t * Math.PI) * 0.07),
        lift: (1 - arrived) * 28,
        opacity: clamp(age * 4 + 0.5, 0, 1) * (1 - dimness * 0.48),
      };
    }
    if (state === diving) {
      const t = clamp(age / 0.45, 0, 1);
      return { size: 1 - t * 0.35, lift: t * 36, opacity: Math.max(0, 1 - t * 1.3) };
    }
    if (state === carried) return { size: 1.12, lift: -30 - Math.sin(this.scene.time * 4.5) * 6, opacity: 1 };
    return { size: 1.08, lift: -22, opacity: 1 };
  }

  private show(answer: AnswerSlot, view: AnswerView, dt: number, state: CoveState): void {
    const { width, scale, time, world, shift } = this.scene;
    const carrier = WORLDS[world].carrier;
    if (!carrier) return;
    const { element, tile, offbeat } = answer;
    const { seat, isOpen, wobble } = view;
    if (answer.carrier.getAttribute('src') !== carrier.image) answer.carrier.src = carrier.image;
    this.drawTile(answer, view.id, state);
    element.disabled = !isOpen;
    element.style.pointerEvents = isOpen ? 'auto' : 'none';
    element.style.opacity = view.opacity.toFixed(3);
    tile.classList.toggle('is-glow', view.isGlowing);
    tile.classList.toggle('is-wrong', wobble > 0.08);

    answer.bounce = Math.max(0, answer.bounce - dt * 3.4);
    answer.seat = seat;
    answer.width = seat.width;
    answer.height = seat.carrierHeight || (answer.width / carrier.aspect);
    const isReady = answer.isHovered && isOpen;
    const squash = Math.sin(answer.bounce * Math.PI * 2) * answer.bounce * 0.11;
    const size = view.size * (isReady ? 1.04 : 1);
    const wave = Math.sin(time * carrier.bob.speed + offbeat) * carrier.bob.height;
    const lean = seat.tilt + (world === 'reef' ? Math.cos(time * 1.7 + offbeat) * 2.2 : 0) + Math.sin(wobble * 20) * wobble * 5;
    const x = seat.x + shift.x * 0.65 + Math.sin(wobble * 24) * wobble * 7.5 * scale;
    const y = seat.y + shift.y * 0.5 + (wave + view.lift - (isReady ? 7 : 0)) * scale;
    const { boxWidth, boxHeight, topPad } = hitboxFor(world, width, answer.width, answer.height, view.id, seat.boxHeight);
    setCssVars(element.style, {
      '--carrier-w': `${answer.width.toFixed(1)}px`,
      '--carrier-h': `${answer.height.toFixed(1)}px`,
    });
    element.style.transformOrigin = `50% ${(((topPad + answer.height * 0.62) / boxHeight) * 100).toFixed(1)}%`;
    placeElement(element, {
      x,
      y: y - topPad / 2,
      width: boxWidth,
      height: boxHeight,
      turn: `rotate(${lean.toFixed(2)}deg) scale(${(size * (1 + squash)).toFixed(3)}, ${(size * (1 - squash)).toFixed(3)})`,
    });
    if (world === 'reef') this.makeRipples(answer, x, y, dt, view.opacity);
  }

  private makeRipples(answer: AnswerSlot, x: number, y: number, dt: number, opacity: number): void {
    answer.sinceRipple += dt;
    if (answer.sinceRipple <= 2.35 || opacity <= 0.5) return;
    answer.sinceRipple = Math.random() * 0.45;
    this.particles.ripple(x, y + answer.height * 0.24, { reach: answer.width * 0.84, flatness: 0.3, alpha: 0.46, thickness: 2, speed: 24 });
  }

  /** Draws what is on the tile when it changes. */
  private drawTile(answer: AnswerSlot, id: number, state: CoveState): void {
    const { world } = this.scene;
    const hasDots = Boolean(state.cpaStepdown) || state.effDiff < DIFF.hard;
    const { sound, number, block, heart } = readTile(id);
    const item = number !== undefined && state.mode === MODE.pattern && state.patternKind < 4 ? valleyItem(state.numTheme, number) : null;
    const isHunt = state.mode === MODE.hunt && answer.slot === 0;
    const huntPips = isHunt ? huntPipsMarkup(state.huntMatchMask, state.huntFoundMask) : '';
    const looks = [world, id, item?.name, hasDots, huntPips].join('|');
    if (answer.drawn === looks) return;
    answer.drawn = looks;
    answer.tileId = id;
    answer.pips.hidden = !isHunt;
    if (isHunt) answer.pips.innerHTML = huntPips;

    const { classList } = answer.tile;
    classList.toggle('is-digraph', sound?.length === 2);
    classList.toggle('is-medallion', number !== undefined);
    classList.toggle('is-moon-med', number !== undefined && world === 'moon');
    classList.toggle('is-dino-med', number !== undefined && world === 'dino');
    classList.toggle('is-rod', block !== undefined);
    classList.toggle('is-heart', heart === true);
    const [drawing, label] = heart ? [HEART_SVG, 'Stamp heart']
      : block !== undefined ? [drawBlock(block, hasDots), `Number block ${block}`]
        : item ? [`<span class="s25-valley-ico">${item.svg}<span class="s25-valley-lbl">${item.name}</span></span>`, item.name]
          : number !== undefined ? [numberSvg(number), `Number ${number}`]
            : [soundSvg(sound ?? '', (sound?.length ?? 0) === 2 ? soundInk(sound!) : TILE_INK), `Letter ${sound ?? ''}`];
    answer.glyph.innerHTML = drawing;
    answer.element.setAttribute('aria-label', label);
  }

  drawShadows(context: CanvasRenderingContext2D): void {
    const { world, time, shift } = this.scene;
    for (const answer of this.answers) {
      if (answer.element.hidden) continue;
      const spot = { x: answer.seat.x + shift.x * 0.65, y: answer.seat.y + shift.y * 0.5 + answer.height * 0.38 };
      const radiusX = answer.width * 0.54;
      const radiusY = answer.height * 0.3;
      if (world === 'moon') {
        // Hover pads light up the ground.
        const pulse = 0.78 + 0.22 * Math.sin(time * 3.2 + answer.offbeat);
        drawGlow(context, {
          ...spot,
          radiusX: radiusX * 1.15,
          radiusY: radiusY * 1.265,
          inner: radiusX * 0.1,
          stops: [[0, `rgba(105, 232, 255, ${0.45 * pulse})`], [0.55, `rgba(74, 186, 240, ${0.22 * pulse})`], [1, 'rgba(74, 186, 240, 0)']],
        });
      } else {
        const color = WORLDS[world].carrier?.shadow;
        if (!color) continue;
        drawGlow(context, {
          ...spot, radiusX, radiusY, inner: radiusX * 0.15, stops: [[0, `rgba(${color}, 0.38)`], [0.62, `rgba(${color}, 0.18)`], [1, `rgba(${color}, 0)`]],
        });
      }
    }
  }
}

function hitboxFor(
  world: WorldName,
  viewportWidth: number,
  carrierWidth: number,
  carrierHeight: number,
  id: number,
  minBoxHeight = 0,
): { boxWidth: number; boxHeight: number; topPad: number } {
  const bottom = TILE_BOTTOM[world] ?? 0.41;
  let tileWidth = carrierWidth * (TILE_WIDTH[world] ?? 0.615);
  let tileHeight = tileWidth;
  if (id > 300) {
    const length = id - 300;
    const cols = Math.min(length, 5);
    const rows = length > 5 ? 2 : 1;
    const cube = clamp(viewportWidth * 0.0175, 18, 34);
    const badge = clamp(viewportWidth * 0.017, 18, 33);
    tileWidth = Math.max(carrierWidth * 0.64, cols * cube + (cols - 1) * 3 + 28);
    tileHeight = badge + 5 + rows * cube + (rows - 1) * 3 + 24;
  } else if (id >= 200 && id < 220) {
    tileWidth = carrierWidth * (world === 'city' ? 0.72 : 0.82);
    tileHeight = tileWidth / 1.48;
  }
  const boxHeight = Math.max(minBoxHeight, carrierHeight + 12, bottom * carrierHeight + tileHeight + 14);
  return { boxWidth: Math.max(carrierWidth, tileWidth + 20), boxHeight, topPad: boxHeight - carrierHeight };
}

function drawBlock(length: number, hasDots: boolean): string {
  const dot = hasDots ? `<span class="s25-rod-pip ${length === 10 ? 'on-pale' : ''}"></span>` : '';
  const cubes = `<span class="s25-rod-cube" style="background:${blockColor(length)}">${dot}</span>`.repeat(length);
  return `<span class="s25-rod-badge">${length}</span><span class="s25-rod-bar" style="grid-template-columns: repeat(${Math.min(length, 5)}, auto)">${cubes}</span>`;
}

function huntPipsMarkup(matchMask: number, foundMask: number): string {
  let total = 0;
  let found = 0;
  for (let i = 0; i < 6; i++) {
    if (((matchMask >> i) & 1) === 0) continue;
    total++;
    if (((foundMask >> i) & 1) === 1) found++;
  }
  return Array.from({ length: total }, (_, i) => `<span class="s25-hunt-pip ${i < found ? 'lit' : ''}"></span>`).join('');
}
