import { Show, createEffect } from "solid-js";
import type { JSX } from "@solidjs/web";
import { useTimedValue } from "@aadhyaa/ui";
import { backdropAssetPath } from "../../model/engine";
import { useStoryAssetBase } from "./AssetBaseContext";
import styles from "./BackdropLayer.module.css";

export interface BackdropLayerProps {
  backdrop: string;
}

/** Renders the active stage backdrop while smoothly crossfading over any departing backdrop. */
export function BackdropLayer(props: BackdropLayerProps): JSX.Element {
  const assetBase = useStoryAssetBase();
  const [outgoing, showOutgoing] = useTimedValue<string>(720);
  createEffect(
    () => props.backdrop,
    (next, prev) => {
      if (prev !== undefined && next !== prev) showOutgoing(prev);
    },
  );
  return (
    <div class={styles.layer} aria-hidden="true">
      <img
        class={[styles.img, styles.active]}
        src={backdropAssetPath(props.backdrop, assetBase)}
        alt=""
        draggable={false}
      />
      <Show when={outgoing()}>
        {(prev) => (
          <img
            class={[styles.img, styles.leaving]}
            src={backdropAssetPath(prev(), assetBase)}
            alt=""
            draggable={false}
          />
        )}
      </Show>
      <div class={styles.vignette} />
    </div>
  );
}
