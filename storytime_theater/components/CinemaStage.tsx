import { Show, createEffect, createSignal, untrack, type Accessor } from "solid-js";
import type { JSX } from "@solidjs/web";
import { storyAsset } from "../model/engine";
import type { StoryScene } from "../model/types";
import { useStoryAssetBase } from "./AssetBaseContext";
import styles from "./CinemaStage.module.css";

export interface CinemaStageProps {
  storyId: string;
  scene: StoryScene;
  paused: boolean;
  replaySeq?: number;
}

interface PlateSlot {
  key: string;
  url: string;
  alt: string;
  vars: Record<string, string>;
}

/** Dual-layer full-bleed illustration stage with 450ms crossfade and pausable Ken Burns motion. */
export function CinemaStage(props: CinemaStageProps): JSX.Element {
  const assetBase = useStoryAssetBase();
  const initialSeq = untrack(() => props.replaySeq ?? 0);
  const initialSlot = untrack(() => toPlateSlot(props.storyId, props.scene, assetBase, initialSeq));
  const [slot0, setSlot0] = createSignal<PlateSlot | null>(initialSlot);
  const [slot1, setSlot1] = createSignal<PlateSlot | null>(null);
  const [active, setActive] = createSignal<0 | 1>(0);
  createEffect(
    () => `${props.storyId}:${props.scene.id}:${props.replaySeq ?? 0}`,
    (nextKey) => {
      const currentActive = untrack(active);
      const currentSlot = untrack(currentActive === 0 ? slot0 : slot1);
      if (currentSlot?.key === nextKey) return;
      const incoming = toPlateSlot(
        props.storyId,
        untrack(() => props.scene),
        assetBase,
        untrack(() => props.replaySeq ?? 0),
      );
      if (currentActive === 0) {
        setSlot1(incoming);
        setActive(1);
      } else {
        setSlot0(incoming);
        setActive(0);
      }
    },
  );
  const renderLayer = (index: 0 | 1, slot: Accessor<PlateSlot | null>): JSX.Element => (
    <div
      class={[styles.layer, { [styles.layerActive]: active() === index }]}
      data-active={active() === index ? "true" : "false"}
      aria-hidden={active() !== index ? "true" : undefined}
    >
      <Show when={slot()} keyed>
        {(entry) => (
          <img
            class={styles.plate}
            src={entry.url}
            alt={active() === index ? entry.alt : ""}
            style={entry.vars}
            data-scene-key={entry.key}
            draggable={false}
          />
        )}
      </Show>
    </div>
  );
  return (
    <div
      class={styles.stage}
      data-testid="cinema-stage"
      data-paused={props.paused ? "true" : "false"}
      data-scene-id={props.scene.id}
    >
      {renderLayer(0, slot0)}
      {renderLayer(1, slot1)}
      <div class={styles.featherBottom} aria-hidden="true" />
    </div>
  );
}

function toPlateSlot(
  storyId: string,
  scene: StoryScene,
  assetBase: string,
  replaySeq: number,
): PlateSlot {
  const { startScale, endScale, startX, startY, endX, endY, focalX, focalY, durationMs } =
    scene.camera;
  return {
    key: `${storyId}:${scene.id}:${replaySeq}`,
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
