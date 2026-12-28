import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { Atmosphere } from "../../model/types";
import styles from "./WeatherLayer.module.css";

export interface WeatherLayerProps {
  atmosphere: Atmosphere;
}

interface ParticleSpec {
  left: string;
  top: string;
  delay: string;
  dur: string;
}

interface ParticleRange {
  count: number;
  topMin: number;
  topSpan: number;
  durMin: number;
  durSpan: number;
  delayMax: number;
}

const SUNBEAMS = makeParticles(1, { count: 8, topMin: 12, topSpan: 28, durMin: 5.8, durSpan: 1.8, delayMax: 2.6 });
const PETALS = makeParticles(2, { count: 9, topMin: -14, topSpan: 8, durMin: 6.8, durSpan: 1.8, delayMax: 4.2 });
const RAINDROPS = makeParticles(3, { count: 14, topMin: -18, topSpan: 10, durMin: 1.35, durSpan: 0.35, delayMax: 1.4 });
const FIREFLIES = makeParticles(4, { count: 10, topMin: 20, topSpan: 38, durMin: 4.5, durSpan: 1.4, delayMax: 2.8 });
const STARS = makeParticles(5, { count: 12, topMin: 8, topSpan: 26, durMin: 2.6, durSpan: 1.1, delayMax: 2.4 });

/** Ambient stage atmosphere overlay displaying deterministic sunbeams, petals, rain, fireflies, or stars. */
export function WeatherLayer(props: WeatherLayerProps): JSX.Element {
  return (
    <div
      class={styles.weather}
      data-testid="atmosphere-layer"
      data-atmosphere={props.atmosphere}
      aria-hidden="true"
    >
      <div class={[styles.band, styles.bandSunbeams, { [styles.active]: props.atmosphere === "sunbeams" }]}>
        <div class={styles.sunbeamRays} />
        <For each={SUNBEAMS}>
          {(mote) => <span class={styles.dustMote} style={particleStyle(mote)} />}
        </For>
      </div>
      <div class={[styles.band, styles.bandPetals, { [styles.active]: props.atmosphere === "petals" }]}>
        <For each={PETALS}>
          {(petal, idx) => (
            <span
              class={[styles.petal, idx() % 2 === 1 ? styles.petalPeach : styles.petalRose]}
              style={particleStyle(petal)}
            />
          )}
        </For>
      </div>
      <div class={[styles.band, styles.bandRaindrops, { [styles.active]: props.atmosphere === "raindrops" }]}>
        <For each={RAINDROPS}>
          {(drop) => <span class={styles.raindrop} style={particleStyle(drop)} />}
        </For>
      </div>
      <div class={[styles.band, styles.bandFireflies, { [styles.active]: props.atmosphere === "fireflies" }]}>
        <For each={FIREFLIES}>
          {(fly) => <span class={styles.firefly} style={particleStyle(fly)} />}
        </For>
      </div>
      <div class={[styles.band, styles.bandStars, { [styles.active]: props.atmosphere === "stars" }]}>
        <For each={STARS}>
          {(star) => <span class={styles.nightStar} style={particleStyle(star)} />}
        </For>
      </div>
    </div>
  );
}

function makeParticles(seed: number, range: ParticleRange): ParticleSpec[] {
  return Array.from({ length: range.count }, (_, index) => {
    const hash = (index * 37 + seed * 17) % 100;
    const left = `${8 + Math.round(((index + 0.5) / range.count) * 84 + ((hash % 7) - 3))}%`;
    const top = `${Math.round(range.topMin + (((hash * 13) % 100) / 100) * range.topSpan)}%`;
    const delay = `${((((hash * 29) % 100) / 100) * range.delayMax).toFixed(2)}s`;
    const dur = `${(range.durMin + (((hash * 19) % 100) / 100) * range.durSpan).toFixed(2)}s`;
    return { left, top, delay, dur };
  });
}

function particleStyle(spec: ParticleSpec): JSX.CSSProperties {
  return {
    left: spec.left,
    top: spec.top,
    "animation-delay": spec.delay,
    "animation-duration": spec.dur,
  };
}
