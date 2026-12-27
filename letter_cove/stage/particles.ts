/** Short-lived things: ripples, bubbles, splashes, steam, and stars. */
import { clamp } from './motion.ts';
import type { SceneState } from './worlds.ts';

const STAR_COLORS = ['#FFD84A', '#FFF1A6', '#FFB830', '#FFE678', '#7CEAE2'];
const MOST = { ripples: 49, wakes: 37, puffs: 45, bubbles: 91, drops: 81, stars: 97 } as const;
const around = (value: number, spread: number): number => value + (Math.random() - 0.5) * spread;

interface Ripple {
  age: number; x: number; y: number; start: number; reach: number;
  flatness: number; alpha: number; thickness: number; speed: number; lasts: number;
}
interface Wake { age: number; x: number; y: number; size: number; lasts: number; }
interface Puff { age: number; x: number; y: number; vx: number; vy: number; radius: number; alpha: number; lasts: number; }
interface Bubble { age: number; x: number; y: number; vx: number; vy: number; radius: number; lasts: number; }
interface Drop { age: number; x: number; y: number; vx: number; vy: number; radius: number; lasts: number; }
interface Star { age: number; x: number; y: number; vx: number; vy: number; turn: number; spin: number; size: number; lasts: number; color: string; }

export class Particles {
  private scene: SceneState;
  private ripples: Ripple[] = [];
  private wakes: Wake[] = [];
  private puffs: Puff[] = [];
  private bubbles: Bubble[] = [];
  private drops: Drop[] = [];
  private stars: Star[] = [];

  constructor(scene: SceneState) {
    this.scene = scene;
  }

  clear(): void {
    this.ripples = [];
    this.wakes = [];
    this.puffs = [];
    this.bubbles = [];
    this.drops = [];
    this.stars = [];
  }

  private push<T extends { age: number }>(list: T[], limit: number, particle: Omit<T, 'age'>): void {
    if (list.length >= limit) list.shift();
    list.push({ age: 0, ...particle } as T);
  }

  // ---- making them --------------------------------------------------------------

  /** A ring that spreads on the water until it reaches `reach` pixels. */
  ripple(x: number, y: number, { reach = 64, flatness = 0.34, alpha = 0.56, thickness = 2.4, speed = 46 } = {}): void {
    const { scale } = this.scene;
    const start = 10 * scale;
    this.push(this.ripples, MOST.ripples, {
      x, y, start, reach, flatness, alpha, thickness: thickness * scale, speed: speed * scale, lasts: (reach - start) / (speed * scale),
    });
  }

  wake(x: number, y: number, size: number): void {
    this.push(this.wakes, MOST.wakes, { x, y, size, lasts: 1.35 + Math.random() * 0.45 });
  }

  bubble(x: number, y: number, count: number, spread: number, speed: number): void {
    const { scale } = this.scene;
    for (let i = 0; i < count; i++) {
      this.push(this.bubbles, MOST.bubbles, {
        x: around(x, spread * scale),
        y: around(y, spread * 0.45 * scale),
        vx: around(0, 32 * scale),
        vy: -(speed * scale * (0.65 + Math.random() * 0.7)),
        radius: (3 + Math.random() * 5.2) * scale,
        lasts: 0.7 + Math.random() * 0.65,
      });
    }
  }

  puff(x: number, y: number, { radius = 14, vx = -14, vy = -38, alpha = 0.62, lasts = 1.4 } = {}): void {
    const { scale } = this.scene;
    this.push(this.puffs, MOST.puffs, {
      x, y, vx: around(vx * scale, 12 * scale), vy: vy * scale * (0.85 + Math.random() * 0.3), radius: radius * scale, alpha, lasts,
    });
  }

  star(x: number, y: number, count: number): void {
    const { scale } = this.scene;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.45;
      const speed = (75 + Math.random() * 165) * scale;
      this.push(this.stars, MOST.stars, {
        x: around(x, 32 * scale),
        y: around(y, 24 * scale),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 55 * scale,
        turn: Math.random() * Math.PI * 2,
        spin: around(0, 7),
        size: (7 + Math.random() * 8) * scale,
        lasts: 0.85 + Math.random() * 0.6,
        color: STAR_COLORS[i % STAR_COLORS.length],
      });
    }
  }

  /** What a tapped answer does: a splash at sea, and stars on land. */
  splash(x: number, y: number, count: number): void {
    const { scale, world } = this.scene;
    if (world !== 'reef') {
      this.star(x, y - 16 * scale, Math.max(6, Math.round(count * 0.6)));
      return;
    }
    this.ripple(x, y, { reach: 88 * scale, alpha: 0.72, thickness: 2.8, speed: 78 });
    this.ripple(x, y, { reach: 56 * scale, alpha: 0.55, thickness: 2, speed: 54 });
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * (0.18 + Math.random() * 0.64);
      const speed = (85 + Math.random() * 125) * scale;
      this.push(this.drops, MOST.drops, {
        x: around(x, 28 * scale),
        y: y - 4 * scale,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35 * scale,
        radius: (2.5 + Math.random() * 3.4) * scale,
        lasts: 0.45 + Math.random() * 0.32,
      });
    }
    this.bubble(x, y - 6 * scale, Math.ceil(count * 0.5), 34, 62);
  }

  // ---- moving them --------------------------------------------------------------

  update(dt: number): void {
    const { scale, time } = this.scene;
    const advance = <T extends { age: number; lasts: number }>(list: T[]): T[] => {
      for (const item of list) item.age += dt;
      return list.filter(({ age, lasts }) => age < lasts);
    };
    this.ripples = advance(this.ripples);
    this.wakes = advance(this.wakes);
    this.puffs = advance(this.puffs);
    this.bubbles = advance(this.bubbles);
    this.drops = advance(this.drops);
    this.stars = advance(this.stars);

    const drift = (particle: { x: number; y: number; vx: number; vy: number }): void => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    };
    for (const puff of this.puffs) {
      drift(puff);
      puff.radius += 16 * scale * dt;
    }
    this.bubbles.forEach((bubble, i) => {
      drift(bubble);
      bubble.x += Math.sin(time * 7 + i) * 14 * dt;
      bubble.vx *= Math.exp(-dt * 2.5);
    });
    for (const drop of this.drops) {
      drift(drop);
      drop.vy += 420 * scale * dt;
    }
    for (const star of this.stars) {
      drift(star);
      star.vy += 210 * scale * dt;
      star.vx *= Math.exp(-dt * 1.4);
      star.turn += star.spin * dt;
    }
  }

  // ---- drawing them -------------------------------------------------------------

  drawWakes(context: CanvasRenderingContext2D): void {
    for (const { x, y, size, age, lasts } of this.wakes) {
      const k = age / lasts;
      const radius = size * (1 + k * 2.1);
      drawRing(context, x, y, radius, radius * 0.34, `rgba(242, 253, 255, ${(1 - k) * 0.4})`, Math.max(1, 2.4 * this.scene.scale * (1 - k)));
    }
  }

  drawRipples(context: CanvasRenderingContext2D): void {
    for (const { x, y, start, speed, age, reach, flatness, alpha, thickness } of this.ripples) {
      const radius = start + speed * age;
      const k = radius / reach;
      const color = `rgba(255, 255, 255, ${alpha * (1 - k) * (1 - k * 0.4)})`;
      drawRing(context, x, y, radius, radius * flatness, color, Math.max(0.8, thickness * (1 - k * 0.5)));
    }
  }

  /** Draws what flies in front of the answers. */
  drawAbove(context: CanvasRenderingContext2D): void {
    for (const { x, y, radius, alpha, age, lasts } of this.puffs) {
      const k = age / lasts;
      const gradient = context.createRadialGradient(x, y, radius * 0.15, x, y, radius);
      gradient.addColorStop(0, `rgba(255, 252, 245, ${alpha * (1 - k) * Math.min(1, k / 0.18)})`);
      gradient.addColorStop(1, 'rgba(255, 252, 245, 0)');
      fillCircle(context, x, y, radius, gradient);
    }
    for (const { x, y, radius, age, lasts } of this.drops) {
      const k = age / lasts;
      fillCircle(context, x, y, radius * (1 - k * 0.35), `rgba(232, 252, 255, ${(1 - k) * 0.85})`);
    }
    for (const { x, y, radius, age, lasts } of this.bubbles) {
      const alpha = (1 - age / lasts) * 0.78;
      fillCircle(context, x, y, radius, `rgba(218, 252, 255, ${alpha * 0.38})`);
      drawRing(context, x, y, radius, radius, `rgba(255, 255, 255, ${alpha})`, 1.4 * this.scene.scale);
    }
    for (const { x, y, size, turn, color, age, lasts } of this.stars) {
      const k = age / lasts;
      const alpha = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      drawStar(context, x, y, { radius: size * (0.7 + 0.45 * Math.sin(k * Math.PI)), turn, color, alpha: clamp(alpha, 0, 1) });
    }
  }
}

function fillCircle(context: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string | CanvasGradient): void {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

export function drawRing(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  color: string,
  thickness: number,
): void {
  context.strokeStyle = color;
  context.lineWidth = thickness;
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  context.stroke();
}

function drawStar(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  { radius, turn, color, alpha }: { radius: number; turn: number; color: string; alpha: number },
): void {
  context.save();
  context.translate(x, y);
  context.rotate(turn);
  context.globalAlpha = alpha;
  context.beginPath();
  for (let i = 0; i < 10; i++) {
    const length = i % 2 === 0 ? radius : radius * 0.45;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    context.lineTo(Math.cos(angle) * length, Math.sin(angle) * length);
  }
  context.closePath();
  context.fillStyle = color;
  context.fill();
  context.lineWidth = 1.4;
  context.strokeStyle = 'rgba(180, 108, 14, 0.85)';
  context.stroke();
  context.restore();
}
