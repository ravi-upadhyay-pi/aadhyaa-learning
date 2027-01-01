import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import { HelperAvatar, HomeIcon, IconButton, SpeakerIcon } from "@aadhyaa/ui";
import { hostAvatarPath } from "../model/engine";
import type { CatalogStory, WordLang } from "../model/types";
import { useStoryAssetBase } from "./AssetBaseContext";
import { StoryCard } from "./StoryCard";
import styles from "./StoryShelf.module.css";

export interface StoryShelfProps {
  stories: CatalogStory[];
  stars: Record<string, boolean>;
  sound: boolean;
  wordLang: WordLang;
  onPickStory: (story: CatalogStory) => void;
  onToggleSound: () => void;
  onCycleWordLang: () => void;
  onTapBarnaby: () => void;
}

const LANG_LABEL: Record<WordLang, string> = {
  en: "EN",
  kn: "ಕನ್ನಡ",
  both: "EN + ಕ",
};

/** Standalone gallery shelf showcasing the four flagship Cinema Storybook titles. */
export function StoryShelf(props: StoryShelfProps): JSX.Element {
  const assetBase = useStoryAssetBase();
  return (
    <div class={styles.page} data-testid="story-shelf">
      <header class={styles.bar}>
        <IconButton href="../" aria-label="Back to Aadhyaa Learning">
          <HomeIcon />
        </IconButton>
        <div class={styles.hostGroup}>
          <HelperAvatar
            placement="header"
            src={hostAvatarPath(assetBase)}
            label="Hear Barnaby welcome"
            testId="shelf-barnaby"
            onTap={() => props.onTapBarnaby()}
          />
          <h1 class={styles.heading}>Storytime Theater</h1>
        </div>
        <div class={styles.controls}>
          <button
            type="button"
            class={styles.langBtn}
            data-testid="word-lang-toggle"
            aria-label="Switch word sparkle language"
            onClick={() => props.onCycleWordLang()}
          >
            {LANG_LABEL[props.wordLang]}
          </button>
          <IconButton
            testId="sound-toggle"
            aria-label={props.sound ? "Mute sound" : "Enable sound"}
            onClick={() => props.onToggleSound()}
          >
            <SpeakerIcon muted={!props.sound} />
          </IconButton>
        </div>
      </header>
      <main class={styles.grid} aria-label="Storybook shelf">
        <For each={props.stories}>
          {(story) => (
            <StoryCard
              story={story}
              earned={Boolean(props.stars[story.id])}
              onPick={(picked) => props.onPickStory(picked)}
            />
          )}
        </For>
      </main>
    </div>
  );
}
