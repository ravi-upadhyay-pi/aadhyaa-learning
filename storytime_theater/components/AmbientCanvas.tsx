import { createEffect, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { AtmosphereId, HotspotReaction } from "../model/types";

export type BurstTrigger = (xPct: number, yPct: number, reaction: HotspotReaction) => void;

export interface AmbientCanvasProps {
  sceneId: string;
  atmosphere: AtmosphereId;
  paused: boolean;
  onBindBurst?: (trigger: BurstTrigger | null) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  color: string;
}

interface BurstItem {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  kind: "dot" | "ring";
  color: string;
}

interface AtmosphereSpec {
  count: number;
  vx: [number, number];
  vy: [number, number];
  size: [number, number];
  alpha: [number, number];
  colors: readonly string[];
  shape: "rain" | "petal" | "dot";
  twinkle: boolean;
  sway: boolean;
}

const ATMOSPHERES: Record<AtmosphereId, AtmosphereSpec> = {
  rain_ripples: {
    count: 48,
    vx: [-38, -38],
    vy: [220, 360],
    size: [1.5, 4.7],
    alpha: [0.28, 0.73],
    colors: ["rgba(218, 240, 255, 0.55)"],
    shape: "rain",
    twinkle: false,
    sway: false,
  },
  sunbreak_motes: {
    count: 28,
    vx: [-7, 7],
    vy: [-22, -8],
    size: [1.5, 4.7],
    alpha: [0.28, 0.73],
    colors: ["rgba(255, 250, 232, 0.72)"],
    shape: "dot",
    twinkle: true,
    sway: true,
  },
  paper_breeze: {
    count: 22,
    vx: [24, 52],
    vy: [-22, -8],
    size: [1.5, 4.7],
    alpha: [0.28, 0.73],
    colors: ["rgba(255, 250, 232, 0.72)"],
    shape: "petal",
    twinkle: true,
    sway: true,
  },
  sunset_petals: {
    count: 26,
    vx: [-7, 7],
    vy: [18, 38],
    size: [1.5, 4.7],
    alpha: [0.28, 0.73],
    colors: ["#ffcf9e", "#ffd9b5"],
    shape: "petal",
    twinkle: true,
    sway: true,
  },
  gold_fireflies: {
    count: 24,
    vx: [-7, 7],
    vy: [-22, -8],
    size: [1.5, 4.7],
    alpha: [0.28, 0.73],
    colors: ["#ffe394"],
    shape: "dot",
    twinkle: true,
    sway: true,
  },
  stardust_swirl: {
    count: 38,
    vx: [-7, 7],
    vy: [-22, -8],
    size: [1.5, 4.7],
    alpha: [0.28, 0.73],
    colors: ["#ffe394"],
    shape: "dot",
    twinkle: true,
    sway: true,
  },
  flour_motes: {
    count: 30,
    vx: [-7, 7],
    vy: [-22, -8],
    size: [1.5, 4.7],
    alpha: [0.28, 0.73],
    colors: ["rgba(255, 246, 224, 0.65)"],
    shape: "dot",
    twinkle: true,
    sway: true,
  },
  fairy_bokeh: {
    count: 18,
    vx: [-7, 7],
    vy: [-22, -8],
    size: [8, 26],
    alpha: [0.08, 0.2],
    colors: ["#ffcf7c"],
    shape: "dot",
    twinkle: true,
    sway: true,
  },
};

const BURST_COLORS: Record<HotspotReaction, string> = {
  water_ripple: "#b8f1ff",
  paper_rustle: "#fff3cf",
  wind_gust: "#e8f8ff",
  star_chime: "#ffe28a",
  dough_bounce: "#ffd99a",
  glow_pulse: "#ffea9f",
  steam_curl: "#fff8ee",
  petal_burst: "#ffc478",
  bird_flutter: "#ffffff",
};

/** Single DPR-capped ambient atmosphere and hotspot burst canvas halted when paused, hidden, or reduced-motion. */
export function AmbientCanvas(props: AmbientCanvasProps): JSX.Element {
  let canvasRef: HTMLCanvasElement | undefined;
  let resetForScene: (() => void) | null = null;
  let syncLoopState: (() => void) | null = null;
  createEffect(
    () => [props.sceneId, props.atmosphere] as const,
    () => resetForScene?.(),
  );
  createEffect(
    () => props.paused,
    () => syncLoopState?.(),
  );
  onSettled(() => {
    const canvas = canvasRef;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 1;
    let height = 1;
    let rafId = 0;
    let running = false;
    let lastTs = 0;
    let particles: Particle[] = [];
    const bursts: BurstItem[] = [];
    const shouldRun = (): boolean => !props.paused && !document.hidden && !reducedMotion;
    const clearCanvas = (): void => {
      ctx.clearRect(0, 0, width, height);
    };
    const resize = (): void => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = seedParticles(props.atmosphere, width, height);
      clearCanvas();
    };
    const stopLoop = (): void => {
      if (!running) return;
      running = false;
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      lastTs = 0;
    };
    const frame = (ts: number): void => {
      if (!shouldRun()) {
        stopLoop();
        return;
      }
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      clearCanvas();
      drawParticles(ctx, props.atmosphere, particles, width, height, dt, ts / 1000);
      drawBursts(ctx, bursts, dt);
      rafId = window.requestAnimationFrame(frame);
    };
    const startLoop = (): void => {
      if (running || !shouldRun()) return;
      running = true;
      lastTs = 0;
      rafId = window.requestAnimationFrame(frame);
    };
    const syncLoop = (): void => {
      if (shouldRun()) startLoop();
      else stopLoop();
    };
    const resetScene = (): void => {
      bursts.length = 0;
      particles = seedParticles(props.atmosphere, width, height);
      clearCanvas();
    };
    const triggerBurst: BurstTrigger = (xPct, yPct, reaction) => {
      if (!shouldRun()) return;
      const cx = (xPct / 100) * width;
      const cy = (yPct / 100) * height;
      const color = BURST_COLORS[reaction];
      bursts.push({ x: cx, y: cy, vx: 0, vy: 0, life: 0, maxLife: 0.65, size: 12, kind: "ring", color });
      const count = reaction === "water_ripple" ? 8 : 12;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const speed = 38 + Math.random() * 72;
        bursts.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (reaction === "steam_curl" ? 42 : 12),
          life: 0,
          maxLife: 0.55 + Math.random() * 0.35,
          size: reaction === "steam_curl" ? 4 + Math.random() * 5 : 2 + Math.random() * 3.5,
          kind: "dot",
          color,
        });
      }
    };
    resetForScene = resetScene;
    syncLoopState = syncLoop;
    props.onBindBurst?.(triggerBurst);
    resize();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", syncLoop);
    syncLoop();
    return () => {
      resetForScene = null;
      syncLoopState = null;
      props.onBindBurst?.(null);
      ro?.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", syncLoop);
      stopLoop();
    };
  });
  return (
    <canvas
      ref={(el) => (canvasRef = el)}
      class="ambient-canvas"
      data-testid="ambient-canvas"
      data-scene-id={props.sceneId}
      data-atmosphere={props.atmosphere}
      data-paused={props.paused ? "true" : "false"}
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: "0",
        width: "100%",
        height: "100%",
        "pointer-events": "none",
        "z-index": "12",
      }}
    />
  );
}

function randomIn([min, max]: readonly [number, number]): number {
  return min === max ? min : min + Math.random() * (max - min);
}

function seedParticles(atmosphere: AtmosphereId, width: number, height: number): Particle[] {
  const spec = ATMOSPHERES[atmosphere];
  return Array.from({ length: spec.count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: randomIn(spec.vx),
    vy: randomIn(spec.vy),
    size: randomIn(spec.size),
    alpha: randomIn(spec.alpha),
    phase: Math.random() * Math.PI * 2,
    color: spec.colors[Math.floor(Math.random() * spec.colors.length)],
  }));
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  atmosphere: AtmosphereId,
  particles: Particle[],
  width: number,
  height: number,
  dt: number,
  timeSec: number,
): void {
  const spec = ATMOSPHERES[atmosphere];
  for (const particle of particles) {
    particle.x += particle.vx * dt + (spec.sway ? Math.sin(timeSec + particle.phase) * 8 * dt : 0);
    particle.y += particle.vy * dt;
    if (particle.x > width + 24) particle.x = -16;
    if (particle.x < -24) particle.x = width + 16;
    if (particle.y > height + 24) particle.y = -16;
    if (particle.y < -24) particle.y = height + 16;
    ctx.globalAlpha = particle.alpha * (spec.twinkle ? 0.6 + 0.4 * Math.sin(timeSec * 2.1 + particle.phase) : 1);
    if (spec.shape === "rain") {
      ctx.strokeStyle = particle.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(particle.x, particle.y);
      ctx.lineTo(particle.x + particle.vx * 0.04, particle.y + particle.vy * 0.04);
      ctx.stroke();
    } else if (spec.shape === "petal") {
      ctx.fillStyle = particle.color;
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(timeSec * 0.8 + particle.phase);
      ctx.fillRect(-particle.size, -particle.size * 0.45, particle.size * 2, particle.size * 0.9);
      ctx.restore();
    } else {
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawBursts(ctx: CanvasRenderingContext2D, bursts: BurstItem[], dt: number): void {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const burst = bursts[i];
    burst.life += dt;
    if (burst.life >= burst.maxLife) {
      bursts.splice(i, 1);
      continue;
    }
    const progress = burst.life / burst.maxLife;
    ctx.globalAlpha = Math.max(0, 1 - progress);
    if (burst.kind === "ring") {
      ctx.strokeStyle = burst.color;
      ctx.lineWidth = 2.6 * (1 - progress * 0.5);
      ctx.beginPath();
      ctx.arc(burst.x, burst.y, burst.size + progress * 44, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      burst.x += burst.vx * dt;
      burst.y += burst.vy * dt;
      ctx.fillStyle = burst.color;
      ctx.beginPath();
      ctx.arc(burst.x, burst.y, burst.size * (1 - progress * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
