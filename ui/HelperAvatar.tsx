import { For, Show, createEffect, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import styles from "./HelperAvatar.module.css";

export type AvatarPlacement = "corner-free" | "corner-framed" | "header";

export interface HelperAvatarProps {
  src: string;
  label: string;
  onTap: () => void;
  placement?: AvatarPlacement;
  visible?: boolean;
  speaking?: boolean;
  hopSeq?: number;
  testId?: string;
}

const SPARKLE_ANGLES = [-48, -16, 18, 48] as const;

const PLACEMENT_CLASS: Record<AvatarPlacement, string> = {
  "corner-free": styles.cornerFree,
  "corner-framed": styles.cornerFramed,
  header: styles.header,
};

export function HelperAvatar(props: HelperAvatarProps): JSX.Element {
  const [tapSeq, setTapSeq] = createSignal(0);
  const [hopping, setHopping] = createSignal(false);
  const isVisible = () => props.visible ?? true;
  createEffect(
    () => (props.hopSeq ?? 0) + tapSeq(),
    (seq, prev) => {
      if (prev === undefined || seq === prev) return;
      setHopping(true);
      const id = window.setTimeout(() => setHopping(false), 600);
      return () => window.clearTimeout(id);
    },
  );
  const handleTap = (): void => {
    setTapSeq((count) => count + 1);
    props.onTap();
  };
  return (
    <button
      type="button"
      class={[
        styles.avatar,
        PLACEMENT_CLASS[props.placement ?? "corner-free"],
        {
          [styles.visible]: isVisible(),
          [styles.speaking]: Boolean(props.speaking),
          [styles.hopping]: hopping(),
        },
      ]}
      aria-label={props.label}
      data-testid={props.testId}
      data-hopping={hopping() ? "true" : undefined}
      data-visible={isVisible() ? "true" : "false"}
      onClick={handleTap}
    >
      <span class={styles.frameClip}>
        <img class={styles.art} src={props.src} alt="" draggable="false" />
      </span>
      <Show when={hopping()}>
        <span class={styles.sparkBurst} aria-hidden="true">
          <For each={SPARKLE_ANGLES}>
            {(deg) => <span class={styles.sparkle} style={{ "--spark-angle": `${deg}deg` }} />}
          </For>
        </span>
      </Show>
    </button>
  );
}
