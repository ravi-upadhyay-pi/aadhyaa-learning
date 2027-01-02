import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { StageEffect } from "../model/types";
import styles from "./StageEffects.module.css";

export interface StageEffectsProps {
  effects: readonly StageEffect[];
  paused: boolean;
}

const SPARKLE_POS = [
  { x: 18, y: 24, d: 0 },
  { x: 34, y: 18, d: 0.4 },
  { x: 52, y: 28, d: 0.8 },
  { x: 68, y: 20, d: 0.2 },
  { x: 82, y: 30, d: 0.6 },
  { x: 26, y: 46, d: 1.0 },
  { x: 74, y: 44, d: 1.2 },
];

const PETAL_POS = [
  { x: 12, d: 0, dur: 4.8 },
  { x: 28, d: 0.9, dur: 5.4 },
  { x: 46, d: 0.3, dur: 4.4 },
  { x: 64, d: 1.4, dur: 5.1 },
  { x: 80, d: 0.6, dur: 4.7 },
  { x: 92, d: 1.8, dur: 5.6 },
];

const HEART_POS = [
  { x: 36, y: 44, d: 0 },
  { x: 50, y: 36, d: 0.45 },
  { x: 64, y: 42, d: 0.9 },
];

const CONFETTI_COLORS = ["#fde047", "#fb7185", "#38bdf8", "#4ade80", "#fb923c", "#c084fc"];

/** Lightweight GPU-composited visual effect overlays layered behind/around stage actors. */
export function StageEffects(props: StageEffectsProps): JSX.Element {
  const has = (effect: StageEffect): boolean => props.effects.includes(effect);
  return (
    <div
      class={styles.effects}
      data-paused={props.paused ? "true" : "false"}
      data-testid="stage-effects"
      aria-hidden="true"
    >
      <Show when={has("sunbeams")}>
        <div class={styles.sunbeams} />
      </Show>
      <Show when={has("divine-aura")}>
        <div class={styles.divineAura} />
      </Show>
      <Show when={has("clouds")}>
        <div class={[styles.cloud, styles.cloudA]} />
        <div class={[styles.cloud, styles.cloudB]} />
      </Show>
      <Show when={has("warning-cloud")}>
        <div class={styles.warningCloud} />
      </Show>
      <Show when={has("arrow-trail")}>
        <div class={styles.arrowTrail} />
      </Show>
      <Show when={has("sparkles")}>
        <For each={SPARKLE_POS}>
          {(p) => (
            <span
              class={styles.sparkle}
              style={{ left: `${p.x}%`, top: `${p.y}%`, "animation-delay": `${p.d}s` }}
            >
              ✦
            </span>
          )}
        </For>
      </Show>
      <Show when={has("stars")}>
        <For each={SPARKLE_POS}>
          {(p, i) => (
            <span
              class={styles.star}
              style={{
                left: `${(p.x + 7) % 92}%`,
                top: `${8 + (i() % 3) * 9}%`,
                "animation-delay": `${p.d * 1.1}s`,
              }}
            >
              ★
            </span>
          )}
        </For>
      </Show>
      <Show when={has("petals")}>
        <For each={PETAL_POS}>
          {(p) => (
            <span
              class={styles.petal}
              style={{
                left: `${p.x}%`,
                "animation-delay": `${p.d}s`,
                "animation-duration": `${p.dur}s`,
              }}
            />
          )}
        </For>
      </Show>
      <Show when={has("hearts")}>
        <For each={HEART_POS}>
          {(p) => (
            <span
              class={styles.heart}
              style={{ left: `${p.x}%`, top: `${p.y}%`, "animation-delay": `${p.d}s` }}
            >
              ♥
            </span>
          )}
        </For>
      </Show>
      <Show when={has("confetti")}>
        <For each={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]}>
          {(i) => (
            <span
              class={styles.confetti}
              style={{
                left: `${6 + i * 8}%`,
                background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                "animation-delay": `${(i % 5) * 0.35}s`,
                "animation-duration": `${2.8 + (i % 3) * 0.7}s`,
              }}
            />
          )}
        </For>
      </Show>
    </div>
  );
}
