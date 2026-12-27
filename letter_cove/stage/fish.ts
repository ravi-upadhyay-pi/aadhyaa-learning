/** The clownfish in the reef. They dart away when tapped. */
import { approach, clamp, drawGlow, placeElement } from './motion.ts';
import type { Particles } from './particles.ts';
import { FISH_IMAGE, type SceneState, type StageActions } from './worlds.ts';

const ASPECT = 256 / 165;
interface FishSpec {
  home: { x: number; y: number };
  reach: { x: number; y: number };
  speed: number;
  start: number;
  width: number;
  facing: number;
  dart: number;
}

const FISH_SPECS: readonly FishSpec[] = [
  { home: { x: 0.172, y: 0.695 }, reach: { x: 0.032, y: 0.022 }, speed: 0.48, start: 0.4, width: 0.049, facing: 1, dart: -0.3 },
  { home: { x: 0.848, y: 0.752 }, reach: { x: 0.034, y: 0.02 }, speed: 0.42, start: 2.65, width: 0.052, facing: -1, dart: -0.25 },
  { home: { x: 0.132, y: 0.562 }, reach: { x: 0.024, y: 0.015 }, speed: 0.36, start: 4.5, width: 0.031, facing: 1, dart: -0.2 },
];

interface FishActor extends FishSpec {
  x: number;
  y: number;
  dartLeft: number;
  dartWay: number;
  facing: number;
  element: HTMLButtonElement;
}

export class Fish {
  private layer: HTMLElement;
  private scene: SceneState;
  private particles: Particles;
  private fish: FishActor[];
  private onTap: (i: number) => void;

  constructor(layer: HTMLElement, scene: SceneState, particles: Particles, actions: Pick<StageActions, 'tapFish'>) {
    this.layer = layer;
    this.scene = scene;
    this.particles = particles;
    this.fish = FISH_SPECS.map((fish, i) => ({
      ...fish, x: fish.home.x, y: fish.home.y, dartLeft: 0, dartWay: 1, element: this.addButton(i),
    }));
    this.onTap = (i) => actions.tapFish(i);
  }

  private addButton(i: number): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 's25-fish';
    button.dataset.testid = `reef-fish-${i}`;
    button.setAttribute('aria-label', 'Playful clownfish');
    button.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
      this.startle(this.fish[i]);
      this.onTap(i);
    });
    this.layer.append(button);
    return button;
  }

  private startle(fish: FishActor): void {
    const { width, height, scale } = this.scene;
    const [x, y] = [fish.x * width, fish.y * height];
    fish.dartLeft = 0.85;
    fish.dartWay = fish.facing >= 0 ? 1 : -1;
    this.particles.bubble(x, y, 7, 18, 56);
    this.particles.ripple(x, y + 10, { reach: 42 * scale, alpha: 0.45, speed: 52 });
  }

  update(dt: number): void {
    const { isMenu, world, time, width, height, shift } = this.scene;
    this.layer.hidden = isMenu || world !== 'reef';
    if (this.layer.hidden) return;
    for (const fish of this.fish) {
      if (!fish.element.firstChild) fish.element.innerHTML = `<img src="${FISH_IMAGE}" alt="" draggable="false">`;
      const swim = time * fish.speed + fish.start;
      fish.dartLeft = Math.max(0, fish.dartLeft - dt * 1.45);
      const dart = Math.sin(fish.dartLeft * Math.PI);
      const before = fish.x;
      fish.x = approach(fish.x, fish.home.x + Math.sin(swim) * fish.reach.x + fish.dartWay * dart * 0.055, 6, dt);
      fish.y = approach(fish.y, fish.home.y + Math.sin(swim * 2) * fish.reach.y + fish.dart * dart * 0.032, 6, dt);
      const speed = (fish.x - before) / dt;
      if (Math.abs(speed) > 0.002) fish.facing = approach(fish.facing, Math.sign(speed), 8, dt);

      const size = this.widthOf(fish);
      const wag = Math.sin(time * 5.2 + fish.start) * 3.5 + Math.sin(fish.dartLeft * 24) * 9;
      placeElement(fish.element, {
        x: fish.x * width + shift.x * 0.85,
        y: fish.y * height + shift.y * 0.65,
        width: size,
        height: size / ASPECT,
        turn: `scaleX(${fish.facing >= 0 ? 1 : -1}) rotate(${wag.toFixed(2)}deg)`,
      });
    }
  }

  private widthOf(fish: FishActor): number {
    const { width, height } = this.scene;
    return clamp(Math.min(width, height * 1.78) * fish.width, 30, 148);
  }

  drawShadows(context: CanvasRenderingContext2D): void {
    if (this.layer.hidden) return;
    const { width, height, shift } = this.scene;
    for (const fish of this.fish) {
      const size = this.widthOf(fish);
      drawGlow(context, {
        x: fish.x * width + shift.x * 0.85,
        y: fish.y * height + shift.y * 0.65 + size * 0.42,
        radiusX: size * 0.48,
        radiusY: size * 0.16,
        inner: 2,
        stops: [[0, 'rgba(10, 62, 78, 0.24)'], [1, 'rgba(10, 62, 78, 0)']],
      });
    }
  }
}
