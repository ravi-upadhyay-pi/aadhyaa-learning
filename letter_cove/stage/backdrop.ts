/** The painted world behind everything, and the light that moves on it. */
import { drawTwinkle } from './motion.ts';
import { CORAL_IMAGES, type SceneState, WORLDS } from './worlds.ts';

/** Spreads points evenly but not in rows. */
const scatter = <T>(count: number, point: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => point(i));
const GLINTS = scatter(24, (i) => ({
  x: 0.14 + ((i * 0.371) % 0.72), y: 0.39 + ((i * 0.213) % 0.44), start: i * 1.13, speed: 1.2 + (i % 5) * 0.35, size: 2.2 + (i % 4) * 1.1,
}));
const SKY_STARS = scatter(32, (i) => ({
  x: 0.04 + ((i * 0.293) % 0.92), y: 0.04 + ((i * 0.173) % 0.34), start: i * 0.91, speed: 1.4 + (i % 4) * 0.45, size: 2 + (i % 3) * 1.2,
}));

export class Backdrop {
  private scene: SceneState;
  private image: HTMLImageElement;
  private corals: HTMLElement;
  private hasHover: boolean;

  constructor(container: HTMLElement, scene: SceneState) {
    this.scene = scene;
    this.image = container.querySelector('.s25-bg')!;
    this.corals = container.querySelector('.s25-fg-layer')!;
    this.hasHover = typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
  }

  update(): void {
    const { world, isMenu, time, shift } = this.scene;
    const { background } = WORLDS[world];
    if (this.image.getAttribute('src') !== background) this.image.src = background;
    const baseZoom = this.hasHover ? 1.028 : 1.003;
    const breath = baseZoom + 0.002 * Math.sin(time * 0.42);
    this.image.style.transform = `translate3d(${shift.x.toFixed(2)}px, ${shift.y.toFixed(2)}px, 0) scale(${breath.toFixed(4)})`;

    this.corals.hidden = isMenu || world !== 'reef';
    if (this.corals.hidden) return;
    Array.from(this.corals.children).forEach((child, i) => {
      const coral = child as HTMLImageElement;
      if (!coral.getAttribute('src')) coral.src = CORAL_IMAGES[i];
      const sway = Math.sin(time * 0.85 + i * 1.4) * 1.1;
      coral.style.transform = `translate3d(${(shift.x * 1.8).toFixed(2)}px, ${(shift.y * 1.35).toFixed(2)}px, 0) rotate(${sway.toFixed(2)}deg)`;
    });
  }

  draw(context: CanvasRenderingContext2D): void {
    if (this.scene.world === 'reef') this.drawWater(context);
    if (this.scene.world === 'moon') this.drawStars(context);
  }

  private drawWater(context: CanvasRenderingContext2D): void {
    const { width, height, scale, time, shift } = this.scene;
    for (let row = 0; row < 5; row++) {
      context.strokeStyle = `rgba(220, 255, 252, ${0.07 + 0.03 * Math.sin(time * 1.1 + row * 1.4)})`;
      context.lineWidth = (2 + row * 0.35) * scale;
      context.beginPath();
      for (let x = width * 0.14; x <= width * 0.86; x += 28) {
        const wave = Math.sin(x * 0.016 + time * 1.35 + row * 2.1) * 5.5 + Math.cos(x * 0.009 - time * 0.9 + row) * 3;
        context.lineTo(x, height * (0.41 + row * 0.088) + wave);
      }
      context.stroke();
    }
    for (const { x, y, start, speed, size } of GLINTS) {
      const light = (0.5 + 0.5 * Math.sin(time * speed + start)) ** 4;
      if (light < 0.15) continue;
      const radius = size * scale * (0.7 + light * 0.9);
      drawTwinkle(context, x * width + Math.sin(time * 0.8 + start) * 7 + shift.x * 0.4, y * height + shift.y * 0.3, {
        radiusX: radius * 2.2, radiusY: radius * 1.5, color: `rgba(255, 254, 240, ${light * 0.52})`,
      });
    }
  }

  private drawStars(context: CanvasRenderingContext2D): void {
    const { width, height, scale, time, shift } = this.scene;
    for (const { x, y, start, speed, size } of SKY_STARS) {
      const light = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * speed + start)) ** 3;
      const radius = size * scale * (0.75 + light * 0.65) * 1.8;
      drawTwinkle(context, x * width + shift.x * 0.25, y * height + shift.y * 0.2, {
        radiusX: radius, radiusY: radius, color: `rgba(232, 248, 255, ${light * 0.72})`,
      });
    }
  }
}
