import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { PictureCard } from "@aadhyaa/ui";
import { activityPreviewImage } from "../engine/curriculum";
import type { ActivityId, ActivityMeta, Tier } from "../engine/types";
import styles from "./ActivityCard.module.css";

export interface ActivityCardProps {
  meta: ActivityMeta;
  assetBase: string;
  played: boolean;
  tier: Tier;
  class?: string;
  onSelect: (id: ActivityId) => void;
}

/** Shared activity launcher card with an optional level badge once played. */
export function ActivityCard(props: ActivityCardProps): JSX.Element {
  return (
    <PictureCard
      src={activityPreviewImage(props.meta, props.assetBase)}
      // Story Spotter previews a full-bleed meadow scene, whereas other activities use cutouts.
      fit={props.meta.id === "story" ? "cover" : "contain"}
      aspect="landscape"
      accent={props.meta.accent}
      caption={props.meta.title}
      aria-label={props.meta.title}
      testId={`activity-${props.meta.id}`}
      class={props.class ? `${styles.card} ${props.class}` : styles.card}
      overlay={
        <Show when={props.played}>
          <span class={styles.levelBadge} data-testid={`level-badge-${props.meta.id}`}>
            Lv {props.tier}
          </span>
        </Show>
      }
      onClick={() => props.onSelect(props.meta.id)}
    />
  );
}
