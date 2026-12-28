import { createEffect } from "solid-js";
import type { JSX } from "@solidjs/web";
import { useTimedFlag } from "./hooks";
import { TapSparkles } from "./TapSparkles";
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

const PLACEMENT_CLASS: Record<AvatarPlacement, string> = {
  "corner-free": styles.cornerFree,
  "corner-framed": styles.cornerFramed,
  header: styles.header,
};

/** Tappable Barnaby companion button that triggers a hop animation and sparkle burst on tap or `hopSeq` change. */
export function HelperAvatar(props: HelperAvatarProps): JSX.Element {
  const [hopping, triggerHop] = useTimedFlag(600);
  const isVisible = () => props.visible ?? true;
  createEffect(
    () => props.hopSeq ?? 0,
    (seq, prev) => {
      if (prev !== undefined && seq !== prev) triggerHop();
    },
  );
  const handleTap = (): void => {
    triggerHop();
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
      <TapSparkles active={hopping()} />
    </button>
  );
}
