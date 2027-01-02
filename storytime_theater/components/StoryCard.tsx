import type { JSX } from "@solidjs/web";
import { StarIcon } from "@aadhyaa/ui";
import { responsiveSrcSet, storyAsset } from "../model/engine";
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

/** Full-bleed picture-book cover card with responsive WebP srcset, medium badge, and earned star. */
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
          srcset={props.story.cover_base ? responsiveSrcSet(props.story.cover_base, base()) : undefined}
          sizes="(max-width: 640px) 100vw, 50vw"
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
        />
        <div class={styles.scrim} aria-hidden="true" />
        <span class={styles.styleBadge}>{props.story.art_style_label}</span>
        <div
          class={[styles.star, { [styles.starEarned]: props.earned }]}
          data-earned={props.earned ? "true" : "false"}
        >
          <StarIcon filled={props.earned} />
        </div>
        <div class={styles.meta}>
          <h3 class={styles.title}>{props.story.title}</h3>
          <span class={styles.details}>
            {props.story.scene_count} scenes · {props.story.duration_label}
          </span>
        </div>
      </div>
    </button>
  );
}
