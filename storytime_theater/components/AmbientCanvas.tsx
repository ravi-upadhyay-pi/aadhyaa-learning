import { onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { AtmosphereId, HotspotReaction } from "../model/types";

export type BurstTrigger = (xPct: number, yPct: number, reaction: HotspotReaction) => void;

export interface AmbientCanvasProps {
  atmosphere: AtmosphereId;
  paused: boolean;
  onBindBurst?: (trigger: BurstTrigger) => void;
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

const ATMOSPHERE_COUNTS: Record<AtmosphereId, number> = {
  rain_ripples: 48,
  sunbreak_motes: 28,
  paper_breeze: 22,
  sunset_petals: 26,
  gold_fireflies: 24,
  stardust_swirl: 38,
  flour_motes: 30,
  fairy_bokeh: 18,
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

/** Single DPR-capped ambient atmosphere and hotspot burst canvas paused when hidden or reduced-motion. */
export function AmbientCanvas(props: AmbientCanvasProps): JSX.Element {
  let canvasRef: HTMLCanvasElement | undefined;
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
    let lastTs = 0;
    let currentAtmo: AtmosphereId = props.atmosphere;
    let particles: Particle[] = [];
    const bursts: BurstItem[] = [];
    const resize = (): void => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = seedParticles(currentAtmo, width, height);
    };
    const triggerBurst: BurstTrigger = (xPct, yPct, reaction) => {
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
    props.onBindBurst?.(triggerBurst);
    const frame = (ts: number): void => {
      rafId = window.requestAnimationFrame(frame);
      if (props.paused || document.hidden || reducedMotion) {
        lastTs = ts;
        return;
      }
      if (currentAtmo !== props.atmosphere) {
        currentAtmo = props.atmosphere;
        particles = seedParticles(currentAtmo, width, height);
      }
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      ctx.clearRect(0, 0, width, height);
      drawParticles(ctx, currentAtmo, particles, width, height, dt, ts / 1000);
      drawBursts(ctx, bursts, dt);
    };
    resize();
    window.addEventListener("resize", resize);
    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(rafId);
    };
  });
  return (
    <canvas
      ref={(el) => (canvasRef = el)}
      class="ambient-canvas"
      data-testid="ambient-canvas"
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

function seedParticles(atmosphere: AtmosphereId, width: number, height: number): Particle[] {
  const count = ATMOSPHERE_COUNTS[atmosphere];
  return Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: atmosphere === "paper_breeze" ? 24 + Math.random() * 28 : atmosphere === "rain_ripples" ? -38 : (Math.random() - 0.5) * 14,
    vy: atmosphere === "rain_ripples" ? 220 + Math.random() * 140 : atmosphere === "sunset_petals" ? 18 + Math.random() * 20 : -8 - Math.random() * 14,
    size: atmosphere === "fairy_bokeh" ? 8 + Math.random() * 18 : 1.5 + Math.random() * 3.2,
    alpha: atmosphere === "fairy_bokeh" ? 0.08 + Math.random() * 0.12 : 0.28 + Math.random() * 0.45,
    phase: Math.random() * Math.PI * 2,
    color: pickParticleColor(atmosphere),
  }));
}

function pickParticleColor(atmosphere: AtmosphereId): string {
  if (atmosphere === "rain_ripples") return "rgba(218, 240, 255, 0.55)";
  if (atmosphere === "sunset_petals") return Math.random() > 0.5 ? "#ffcf9e" : "#ffd9b5";
  if (atmosphere === "gold_fireflies" || atmosphere === "stardust_swirl") return "#ffe394";
  if (atmosphere === "flour_motes") return "rgba(255, 246, 224, 0.65)";
  if (atmosphere === "fairy_bokeh") return "#ffcf7c";
  return "rgba(255, 250, 232, 0.72)";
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
  for (const p of particles) {
    p.x += p.vx * dt + (atmosphere === "rain_ripples" ? 0 : Math.sin(timeSec + p.phase) * 8 * dt);
    p.y += p.vy * dt;
    if (p.x > width + 24) p.x = -16;
    if (p.x < -24) p.x = width + 16;
    if (p.y > height + 24) p.y = -16;
    if (p.y < -24) p.y = height + 16;
    const twinkle = 0.6 + 0.4 * Math.sin(timeSec * 2.1 + p.phase);
    ctx.globalAlpha = p.alpha * (atmosphere === "rain_ripples" ? 1 : twinkle);
    if (atmosphere === "rain_ripples") {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.vx * 0.04, p.y + p.vy * 0.04);
      ctx.stroke();
    } else if (atmosphere === "paper_breeze" || atmosphere === "sunset_petals") {
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(timeSec * 0.8 + p.phase);
      ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
      ctx.restore();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawBursts(ctx: CanvasRenderingContext2D, bursts: BurstItem[], dt: number): void {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.life += dt;
    if (b.life >= b.maxLife) {
      bursts.splice(i, 1);
      continue;
    }
    const progress = b.life / b.maxLife;
    ctx.globalAlpha = Math.max(0, 1 - progress);
    if (b.kind === "ring") {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.6 * (1 - progress * 0.5);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size + progress * 44, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size * (1 - progress * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
