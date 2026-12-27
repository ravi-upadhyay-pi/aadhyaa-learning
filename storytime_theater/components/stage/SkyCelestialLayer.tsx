import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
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
  { top: "8%", width: "164px", height: "48px", delay: "-6s", dur: "42s" },
  { top: "17%", width: "210px", height: "58px", delay: "-22s", dur: "56s" },
  { top: "11%", width: "132px", height: "40px", delay: "-34s", dur: "48s" },
  { top: "23%", width: "178px", height: "50px", delay: "-14s", dur: "62s" },
];

const INDOOR_BACKDROPS = new Set(["bg_cozy_kitchen"]);

export function SkyCelestialLayer(props: SkyCelestialLayerProps): JSX.Element {
  const isIndoor = (): boolean => INDOOR_BACKDROPS.has(props.backdrop);
  const sunStyle = (): JSX.CSSProperties =>
    celestialStyle(SUN_ARC[props.timeOfDay], isIndoor() ? 0 : 1);
  const moonStyle = (): JSX.CSSProperties =>
    celestialStyle(MOON_ARC[props.timeOfDay], isIndoor() ? 0 : 1);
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
        style={sunStyle()}
      />
      <div class={styles.moon} style={moonStyle()}>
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
