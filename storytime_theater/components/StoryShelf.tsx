import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import { HelperAvatar, HomeIcon, IconButton, SpeakerIcon, StarIcon } from "@aadhyaa/ui";
import { backdropAssetPath, propAssetPath, puppetImageByName } from "../model/engine";
import type { CatalogStory, WordLang } from "../model/types";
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

export function StoryShelf(props: StoryShelfProps): JSX.Element {
  return (
    <div class={styles.page} data-testid="story-shelf">
      <header class={styles.bar}>
        <IconButton href="../" aria-label="Back to Aadhyaa Learning">
          <HomeIcon />
        </IconButton>
        <HelperAvatar
          placement="header"
          src={puppetImageByName("barnaby")}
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
          {(story) => {
            const earned = () => Boolean(props.stars[story.id]);
            return (
              <button
                type="button"
                class={styles.card}
                style={{ "--card-accent": story.theme_color }}
                data-testid={`story-card-${story.id}`}
                aria-label={story.title}
                onClick={() => props.onPickStory(story)}
              >
                <div class={styles.poster}>
                  <img
                    class={styles.bg}
                    src={backdropAssetPath(story.backdrop)}
                    alt=""
                    loading="lazy"
                    draggable={false}
                  />
                  <img
                    class={styles.co}
                    src={puppetImageByName(story.co_puppet)}
                    alt=""
                    loading="lazy"
                    draggable={false}
                  />
                  <img
                    class={styles.hero}
                    src={puppetImageByName(story.hero_puppet)}
                    alt=""
                    loading="lazy"
                    draggable={false}
                  />
                  <img
                    class={styles.prop}
                    src={propAssetPath(story.prop_icon)}
                    alt=""
                    loading="lazy"
                    draggable={false}
                  />
                  <div class={[styles.star, { [styles.starEarned]: earned() }]}>
                    <StarIcon filled={earned()} />
                  </div>
                </div>
              </button>
            );
          }}
        </For>
      </main>
    </div>
  );
}
