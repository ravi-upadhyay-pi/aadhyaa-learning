import type { JSX } from "@solidjs/web";
import { StarIcon } from "@aadhyaa/ui";
import { storyAsset } from "../model/engine";
import type { CatalogStory } from "../model/types";
import { useStoryAssetBase } from "./AssetBaseContext";
import styles from "./StoryCard.module.css";

export interface StoryCardProps {
  story: CatalogStory;
  earned: boolean;
  assetBase?: string;
  class?: string;
  onPick: (story: CatalogStory) => void;
}

/** Full-bleed picture-book cover card with tactile spine accent, medium badge, and earned star. */
export function StoryCard(props: StoryCardProps): JSX.Element {
  const contextBase = useStoryAssetBase();
  const base = (): string => props.assetBase ?? contextBase;
  return (
    <button
      type="button"
      class={[styles.card, props.class]}
      style={{ "--card-accent": props.story.theme_accent }}
      data-testid={`story-card-${props.story.id}`}
      aria-label={`${props.story.title} — ${props.story.art_style_label}`}
      onClick={() => props.onPick(props.story)}
    >
      <div class={styles.poster}>
        <img
          class={styles.cover}
          src={storyAsset(props.story.cover_image, base())}
          alt=""
          loading="lazy"
          draggable={false}
        />
        <div class={styles.scrim} aria-hidden="true" />
        <div
          class={[styles.star, { [styles.starEarned]: props.earned }]}
          data-earned={props.earned ? "true" : "false"}
        >
          <StarIcon filled={props.earned} />
        </div>
        <div class={styles.meta}>
          <span class={styles.styleBadge}>{props.story.art_style_label}</span>
          <h3 class={styles.title}>{props.story.title}</h3>
          <span class={styles.details}>
            {props.story.scene_count} scenes · {props.story.duration_label}
          </span>
        </div>
      </div>
    </button>
  );
}
