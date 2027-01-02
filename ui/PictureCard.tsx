import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import styles from "./PictureCard.module.css";

export interface PictureCardProps {
  src: string;
  alt?: string;
  fit?: "contain" | "cover";
  aspect?: "square" | "landscape";
  accent?: string;
  caption?: string;
  onClick?: () => void;
  "aria-label"?: string;
  testId?: string;
  overlay?: JSX.Element;
  class?: string;
}

/** Framed illustration card rendering a static container or interactive button when `onClick` is provided. */
export function PictureCard(props: PictureCardProps): JSX.Element {
  const aspectClass = () => (props.aspect === "landscape" ? styles.landscape : props.aspect === "square" ? styles.square : undefined);
  const accentStyle = (): JSX.CSSProperties | undefined => (props.accent ? { "--card-accent": props.accent } : undefined);
  const content = (): JSX.Element => (
    <>
      <div class={styles.artWrap}>
        <img
          class={props.fit === "cover" ? styles.imgCover : styles.imgContain}
          src={props.src}
          alt={props.alt ?? ""}
          draggable="false"
        />
        <Show when={props.overlay}>
          {(node) => <div class={styles.overlay}>{node()}</div>}
        </Show>
      </div>
      <Show when={props.caption}>
        {(text) => <span class={styles.caption}>{text()}</span>}
      </Show>
    </>
  );
  return (
    <Show
      when={props.onClick}
      fallback={
        <div
          class={[styles.card, aspectClass(), props.class]}
          style={accentStyle()}
          data-testid={props.testId}
          aria-label={props["aria-label"]}
        >
          {content()}
        </div>
      }
    >
      <button
        type="button"
        class={[styles.card, styles.interactive, aspectClass(), props.class]}
        style={accentStyle()}
        data-testid={props.testId}
        aria-label={props["aria-label"]}
        onClick={() => props.onClick?.()}
      >
        {content()}
      </button>
    </Show>
  );
}
