import { For, Show, createEffect, createSignal, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { SceneHotspot } from "../model/types";
import styles from "./HotspotLayer.module.css";

export interface HotspotLayerProps {
  sceneId: string;
  hotspots: SceneHotspot[];
  discoveredIds: string[];
  onTapHotspot: (hotspot: SceneHotspot) => void;
}

/** Non-blocking interactive hotspot rings inside the art stage with delayed invitation pulse. */
export function HotspotLayer(props: HotspotLayerProps): JSX.Element {
  const [invited, setInvited] = createSignal(false);
  const [pulsingId, setPulsingId] = createSignal<string | null>(null);
  let pulseTimer: ReturnType<typeof setTimeout> | null = null;
  createEffect(
    () => props.sceneId,
    () => {
      setInvited(false);
      const id = globalThis.setTimeout(() => setInvited(true), 2500);
      return () => globalThis.clearTimeout(id);
    },
  );
  onSettled(() => () => {
    if (pulseTimer) globalThis.clearTimeout(pulseTimer);
  });
  const handleTap = (hotspot: SceneHotspot): void => {
    setPulsingId(hotspot.id);
    if (pulseTimer) globalThis.clearTimeout(pulseTimer);
    pulseTimer = globalThis.setTimeout(() => setPulsingId(null), 520);
    props.onTapHotspot(hotspot);
  };
  const countGroupStatus = (): { found: number; total: number } | null => {
    const grouped = props.hotspots.filter((item) => Boolean(item.countGroup));
    if (grouped.length === 0) return null;
    const found = grouped.filter((item) => props.discoveredIds.includes(item.id)).length;
    return found > 0 ? { found, total: grouped.length } : null;
  };
  return (
    <div class={styles.layer} data-testid="hotspot-layer">
      <For each={props.hotspots}>
        {(hotspot) => {
          const isFound = (): boolean => props.discoveredIds.includes(hotspot.id);
          return (
            <button
              type="button"
              class={[
                styles.hotspot,
                {
                  [styles.invited]: invited() && !isFound(),
                  [styles.found]: isFound(),
                  [styles.pop]: pulsingId() === hotspot.id,
                },
              ]}
              style={{ left: `${hotspot.x}%`, top: `${hotspot.y}%` }}
              data-testid={`hotspot-${hotspot.id}`}
              data-discovered={isFound() ? "true" : "false"}
              data-pulsing={pulsingId() === hotspot.id ? "true" : "false"}
              aria-label={hotspot.label}
              onClick={() => handleTap(hotspot)}
            >
              <span class={styles.ring} aria-hidden="true" />
              <Show when={isFound()}>
                <span class={styles.star} aria-hidden="true">✦</span>
              </Show>
            </button>
          );
        }}
      </For>
      <Show when={countGroupStatus()}>
        {(status) => (
          <div class={styles.countPill} data-testid="count-group-pill">
            ✦ {status().found} / {status().total}
          </div>
        )}
      </Show>
    </div>
  );
}
