import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import { HelperAvatar, HomeIcon, IconButton, SpeakerIcon } from "@aadhyaa/ui";
import { puppetImageByName } from "../model/engine";
import type { CatalogStory, WordLang } from "../model/types";
import { StoryCard } from "./StoryCard";
import { useStoryAssetBase } from "./stage/AssetBaseContext";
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

/** Standalone Storytime shelf listing available storybooks with sound and EN/ಕನ್ನಡ word-pop toggles. */
export function StoryShelf(props: StoryShelfProps): JSX.Element {
  const assetBase = useStoryAssetBase();
  return (
    <div class={styles.page} data-testid="story-shelf">
      <header class={styles.bar}>
        <IconButton href="../" aria-label="Back to Aadhyaa Learning">
          <HomeIcon />
        </IconButton>
        <HelperAvatar
          placement="header"
          src={puppetImageByName("barnaby", assetBase)}
          label="Hear Barnaby welcome"
          testId="shelf-barnaby"
          onTap={() => props.onTapBarnaby()}
        />
        <div class={styles.controls}>
          <button
            type="button"
            class={styles.langBtn}
            data-testid="word-lang-toggle"
            aria-label="Switch word pop language"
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
              class={styles.shelfCard}
              onPick={(picked) => props.onPickStory(picked)}
            />
          )}
        </For>
      </main>
    </div>
  );
}
