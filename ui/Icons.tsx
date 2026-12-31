/** Hand-crafted inline SVG icons sized for toddler touch controls without external icon font dependencies. */
import { Match, Show, Switch } from "solid-js";
import type { JSX } from "@solidjs/web";
import styles from "./Icons.module.css";

export interface IconProps {
  class?: string;
}

export function HomeIcon(props: IconProps): JSX.Element {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" class={[styles.icon, props.class]}>
      <path d="M8 22L24 8l16 14v18a2 2 0 0 1-2 2H29V29H19v13h-9a2 2 0 0 1-2-2V22z" fill="#fffdf5" stroke="#5b3a22" stroke-width="3.2" stroke-linejoin="round" />
      <path d="M5 23L24 6l19 17" fill="none" stroke="#d94436" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

export function SpeakerIcon(props: IconProps & { muted?: boolean }): JSX.Element {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" class={[styles.icon, props.class]}>
      <path d="M9 19h8l11-9v28l-11-9H9z" fill="#fffdf5" stroke="#5b3a22" stroke-width="3" stroke-linejoin="round" />
      <Show
        when={props.muted}
        fallback={
          <>
            <path d="M33 17a9 9 0 0 1 0 14" fill="none" stroke="#1f9a92" stroke-width="3.6" stroke-linecap="round" />
            <path d="M38 12a16 16 0 0 1 0 24" fill="none" stroke="#1f9a92" stroke-width="3.6" stroke-linecap="round" />
          </>
        }
      >
        <path d="M33 18l9 12m0-12l-9 12" stroke="#d94436" stroke-width="4" stroke-linecap="round" />
      </Show>
    </svg>
  );
}

export function GearIcon(props: IconProps): JSX.Element {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" class={[styles.icon, props.class]}>
      <path d="M21 6h6l1.5 5.2a14 14 0 0 1 3.7 1.5l4.8-2.6 4.2 4.2-2.6 4.8a14 14 0 0 1 1.5 3.7L45 24v6l-5.2 1.5a14 14 0 0 1-1.5 3.7l2.6 4.8-4.2 4.2-4.8-2.6a14 14 0 0 1-3.7 1.5L27 45h-6l-1.5-5.2a14 14 0 0 1-3.7-1.5l-4.8 2.6-4.2-4.2 2.6-4.8a14 14 0 0 1-1.5-3.7L3 30v-6l5.2-1.5a14 14 0 0 1 1.5-3.7l-2.6-4.8 4.2-4.2 4.8 2.6a14 14 0 0 1 3.7-1.5L21 6z" fill="#fffdf5" stroke="#5b3a22" stroke-width="2.8" stroke-linejoin="round" />
      <circle cx="24" cy="25.5" r="6.5" fill="#fbbf24" stroke="#5b3a22" stroke-width="2.8" />
    </svg>
  );
}

export function CloseIcon(props: IconProps): JSX.Element {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" class={[styles.icon, props.class]}>
      <path d="M13 13l22 22M35 13L13 35" fill="none" stroke="currentColor" stroke-width="5.2" stroke-linecap="round" />
    </svg>
  );
}

export function StarIcon(props: IconProps & { filled?: boolean }): JSX.Element {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" class={[styles.fill, props.class]}>
      <path
        d="M24 5l5.9 11.9 13.1 1.9-9.5 9.2 2.2 13L24 34.8 12.3 41l2.2-13L5 18.8l13.1-1.9z"
        fill={props.filled ? "#ffd24c" : "#efe2ca"}
        stroke={props.filled ? "#b57414" : "#b89b78"}
        stroke-width="3"
        stroke-linejoin="round"
      />
      <Show when={props.filled}>
        <circle cx="20" cy="18" r="2.6" fill="#fff9d6" />
      </Show>
    </svg>
  );
}

export function ReplayIcon(props: IconProps): JSX.Element {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" class={[styles.icon, props.class]}>
      <path d="M36 24a12 12 0 1 1-3.5-8.5" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" />
      <path d="M34 8v10H24" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

export function NextIcon(props: IconProps): JSX.Element {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" class={[styles.icon, props.class]}>
      <path d="M12 24h22m-9-11l11 11-11 11" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

export function HeartIcon(props: IconProps): JSX.Element {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" class={[styles.icon, props.class]}>
      <path d="M24 41S8 30 8 18.5A9.5 9.5 0 0 1 24 12a9.5 9.5 0 0 1 16 6.5C40 30 24 41 24 41z" fill="#f43f5e" stroke="#5b3a22" stroke-width="2.8" stroke-linejoin="round" />
      <circle cx="17" cy="18" r="2.5" fill="#ffe4e8" />
    </svg>
  );
}

export function DinoEggIcon(props: IconProps): JSX.Element {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" class={[styles.fill, props.class]}>
      <path d="M24 5c10 0 16 14 16 25a16 16 0 0 1-32 0C8 19 14 5 24 5z" fill="#dff6d8" stroke="#2f6f3e" stroke-width="3" stroke-linejoin="round" />
      <circle cx="18" cy="23" r="3.4" fill="#59b86c" />
      <circle cx="30" cy="19" r="2.6" fill="#59b86c" />
      <circle cx="27" cy="31" r="4" fill="#59b86c" />
      <circle cx="17" cy="34" r="2.2" fill="#8bd697" />
    </svg>
  );
}

export function CrankWheelSvg(props: IconProps): JSX.Element {
  return (
    <svg viewBox="0 0 140 140" aria-hidden="true" class={[styles.fill, props.class]}>
      <g fill="#c9955f" stroke="#6f4623" stroke-width="4.5" stroke-linejoin="round">
        <circle cx="70" cy="70" r="46" />
        <rect x="61" y="10" width="18" height="16" rx="5" />
        <rect x="61" y="114" width="18" height="16" rx="5" />
        <rect x="10" y="61" width="16" height="18" rx="5" />
        <rect x="114" y="61" width="16" height="18" rx="5" />
        <rect x="23" y="23" width="16" height="16" rx="4" transform="rotate(45 31 31)" />
        <rect x="101" y="23" width="16" height="16" rx="4" transform="rotate(45 109 31)" />
        <rect x="23" y="101" width="16" height="16" rx="4" transform="rotate(45 31 109)" />
        <rect x="101" y="101" width="16" height="16" rx="4" transform="rotate(45 109 109)" />
      </g>
      <circle cx="70" cy="70" r="34" fill="#f3d6ad" stroke="#7c4f28" stroke-width="3.5" stroke-dasharray="7 5" />
      <path d="M52 58a22 22 0 1 1 2 28" fill="none" stroke="#d94436" stroke-width="6.5" stroke-linecap="round" />
      <path d="M48 44l-4 17 17-3" fill="none" stroke="#d94436" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="70" cy="70" r="11" fill="#8b5a2b" stroke="#fffdf5" stroke-width="3" />
    </svg>
  );
}

/** Renders illustrated story choice badges, falling back to a friendly smile for unrecognized badge IDs. */
export function ChoiceBadgeSvg(props: IconProps & { name: string }): JSX.Element {
  return (
    <Switch
      fallback={
        <svg viewBox="0 0 64 64" aria-hidden="true" class={[styles.fill, props.class]}>
          <circle cx="32" cy="32" r="28" fill="#b49be8" stroke="#fffdf5" stroke-width="4" />
          <circle cx="23" cy="28" r="3.5" fill="#463569" />
          <circle cx="41" cy="28" r="3.5" fill="#463569" />
          <path d="M22 41c4-3 7 3 10 0s6 3 10 0" fill="none" stroke="#463569" stroke-width="4" stroke-linecap="round" />
        </svg>
      }
    >
      <Match when={props.name === "badge_good"}>
        <svg viewBox="0 0 64 64" aria-hidden="true" class={[styles.fill, props.class]}>
          <circle cx="32" cy="32" r="28" fill="#46b978" stroke="#fffdf5" stroke-width="4" />
          <path d="M19 33l9 9 18-19" fill="none" stroke="#fffdf5" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </Match>
      <Match when={props.name === "badge_not_good"}>
        <svg viewBox="0 0 64 64" aria-hidden="true" class={[styles.fill, props.class]}>
          <circle cx="32" cy="32" r="28" fill="#f09c38" stroke="#fffdf5" stroke-width="4" />
          <path d="M22 36v-13a3 3 0 0 1 6 0v7m0-11a3 3 0 0 1 6 0v11m0-9a3 3 0 0 1 6 0v10m0-6a3 3 0 0 1 6 0v10c0 8-5 13-13 13h-3c-6 0-11-4-11-11v-5a3 3 0 0 1 3-3z" fill="#fffdf5" stroke="#8a4b08" stroke-width="2.4" stroke-linejoin="round" />
        </svg>
      </Match>
      <Match when={props.name === "badge_heart_safe"}>
        <svg viewBox="0 0 64 64" aria-hidden="true" class={[styles.fill, props.class]}>
          <circle cx="32" cy="32" r="28" fill="#ff748b" stroke="#fffdf5" stroke-width="4" />
          <path d="M32 47C21 39 16 32 16 25a9 9 0 0 1 16-5.5A9 9 0 0 1 48 25c0 7-5 14-16 22z" fill="#fffdf5" />
        </svg>
      </Match>
      <Match when={props.name === "badge_grumpy_cloud"}>
        <svg viewBox="0 0 64 64" aria-hidden="true" class={[styles.fill, props.class]}>
          <circle cx="32" cy="32" r="28" fill="#7c8ea6" stroke="#fffdf5" stroke-width="4" />
          <path d="M20 41h25a8 8 0 0 0 1-15.9A11 11 0 0 0 25 22a9 9 0 0 0-5 19z" fill="#e6eef7" stroke="#42536a" stroke-width="2.5" />
          <path d="M28 45l-3 7m11-7l-3 7" stroke="#b9d6f2" stroke-width="3.2" stroke-linecap="round" />
        </svg>
      </Match>
      <Match when={props.name === "emo_happy"}>
        <svg viewBox="0 0 64 64" aria-hidden="true" class={[styles.fill, props.class]}>
          <circle cx="32" cy="32" r="28" fill="#ffd44f" stroke="#fffdf5" stroke-width="4" />
          <circle cx="23" cy="27" r="3.6" fill="#5b3a22" />
          <circle cx="41" cy="27" r="3.6" fill="#5b3a22" />
          <path d="M21 37c3 7 19 7 22 0" fill="none" stroke="#5b3a22" stroke-width="4.2" stroke-linecap="round" />
        </svg>
      </Match>
      <Match when={props.name === "emo_sad"}>
        <svg viewBox="0 0 64 64" aria-hidden="true" class={[styles.fill, props.class]}>
          <circle cx="32" cy="32" r="28" fill="#7bb8e8" stroke="#fffdf5" stroke-width="4" />
          <circle cx="23" cy="28" r="3.5" fill="#3a4c63" />
          <circle cx="41" cy="28" r="3.5" fill="#3a4c63" />
          <path d="M22 43c4-6 16-6 20 0" fill="none" stroke="#3a4c63" stroke-width="4" stroke-linecap="round" />
          <path d="M44 33c2 3 2 6 0 6s-2-3 0-6z" fill="#e5f6ff" />
        </svg>
      </Match>
    </Switch>
  );
}
