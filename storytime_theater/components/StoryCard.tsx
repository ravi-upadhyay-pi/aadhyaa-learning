import type { JSX } from "@solidjs/web";
import { StarIcon } from "@aadhyaa/ui";
import { backdropAssetPath, propAssetPath, puppetImageByName } from "../model/engine";
import type { CatalogStory } from "../model/types";
import { useStoryAssetBase } from "./stage/AssetBaseContext";
import styles from "./StoryCard.module.css";

export interface StoryCardProps {
  story: CatalogStory;
  earned: boolean;
  assetBase?: string;
  class?: string;
  onPick: (story: CatalogStory) => void;
}

/** Illustrated storybook poster card with hero, co-star, prop, and earned gold star badge. */
export function StoryCard(props: StoryCardProps): JSX.Element {
  const contextBase = useStoryAssetBase();
  const base = (): string => props.assetBase ?? contextBase;
  return (
    <button
      type="button"
      class={[styles.card, props.class]}
      style={{ "--card-accent": props.story.theme_color }}
      data-testid={`story-card-${props.story.id}`}
      aria-label={props.story.title}
      onClick={() => props.onPick(props.story)}
    >
      <div class={styles.poster}>
        <img
          class={styles.bg}
          src={backdropAssetPath(props.story.backdrop, base())}
          alt=""
          loading="lazy"
          draggable={false}
        />
        <img
          class={styles.co}
          src={puppetImageByName(props.story.co_puppet, base())}
          alt=""
          loading="lazy"
          draggable={false}
        />
        <img
          class={styles.hero}
          src={puppetImageByName(props.story.hero_puppet, base())}
          alt=""
          loading="lazy"
          draggable={false}
        />
        <img
          class={styles.prop}
          src={propAssetPath(props.story.prop_icon, base())}
          alt=""
          loading="lazy"
          draggable={false}
        />
        <div
          class={[styles.star, { [styles.starEarned]: props.earned }]}
          data-earned={props.earned ? "true" : "false"}
        >
          <StarIcon filled={props.earned} />
        </div>
      </div>
    </button>
  );
}
