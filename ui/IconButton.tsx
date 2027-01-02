import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import styles from "./IconButton.module.css";

export type IconButtonSize = "sm" | "md" | "lg";
export type IconButtonTone = "cream" | "gold" | "teal" | "coral";

export interface IconButtonProps {
  "aria-label": string;
  onClick?: (event: MouseEvent) => void;
  href?: string;
  size?: IconButtonSize;
  tone?: IconButtonTone;
  pulse?: boolean;
  testId?: string;
  class?: string;
  children: JSX.Element;
}

/** Toddler-friendly circular icon button (or anchor link when `href` is set) with size and warm tone variants. */
export function IconButton(props: IconButtonProps): JSX.Element {
  const classes = () => [
    styles.btn,
    styles[props.size ?? "md"],
    styles[props.tone ?? "cream"],
    { [styles.pulse]: Boolean(props.pulse) },
    props.class,
  ];
  return (
    <Show
      when={props.href}
      fallback={
        <button
          type="button"
          class={classes()}
          aria-label={props["aria-label"]}
          data-testid={props.testId}
          onClick={(event) => props.onClick?.(event)}
        >
          {props.children}
        </button>
      }
    >
      {(href) => (
        <a
          href={href()}
          class={classes()}
          aria-label={props["aria-label"]}
          data-testid={props.testId}
          onClick={(event) => props.onClick?.(event)}
        >
          {props.children}
        </a>
      )}
    </Show>
  );
}
