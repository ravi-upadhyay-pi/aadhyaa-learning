import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import { isIndoorBackdrop } from "../../model/stageDiff";
import type { CloudMood, TimeOfDay } from "../../model/types";
import styles from "./SkyCelestialLayer.module.css";

export interface SkyCelestialLayerProps {
  backdrop: string;
  timeOfDay: TimeOfDay;
  clouds: CloudMood;
}

interface CelestialPose {
  left: string;
  top: string;
  opacity: number;
  scale: number;
}

interface CloudSpec {
  top: string;
  width: string;
  height: string;
  delay: string;
  dur: string;
}

const TIMES_OF_DAY: readonly TimeOfDay[] = [
  "sunrise",
  "morning",
  "afternoon",
  "sunset",
  "twilight",
  "night",
];

const WASH_CLASS: Record<TimeOfDay, string> = {
  sunrise: styles.washSunrise,
  morning: styles.washMorning,
  afternoon: styles.washAfternoon,
  sunset: styles.washSunset,
  twilight: styles.washTwilight,
  night: styles.washNight,
};

const SUN_ARC: Record<TimeOfDay, CelestialPose> = {
  sunrise: { left: "16%", top: "30%", opacity: 0.92, scale: 1.08 },
  morning: { left: "26%", top: "14%", opacity: 0.96, scale: 1 },
  afternoon: { left: "54%", top: "10%", opacity: 0.96, scale: 1.04 },
  sunset: { left: "80%", top: "30%", opacity: 0.96, scale: 1.2 },
  twilight: { left: "88%", top: "48%", opacity: 0.16, scale: 0.9 },
  night: { left: "92%", top: "64%", opacity: 0, scale: 0.8 },
};

const MOON_ARC: Record<TimeOfDay, CelestialPose> = {
  sunrise: { left: "84%", top: "48%", opacity: 0, scale: 0.85 },
  morning: { left: "88%", top: "56%", opacity: 0, scale: 0.85 },
  afternoon: { left: "14%", top: "56%", opacity: 0, scale: 0.85 },
  sunset: { left: "18%", top: "34%", opacity: 0.24, scale: 0.92 },
  twilight: { left: "24%", top: "16%", opacity: 0.9, scale: 1 },
  night: { left: "76%", top: "14%", opacity: 1, scale: 1.08 },
};

const CLOUD_SPECS: readonly CloudSpec[] = [
  { top: "5%", width: "260px", height: "84px", delay: "-6s", dur: "46s" },
  { top: "14%", width: "320px", height: "102px", delay: "-22s", dur: "58s" },
  { top: "8%", width: "230px", height: "74px", delay: "-34s", dur: "52s" },
  { top: "20%", width: "285px", height: "90px", delay: "-14s", dur: "64s" },
];

// Suppress CSS celestial orbs on backdrops whose artwork already paints a sun or moon.
const PAINTED_SUN_BACKDROPS = new Set([
  "bg_hillside",
  "bg_rainy_garden",
  "bg_park",
  "bg_twilight_hill",
]);
const PAINTED_MOON_BACKDROPS = new Set(["bg_starry_camp", "bg_twilight_hill"]);

/** Animated sky dome rendering time-of-day gradient washes, sun/moon arcs, and drifting clouds. */
export function SkyCelestialLayer(props: SkyCelestialLayerProps): JSX.Element {
  const isIndoor = (): boolean => isIndoorBackdrop(props.backdrop);
  const sunAllowed = (): boolean => !isIndoor() && !PAINTED_SUN_BACKDROPS.has(props.backdrop);
  const moonAllowed = (): boolean => !isIndoor() && !PAINTED_MOON_BACKDROPS.has(props.backdrop);
  const sunStyle = (): JSX.CSSProperties =>
    celestialStyle(SUN_ARC[props.timeOfDay], sunAllowed() ? 1 : 0);
  const moonStyle = (): JSX.CSSProperties =>
    celestialStyle(MOON_ARC[props.timeOfDay], moonAllowed() ? 1 : 0);
  const warmClouds = (): boolean =>
    props.clouds === "fluffy" &&
    (props.timeOfDay === "sunrise" || props.timeOfDay === "sunset");
  return (
    <div
      class={styles.sky}
      data-testid="sky-layer"
      data-time-of-day={props.timeOfDay}
      data-clouds={props.clouds}
      aria-hidden="true"
    >
      <For each={TIMES_OF_DAY}>
        {(tod) => (
          <div
            class={[styles.wash, WASH_CLASS[tod], { [styles.washActive]: props.timeOfDay === tod }]}
          />
        )}
      </For>
      <div
        class={[styles.sun, { [styles.sunSunset]: props.timeOfDay === "sunset" || props.timeOfDay === "sunrise" }]}
        data-testid="sky-sun"
        style={sunStyle()}
      />
      <div class={styles.moon} data-testid="sky-moon" style={moonStyle()}>
        <svg viewBox="0 0 64 64" class={styles.moonSvg}>
          <path
            d="M41 9C27.2 11.4 17 23.4 17 37.8c0 12.2 7.5 22.7 18.2 27.1C20.4 64 8.5 51.8 8.5 36.8 8.5 21.1 21.3 8.5 37 8.5c1.4 0 2.7.2 4 .5Z"
            fill="#fff8d6"
          />
        </svg>
      </div>
      <div
        class={[
          styles.clouds,
          {
            [styles.cloudsVisible]: !isIndoor() && props.clouds !== "none",
            [styles.cloudsRain]: props.clouds === "rain",
            [styles.cloudsWarm]: warmClouds(),
          },
        ]}
      >
        <For each={CLOUD_SPECS}>
          {(cloud) => (
            <span
              class={styles.cloud}
              style={{
                top: cloud.top,
                width: cloud.width,
                height: cloud.height,
                "animation-delay": cloud.delay,
                "animation-duration": cloud.dur,
              }}
            />
          )}
        </For>
      </div>
    </div>
  );
}

function celestialStyle(pose: CelestialPose, multiplier: number): JSX.CSSProperties {
  return {
    left: pose.left,
    top: pose.top,
    opacity: pose.opacity * multiplier,
    transform: `translate(-50%, -50%) scale(${pose.scale})`,
  };
}
