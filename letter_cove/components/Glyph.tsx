import type { JSX } from "@solidjs/web";
import { numberSvg, soundSvg } from "../shared/glyphs";
import { NUMBER_INK, soundInk } from "../shared/tiles";
import { valleyItem } from "../shared/valley";
import styles from "./Glyph.module.css";

export interface SoundGlyphProps {
  sound: string;
  ink?: string;
  class?: string;
}

export interface NumberGlyphProps {
  value: number;
  ink?: string;
  class?: string;
}

export interface ValleyEmblemProps {
  theme: number;
  value: number;
  class?: string;
}

/** Renders an inline SVG grapheme tile tinted by phonics category or custom ink. */
export function SoundGlyph(props: SoundGlyphProps): JSX.Element {
  return (
    <span
      class={[styles.glyph, { [styles.wide]: props.sound.length > 1 }, props.class]}
      aria-hidden="true"
      innerHTML={soundSvg(props.sound, props.ink ?? soundInk(props.sound))}
    />
  );
}

/** Renders an oversized inline SVG numeral tile for math boards. */
export function NumberGlyph(props: NumberGlyphProps): JSX.Element {
  return (
    <span
      class={[styles.glyph, props.class]}
      aria-hidden="true"
      innerHTML={numberSvg(props.value, props.ink ?? NUMBER_INK)}
    />
  );
}

/** Renders a themed valley object SVG (shell, leaf, pebble) used in counting and comparison rounds. */
export function ValleyEmblem(props: ValleyEmblemProps): JSX.Element {
  const item = () => valleyItem(props.theme, props.value);
  return (
    <span
      class={[styles.emblem, props.class]}
      aria-label={item().name}
      innerHTML={item().svg}
    />
  );
}
