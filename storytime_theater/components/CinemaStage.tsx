import { createEffect, createSignal, untrack } from "solid-js";
import type { JSX } from "@solidjs/web";
import { storyAsset } from "../model/engine";
import type { StoryScene } from "../model/types";
import { useStoryAssetBase } from "./AssetBaseContext";
import styles from "./CinemaStage.module.css";

export interface CinemaStageProps {
  storyId: string;
  scene: StoryScene;
  paused: boolean;
}

interface PlateSlot {
  key: string;
  url: string;
  alt: string;
  vars: Record<string, string>;
}

function toPlateSlot(storyId: string, scene: StoryScene, assetBase: string): PlateSlot {
  const { startScale, endScale, startX, startY, endX, endY, focalX, focalY, durationMs } =
    scene.camera;
  return {
    key: `${storyId}:${scene.id}`,
    url: storyAsset(scene.image, assetBase),
    alt: scene.alt,
    vars: {
      "--focal-x": `${focalX}%`,
      "--focal-y": `${focalY}%`,
      "--kb-ss": String(startScale),
      "--kb-es": String(endScale),
      "--kb-sx": `${startX}%`,
      "--kb-sy": `${startY}%`,
      "--kb-ex": `${endX}%`,
      "--kb-ey": `${endY}%`,
      "--kb-dur": `${durationMs}ms`,
    },
  };
}

/** Dual-layer full-bleed illustration stage with 900ms crossfade and pausable Ken Burns motion. */
export function CinemaStage(props: CinemaStageProps): JSX.Element {
  const assetBase = useStoryAssetBase();
  const initialSlot = untrack(() => toPlateSlot(props.storyId, props.scene, assetBase));
  const [slots, setSlots] = createSignal<[PlateSlot | null, PlateSlot | null]>([initialSlot, null]);
  const [active, setActive] = createSignal<0 | 1>(0);
  createEffect(
    () => `${props.storyId}:${props.scene.id}`,
    (nextKey) => {
      const currentActive = untrack(active);
      const currentSlot = untrack(slots)[currentActive];
      if (currentSlot?.key === nextKey) return;
      const incoming = toPlateSlot(props.storyId, untrack(() => props.scene), assetBase);
      const target: 0 | 1 = currentActive === 0 ? 1 : 0;
      setSlots((prev) => (target === 0 ? [incoming, prev[1]] : [prev[0], incoming]));
      setActive(target);
    },
  );
  const renderLayer = (index: 0 | 1): JSX.Element => {
    const slot = () => slots()[index];
    return (
      <div
        class={[styles.layer, { [styles.layerActive]: active() === index }]}
        data-active={active() === index ? "true" : "false"}
        aria-hidden={active() !== index ? "true" : undefined}
      >
        {slot() ? (
          <img
            class={styles.plate}
            src={slot()!.url}
            alt={active() === index ? slot()!.alt : ""}
            style={slot()!.vars}
            data-scene-key={slot()!.key}
            draggable={false}
          />
        ) : null}
      </div>
    );
  };
  return (
    <div
      class={styles.stage}
      data-testid="cinema-stage"
      data-paused={props.paused ? "true" : "false"}
      data-scene-id={props.scene.id}
    >
      {renderLayer(0)}
      {renderLayer(1)}
      <div class={styles.featherBottom} aria-hidden="true" />
    </div>
  );
}
