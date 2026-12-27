/** Captain Barnaby, who cheers for the child. At sea he also steers his submarine. */
import { type Cove, type CoveEvent, EV, FRAME, type LayoutRect, MODE } from '../shared/bridge.ts';
import { approach, clamp, drawGlow, placeElement } from './motion.ts';
import { type Particles, drawRing } from './particles.ts';
import { type HeroSpec, type SceneState, heroFor } from './worlds.ts';

const WATER = { left: 0.16, right: 0.84, top: 0.3, bottom: 0.62 };
const DROOPING = 2;
const HAPPY_EVENTS = new Set<number>([
  EV.anchor, EV.word, EV.hatch, EV.decodeGood, EV.heartGood, EV.numGood, EV.patternGood, EV.storyCoveGood,
]);
const SAD_EVENTS = new Set<number>([EV.other, EV.huntWrong, EV.crateFlip, EV.rodBounce, EV.seesawHint]);

export class Barnaby {
  private element: HTMLButtonElement;
  private sprite: HTMLElement;
  private image: HTMLImageElement;
  private scene: SceneState;
  private particles: Particles;
  private onTap: () => void;
  private tappedAt = 0;
  private hero: HeroSpec | null = null;
  private heroBox: LayoutRect | null = null;
  place = { x: 0.3, y: 0.438 };
  private snapToHome = true;
  private speed = { x: 0, y: 0 };
  private goal = { x: 0.3, y: 0.438 };
  /** Seconds left before he swims home. */
  private errand = 0;
  /** 1 when he looks right, and -1 when he looks left. */
  private facing = 1;
  private turned = 1;
  private hop = 0;
  private wiggle = 0;
  private sinceWake = 0;
  private sincePuff = 0;
  width = 314;
  height = 224;
  /** The middle of his picture, in pixels. */
  x = 384;
  y = 342;
  private tilt = 0;

  constructor(element: HTMLButtonElement, scene: SceneState, particles: Particles, onTap: () => void = () => {}) {
    this.element = element;
    this.sprite = element.querySelector('.s25-barnaby-flip')!;
    this.image = element.querySelector('.s25-barnaby-img')!;
    this.scene = scene;
    this.particles = particles;
    this.onTap = onTap;

    element.addEventListener('pointerdown', (event) => {
      if (event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return;
      event.stopPropagation();
      event.preventDefault();
      this.tappedAt = performance.now();
      this.tap();
    });
    element.addEventListener('click', (event) => {
      if (event.detail === 0 || !this.tappedAt || performance.now() - this.tappedAt > 500) this.tap();
    });
  }

  private tap(): void {
    if (!this.isShown) return;
    this.hop = Math.max(this.hop, 0.95);
    this.particles.star(this.x, this.y - this.height * 0.25, 10);
    if (this.scene.world === 'reef') {
      this.particles.bubble(this.x, this.y + this.height * 0.15, 6, 40, 50);
    }
    this.puffSteam({ radius: 22, vy: -60, alpha: 0.8 });
    this.onTap();
    this.element.blur();
  }

  setTalking(isTalking: boolean): void {
    this.element.classList.toggle('is-talking', Boolean(isTalking) && this.isShown);
  }

  get isShown(): boolean {
    return this.hero !== null;
  }

  enterWorld(): void {
    this.errand = 0;
    this.facing = 1;
    this.turned = 1;
    this.snapToHome = true;
  }

  /** Sends him to a place at sea. He comes back after a while. */
  steerTo(x: number, y: number, seconds: number): void {
    const { world, mode } = this.scene;
    if (world !== 'reef') return;
    const isHunt = mode === MODE.hunt;
    this.goal = { x: clamp(x, 0.2, 0.8), y: clamp(y, isHunt ? 0.33 : 0.37, isHunt ? 0.44 : 0.58) };
    this.errand = seconds;
    const distance = this.goal.x - this.place.x;
    if (Math.abs(distance) > 0.03) this.facing = Math.sign(distance);
    this.particles.bubble(this.x - this.facing * this.width * 0.42, this.y + this.height * 0.14, 5, 16, 38);
  }

  jump(height: number): void {
    this.hop = Math.max(this.hop, height);
  }

  /** Answers what happened in the game. */
  tell([kind, , isRight, isLast]: CoveEvent): void {
    if (HAPPY_EVENTS.has(kind) || (kind === EV.unlockPage && isRight === 1)) this.celebrate();
    else if (SAD_EVENTS.has(kind)) this.wiggle = 1;
    else if (kind === EV.found || kind === EV.pick) {
      this.hop = 0.85;
      this.puffSteam({ radius: 22, vy: -64, alpha: 0.78 });
    } else if (kind === EV.dock || kind === EV.waveSweep) {
      this.jump(0.65);
      this.puffSteam({ radius: 20, vy: -58, alpha: 0.72 });
    } else if (kind === EV.huntGood) {
      this.hop = isLast ? 1 : 0.72;
      this.particles.star(this.x, this.y - this.height * 0.32, isLast ? 16 : 8);
    }
  }

  private celebrate(): void {
    this.hop = 1;
    this.particles.star(this.x, this.y - this.height * 0.3, 20);
    if (this.scene.world === 'reef') {
      this.particles.bubble(this.x, this.y + this.height * 0.25, 10, 80, 72);
      this.particles.ripple(this.x, this.y + this.height * 0.34, {
        reach: 130 * this.scene.scale, flatness: 0.3, alpha: 0.72, thickness: 3, speed: 92,
      });
    }
    for (let i = 0; i < 3; i++) this.puffSteam({ radius: 18 + i * 5, vx: -18 - i * 10, vy: -55 - i * 15, alpha: 0.75 });
  }

  /** In the city he drives a steam train. */
  private puffSteam(puff: { radius?: number; vx?: number; vy?: number; alpha?: number; lasts?: number }): void {
    if (this.scene.world === 'city') this.particles.puff(this.x + this.width * 0.26, this.y - this.height * 0.34, puff);
  }

  update(dt: number, { F }: Pick<Cove, 'F'>): void {
    const { scene } = this;
    const layoutHero = scene.layout?.hero ?? null;
    this.hero = scene.isMenu || !layoutHero?.isShown ? null : heroFor(scene.world);
    this.heroBox = layoutHero;
    this.element.hidden = !this.isShown;
    if (!this.isShown || !layoutHero) {
      this.element.classList.remove('is-beckon', 'is-talking');
      return;
    }
    const isIntro = scene.mode !== MODE.home && F[FRAME.phaseT] < 2.2;
    const isIdle = scene.mode !== MODE.home && F[FRAME.idle] >= 8.0;
    this.element.classList.toggle('is-beckon', isIntro || isIdle);
    if (this.image.getAttribute('src') !== this.hero!.image) this.image.src = this.hero!.image;

    const home: [number, number] = [layoutHero.x / scene.width, layoutHero.y / scene.height];
    if (this.snapToHome) {
      this.place = { x: home[0], y: home[1] };
      this.speed = { x: 0, y: 0 };
      this.snapToHome = false;
    }

    if (scene.world === 'reef') this.swim(dt, home);
    else this.stand(dt, home);

    this.turned = approach(this.turned, this.facing, 9, dt);
    this.hop = Math.max(0, this.hop - dt * 1.6);
    this.wiggle = Math.max(0, this.wiggle - dt * 2);
    if (F[FRAME.bearPose] === DROOPING && F[FRAME.bearPoseT] < 0.25 && this.wiggle < 0.2) this.wiggle = 0.9;
    this.draw();
    this.leaveTrail(dt);
  }

  private swim(dt: number, [x, y]: [number, number]): void {
    const { time, mode } = this.scene;
    const isBusy = this.errand > 0;
    if (isBusy) {
      this.errand = Math.max(0, this.errand - dt);
    } else {
      const drift = mode === MODE.hunt ? [0.016, 0.008] : [0.025, 0.012];
      this.goal = { x: x + Math.sin(time * 0.36) * drift[0], y: y + Math.sin(time * 0.72 + 0.6) * drift[1] };
      this.facing = 1;
    }
    const [pull, drag] = this.errand > 0 ? [5.2, 3.8] : [2.2, 2.9];
    for (const axis of ['x', 'y'] as const) {
      this.speed[axis] += ((this.goal[axis] - this.place[axis]) * pull - this.speed[axis] * drag) * dt;
    }
    this.place.x = clamp(this.place.x + this.speed.x * dt, WATER.left, WATER.right);
    this.place.y = clamp(this.place.y + this.speed.y * dt, WATER.top, WATER.bottom);
    if (this.errand > 0 && Math.abs(this.speed.x) > 0.015) this.facing = Math.sign(this.speed.x);
  }

  private stand(dt: number, [x, y]: [number, number]): void {
    this.place = { x: approach(this.place.x, x, 8, dt), y: approach(this.place.y, y, 8, dt) };
    this.speed = { x: 0, y: 0 };
    this.facing = 1;
  }

  private draw(): void {
    if (!this.hero || !this.heroBox) return;
    const { width, height, scale, time, shift } = this.scene;
    const { bob, rock } = this.hero;
    this.width = this.heroBox.width;
    this.height = this.heroBox.height;
    const rise = Math.sin(this.hop * Math.PI) * 26 - Math.sin(time * bob.speed) * bob.height;
    const squash = Math.sin(this.hop * Math.PI * 2) * 0.055;
    this.x = this.place.x * width + shift.x * 0.45;
    this.y = this.place.y * height + shift.y * 0.35 - rise * scale;
    this.tilt = Math.sin(time * rock.speed + rock.start) * rock.degrees
      + clamp(this.speed.x * 22, -7.5, 7.5) * this.facing
      + Math.sin(this.wiggle * Math.PI * 5) * this.wiggle * 5.8;
    placeElement(this.element, {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      turn: `rotate(${this.tilt.toFixed(2)}deg) scale(${(1 + squash).toFixed(3)}, ${(1 - squash).toFixed(3)})`,
    });
    this.sprite.style.transform = `scaleX(${this.turned.toFixed(3)})`;
  }

  /** A wake at sea, and steam from the train and the volcano. */
  private leaveTrail(dt: number): void {
    const { world, width, height, shift } = this.scene;
    if (world === 'reef') {
      const speed = Math.hypot(this.speed.x, this.speed.y);
      this.sinceWake += dt * (1.2 + speed * 14);
      if (this.sinceWake <= 0.22) return;
      this.sinceWake = 0;
      const [x, y] = [this.x - this.facing * this.width * 0.44, this.y + this.height * 0.26];
      this.particles.wake(x, y, (11 + speed * 42) * (this.width / 314));
      if (speed > 0.05) this.particles.bubble(x, y - 4, 1, 10, 26);
      return;
    }
    this.sincePuff += dt;
    if (world === 'city' && this.sincePuff > 0.72) {
      this.sincePuff = 0;
      this.particles.puff(this.x + this.width * 0.24, this.y - this.height * 0.36, {
        radius: 13, vx: -16, vy: -42, alpha: 0.58, lasts: 1.45,
      });
    } else if (world === 'dino' && this.sincePuff > 1.1) {
      this.sincePuff = 0;
      this.particles.puff(width * 0.39 + shift.x * 0.6, height * 0.14 + shift.y * 0.5, {
        radius: 18, vx: 12, vy: -22, alpha: 0.3, lasts: 2.4,
      });
    }
  }

  // ---- on the canvas under him --------------------------------------------------

  drawShadow(context: CanvasRenderingContext2D): void {
    if (!this.isShown || !this.hero) return;
    const { height, shift, world } = this.scene;
    const { color, drop } = this.hero.shadow;
    const closeness = clamp(1 - Math.sin(this.hop * Math.PI) * 0.28, 0.65, 1);
    const x = this.x + this.facing * this.width * 0.04;
    const y = this.place.y * height + shift.y * 0.35 + this.height * drop;
    const radiusX = this.width * 0.45 * closeness;
    drawGlow(context, {
      x,
      y,
      radiusX,
      radiusY: this.height * 0.14 * closeness,
      inner: radiusX * 0.12,
      stops: [[0, `rgba(${color}, ${0.4 * closeness})`], [0.58, `rgba(${color}, ${0.2 * closeness})`], [1, `rgba(${color}, 0)`]],
    });
    if (world === 'reef') this.drawFoam(context, x, y, closeness);
  }

  private drawFoam(context: CanvasRenderingContext2D, x: number, y: number, closeness: number): void {
    const { time, scale } = this.scene;
    const pulse = (time * 0.42) % 1;
    const ring = this.width * (0.43 + pulse * 0.18);
    drawRing(context, x, y - 2, ring, ring * 0.25, `rgba(255, 255, 255, ${(1 - pulse) * 0.34 * closeness})`, 1.8 * scale);

    context.save();
    context.translate(this.x, this.y);
    context.rotate((this.tilt * Math.PI) / 180);
    context.scale(this.turned, 1);
    context.globalAlpha = clamp(1 - Math.sin(this.hop * Math.PI) * 1.4, 0, 1);
    drawGlow(context, {
      x: this.width * 0.14,
      y: this.height * 0.42,
      radiusX: this.width * 0.4,
      radiusY: this.width * 0.104,
      inner: this.width * 0.04,
      stops: [[0, 'rgba(255, 255, 255, 0.56)'], [0.55, 'rgba(232, 252, 255, 0.28)'], [1, 'rgba(220, 250, 255, 0)']],
    });
    context.restore();
  }
}
