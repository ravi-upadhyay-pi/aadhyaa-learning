import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import { TapSparkles } from "@aadhyaa/ui";
import { propAssetPath } from "../../model/engine";
import { diffProps } from "../../model/stageDiff";
import type { PropCue, PropMotion } from "../../model/types";
import { useStoryAssetBase } from "./AssetBaseContext";
import { usePersistentEntities } from "./usePersistentEntities";
import styles from "./PropLayer.module.css";

export interface PropLayerProps {
  propsList: PropCue[];
  bouncedPropId: string | null;
  onTap: (propId: string) => void;
}

const PROP_MOTION_CLASS: Record<PropMotion, string> = {
  idle: styles.motionIdle,
  glow: styles.motionGlow,
  roll_in: styles.motionRollIn,
  float: styles.motionFloat,
  tumble: styles.motionTumble,
  wiggle: styles.motionWiggle,
};

/** Persistent ID-keyed prop layer sorting interactive objects by stage depth. */
export function PropLayer(props: PropLayerProps): JSX.Element {
  const assetBase = useStoryAssetBase();
  const items = usePersistentEntities(() => props.propsList, diffProps);
  return (
    <div class={styles.layer}>
      <For each={items.ids()}>
        {(id) => {
          const item = items.get(id);
          const isBounced = (): boolean => props.bouncedPropId === id;
          const isFloating = (): boolean => item().motion === "float" || item().y >= 16;
          return (
            <button
              type="button"
              class={styles.propTrack}
              style={{
                left: `${item().x}%`,
                bottom: `calc(var(--stage-ground-base, 4.5vh) + var(--stage-ground-lift, 0px) + ${item().y * 0.78}%)`,
                opacity: item().opacity,
                "z-index": item().zIndex,
                "--move-ms": `${item().moveMs}ms`,
              }}
              data-prop={id}
              data-motion={item().motion}
              data-lifecycle={item().lifecycle}
              data-bounced={isBounced() ? "true" : undefined}
              aria-label={propAriaLabel(id)}
              disabled={item().lifecycle === "exiting"}
              onClick={() => props.onTap(id)}
            >
              <span
                class={[styles.groundShadow, { [styles.shadowFloat]: isFloating() }]}
                aria-hidden="true"
              />
              <div
                class={[
                  styles.propBody,
                  isBounced() ? styles.propBounced : PROP_MOTION_CLASS[item().motion],
                ]}
              >
                <img
                  class={styles.propImg}
                  src={propAssetPath(id, assetBase)}
                  alt=""
                  draggable={false}
                />
              </div>
              <TapSparkles active={isBounced()} />
            </button>
          );
        }}
      </For>
    </div>
  );
}

function propAriaLabel(propId: string): string {
  return `Tap ${propId.replace(/^prop_/, "").replace(/_/g, " ")}`;
}
