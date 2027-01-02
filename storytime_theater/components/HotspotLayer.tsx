import { For, Show, createEffect, createSignal, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import { useTimedValue } from "@aadhyaa/ui";
import { projectHotspot, type ProjectedHotspot } from "../model/engine";
import type { SceneHotspot } from "../model/types";
import styles from "./HotspotLayer.module.css";

export interface HotspotLayerProps {
  sceneId: string;
  hotspots: SceneHotspot[];
  discoveredIds: string[];
  focalX: number;
  focalY: number;
  onTapHotspot: (hotspot: SceneHotspot, burstXPct: number, burstYPct: number) => void;
}

/** Non-blocking interactive hotspot rings projected through `object-fit: cover` with delayed invite pulse. */
export function HotspotLayer(props: HotspotLayerProps): JSX.Element {
  let layerRef: HTMLDivElement | undefined;
  const [invited, setInvited] = createSignal(false);
  const [stageSize, setStageSize] = createSignal<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [pulsingId, triggerPulse] = useTimedValue<string>(520);
  createEffect(
    () => props.sceneId,
    () => {
      setInvited(false);
      const id = globalThis.setTimeout(() => setInvited(true), 2500);
      return () => globalThis.clearTimeout(id);
    },
  );
  onSettled(() => {
    const el = layerRef;
    if (!el) return;
    const measure = (): void => {
      const rect = el.getBoundingClientRect();
      setStageSize({ width: rect.width, height: rect.height });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  });
  const project = (hotspot: SceneHotspot): ProjectedHotspot =>
    projectHotspot(
      hotspot.x,
      hotspot.y,
      stageSize().width,
      stageSize().height,
      props.focalX,
      props.focalY,
    );
  const handleTap = (hotspot: SceneHotspot, projected: ProjectedHotspot): void => {
    triggerPulse(hotspot.id);
    props.onTapHotspot(hotspot, projected.leftPct, projected.topPct);
  };
  const countGroupStatus = (): { found: number; total: number } | null => {
    const grouped = props.hotspots.filter((item) => Boolean(item.countGroup));
    if (grouped.length === 0) return null;
    const found = grouped.filter((item) => props.discoveredIds.includes(item.id)).length;
    return found > 0 ? { found, total: grouped.length } : null;
  };
  return (
    <div ref={(el) => (layerRef = el)} class={styles.layer} data-testid="hotspot-layer">
      <For each={props.hotspots}>
        {(hotspot) => {
          const isFound = (): boolean => props.discoveredIds.includes(hotspot.id);
          const projected = (): ProjectedHotspot => project(hotspot);
          const posStyle = (): Record<string, string> =>
            stageSize().width > 0
              ? { left: `${projected().left}px`, top: `${projected().top}px` }
              : { left: `${hotspot.x}%`, top: `${hotspot.y}%` };
          return (
            <Show when={projected().visible}>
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
                style={posStyle()}
                data-testid={`hotspot-${hotspot.id}`}
                data-discovered={isFound() ? "true" : "false"}
                data-pulsing={pulsingId() === hotspot.id ? "true" : "false"}
                aria-label={hotspot.label}
                onClick={() => handleTap(hotspot, projected())}
              >
                <span class={styles.ring} aria-hidden="true" />
                <Show when={isFound()}>
                  <span class={styles.star} aria-hidden="true">✦</span>
                </Show>
              </button>
            </Show>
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
