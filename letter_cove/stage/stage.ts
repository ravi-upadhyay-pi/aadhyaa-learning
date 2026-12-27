/** The painted world behind the page, with Barnaby and the answers in it. */
import { type Cove, type CoveEvent, type CoveState, MODE, type StageLayout, WORLD } from '../shared/bridge.ts';
import { Answers } from './answers.ts';
import { Backdrop } from './backdrop.ts';
import { Barnaby } from './barnaby.ts';
import { Fish } from './fish.ts';
import { approach, clamp, setCssVars } from './motion.ts';
import { Particles } from './particles.ts';
import { Dinos, showBook } from './props.ts';
import { Sanctuary } from './sanctuary.ts';
import { type SceneState, type StageActions, WORLD_NUM, WORLDS, isMenu, worldOf } from './worlds.ts';

const LAYERS = `
  <div class="s25-bg-wrap" aria-hidden="true"><img class="s25-bg" alt="" draggable="false"></div>
  <canvas class="s25-canvas s25-under" aria-hidden="true"></canvas>
  <div class="s25-fish-layer" hidden></div>
  <div class="s25-prop-layer">
    <img class="s25-storybook-prop" alt="" draggable="false" hidden>
    <div class="s25-dinos-row" hidden></div>
  </div>
  <div class="s25-hero-layer">
    <button type="button" class="s25-barnaby" data-testid="help-barnaby" aria-label="Tap Barnaby for help" hidden>
      <span class="s25-barnaby-wave" aria-hidden="true"></span>
      <span class="s25-barnaby-cue" aria-hidden="true">&#128172;</span>
      <span class="s25-barnaby-flip"><img class="s25-barnaby-img" alt="" draggable="false"></span>
    </button>
  </div>
  <div class="s25-rafts-layer" role="group" aria-label="Answers"></div>
  <div class="s25-sanctuary-layer" role="group" aria-label="My Critters" hidden></div>
  <canvas class="s25-canvas s25-over" aria-hidden="true"></canvas>
  <div class="s25-fg-layer" aria-hidden="true" hidden>
    <img class="s25-fg s25-fg-left" alt="" draggable="false">
    <img class="s25-fg s25-fg-right" alt="" draggable="false">
  </div>`;

interface LayoutCache {
  width: number;
  height: number;
  world: number;
  mode: number;
  submode: number;
  seatCount: number;
  areBlocks: boolean;
  layout: StageLayout;
}

export class Stage {
  private container: HTMLElement;
  private scene: SceneState;
  private pointer = { x: 0, y: 0 };
  private view = { x: 0, y: 0 };
  private under: CanvasRenderingContext2D;
  private over: CanvasRenderingContext2D;
  private book: HTMLImageElement;
  private particles: Particles;
  private backdrop: Backdrop;
  barnaby: Barnaby;
  private fish: Fish;
  private answers: Answers;
  private dinos: Dinos;
  private sanctuary: Sanctuary;
  private layoutCache: LayoutCache | null = null;
  ready: Promise<void>;

  constructor(container: HTMLElement, actions: StageActions) {
    this.container = container;
    container.innerHTML = LAYERS;
    const layer = <T extends HTMLElement>(name: string): T => container.querySelector<T>(`.s25-${name}`)!;

    /** What every part of the stage needs to know, in pixels and seconds. */
    this.scene = {
      world: 'reef', mode: 0, isMenu: true, time: 0, width: 0, height: 0, scale: 1,
      /** How far the backdrop has moved to follow the pointer. Things nearer to the front move more. */
      shift: { x: 0, y: 0 },
    };
    this.under = layer<HTMLCanvasElement>('under').getContext('2d')!;
    this.over = layer<HTMLCanvasElement>('over').getContext('2d')!;
    this.book = layer<HTMLImageElement>('storybook-prop');

    this.particles = new Particles(this.scene);
    this.backdrop = new Backdrop(container, this.scene);
    this.barnaby = new Barnaby(layer<HTMLButtonElement>('barnaby'), this.scene, this.particles, () => actions.tapHelpCharacter(0));
    this.fish = new Fish(layer('fish-layer'), this.scene, this.particles, actions);
    this.answers = new Answers(layer('rafts-layer'), this.scene, { particles: this.particles, barnaby: this.barnaby, actions });
    this.dinos = new Dinos(layer('dinos-row'), (group) => actions.tapHelpCharacter(1 + group));
    this.sanctuary = new Sanctuary(layer('sanctuary-layer'), this.scene, { particles: this.particles, actions });

    this.resize();
    addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse') return;
      this.pointer = { x: clamp((event.clientX / this.scene.width) * 2 - 1, -1, 1), y: clamp((event.clientY / this.scene.height) * 2 - 1, -1, 1) };
    }, { passive: true });
    container.addEventListener('pointerdown', ({ clientX, clientY }) => this.tapWater(clientX, clientY, actions));
    /** Resolves once the first backdrop can be shown. */
    this.ready = loadImage(WORLDS.reef.background);
  }

  private resize(): void {
    const width = window.visualViewport?.width || innerWidth;
    const height = window.visualViewport?.height || innerHeight;
    Object.assign(this.scene, { width, height, scale: clamp(Math.min(width / 1280, height / 720), 0.72, 2.4) });
    setCssVars(document.documentElement.style, {
      '--app-vw': `${width}px`,
      '--app-vh': `${height}px`,
    });
    const density = Math.min(devicePixelRatio, 2);
    for (const context of [this.under, this.over]) {
      context.canvas.width = Math.round(width * density);
      context.canvas.height = Math.round(height * density);
      context.setTransform(density, 0, 0, density, 0, 0);
    }
  }

  private tapWater(x: number, y: number, actions: Pick<StageActions, 'tapWater'>): void {
    const { width, height, scale, world } = this.scene;
    if (world !== 'reef' || this.scene.isMenu || y < height * 0.3 || y > height * 0.88) return;
    this.particles.ripple(x, y, { reach: 72 * scale, flatness: 0.35, alpha: 0.65, thickness: 2.5, speed: 68 });
    this.particles.ripple(x, y, { reach: 42 * scale, flatness: 0.35, alpha: 0.48, thickness: 1.8, speed: 48 });
    this.particles.bubble(x, y, 4, 14, 42);
    this.barnaby.steerTo(x / width, y / height - 0.05, 4.2);
    actions.tapWater();
  }

  /** Answers one event of the rules, given as `[kind, a, b, c]`. */
  tell(event: CoveEvent): void {
    this.answers.tell(event);
    this.barnaby.tell(event);
  }

  /** Moves everything by `dt` seconds. `state` is what `readState` returns. */
  update(dt: number, cove: Cove, state: CoveState): void {
    this.scene.time += dt;
    this.enterWorld(cove.U[WORLD.mode]);
    const layout = this.resolveLayout(cove, state);
    this.scene.layout = layout;
    this.followPointer(dt);
    this.syncLayoutVars(layout);
    this.backdrop.update();
    showBook(this.book, this.scene);
    this.dinos.update(state, layout);
    this.sanctuary.update(state);
    this.barnaby.update(dt, cove);
    this.fish.update(dt);
    this.answers.update(dt, cove, state);
    this.particles.update(dt);
    this.draw();
  }

  private resolveLayout(cove: Cove, state: CoveState): StageLayout {
    const width = this.scene.width;
    const height = this.scene.height;
    const world = WORLD_NUM[this.scene.world];
    const mode = state.mode;
    const submode = submodeOf(state);
    const seatCount = this.answers.seatCount(cove, state);
    const areBlocks = state.mode === MODE.rocket;
    const cached = this.layoutCache;
    if (
      cached
      && cached.width === width
      && cached.height === height
      && cached.world === world
      && cached.mode === mode
      && cached.submode === submode
      && cached.seatCount === seatCount
      && cached.areBlocks === areBlocks
    ) {
      return cached.layout;
    }
    const layout = cove.stageLayout(width, height, world, mode, submode, seatCount, areBlocks);
    this.layoutCache = { width, height, world, mode, submode, seatCount, areBlocks, layout };
    return layout;
  }

  private syncLayoutVars({ bubble, board }: StageLayout): void {
    const vars: Record<string, string> = {};
    if (bubble.isShown) {
      vars['--bubble-x'] = `${bubble.x.toFixed(1)}px`;
      vars['--bubble-y'] = `${bubble.y.toFixed(1)}px`;
      vars['--bubble-w'] = `${bubble.width.toFixed(1)}px`;
      vars['--bubble-h'] = `${bubble.height.toFixed(1)}px`;
    }
    if (board.isShown) {
      vars['--board-x'] = `${board.x.toFixed(1)}px`;
      vars['--board-y'] = `${board.y.toFixed(1)}px`;
      vars['--board-top'] = `${(board.y - board.height * 0.5).toFixed(1)}px`;
      vars['--board-w'] = `${board.width.toFixed(1)}px`;
    }
    if (Object.keys(vars).length > 0) setCssVars(document.documentElement.style, vars);
  }

  private enterWorld(mode: number): void {
    const world = worldOf(mode);
    if (world !== this.scene.world) {
      this.particles.clear();
      this.barnaby.enterWorld();
    }
    Object.assign(this.scene, { world, mode, isMenu: isMenu(mode) });
    this.container.dataset.world = world;
  }

  private followPointer(dt: number): void {
    this.view.x = approach(this.view.x, this.pointer.x, 4.5, dt);
    this.view.y = approach(this.view.y, this.pointer.y, 4.5, dt);
    const chase = this.scene.world === 'reef' ? (this.barnaby.place.x - 0.35) * 6.05 : 0;
    this.scene.shift.x = -(this.view.x * 8 + chase);
    this.scene.shift.y = -this.view.y * 4;
  }

  private draw(): void {
    const { width, height, world } = this.scene;
    this.under.clearRect(0, 0, width, height);
    this.backdrop.draw(this.under);
    this.fish.drawShadows(this.under);
    if (world === 'reef') this.particles.drawWakes(this.under);
    this.barnaby.drawShadow(this.under);
    this.answers.drawShadows(this.under);
    if (world === 'reef') this.particles.drawRipples(this.under);

    this.over.clearRect(0, 0, width, height);
    this.particles.drawAbove(this.over);
  }

  /** Where the star for a right answer starts, in pixels. */
  get celebrationPoint(): [number, number] {
    const { x, y, height, isShown } = this.barnaby;
    return isShown ? [x, y - height * 0.2] : [this.scene.width * 0.5, this.scene.height * 0.45];
  }
}

function submodeOf(state: CoveState): number {
  switch (state.mode) {
    case MODE.stargrid: return state.stargridSubmode;
    case MODE.rocket: return state.rocketSubmode;
    case MODE.dino: return state.dinoSubmode;
    case MODE.storyCove: return state.storyCovePhase;
    default: return 0;
  }
}

/** Also resolves when the image cannot be loaded, because the game can be played without it. */
function loadImage(url: string): Promise<void> {
  return new Promise((done) => {
    const image = new Image();
    image.onload = () => done();
    image.onerror = () => done();
    image.src = url;
  });
}
