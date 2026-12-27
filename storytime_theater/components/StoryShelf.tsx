import { For, type Component } from "solid-js";
import { backdropAssetPath, propAssetPath, puppetImageByName } from "../model/engine";
import type { CatalogStory, WordLang } from "../model/types";
import { HomeIcon, SpeakerIcon, StarStickerIcon } from "./Icons";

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

export const StoryShelf: Component<StoryShelfProps> = (props) => (
  <div class="th-shelf-page" data-testid="story-shelf">
    <header class="th-shelf-bar">
      <a class="th-icon-btn" href="../" aria-label="Back to Aadhyaa Learning">
        <HomeIcon />
      </a>
      <button
        type="button"
        class="th-shelf-host-btn"
        data-testid="shelf-barnaby"
        aria-label="Hear Barnaby welcome"
        onClick={() => props.onTapBarnaby()}
      >
        <img src={puppetImageByName("barnaby")} alt="" draggable={false} />
      </button>
      <div class="th-shelf-controls">
        <button
          type="button"
          class="th-lang-btn"
          data-testid="word-lang-toggle"
          aria-label="Switch word pop language"
          onClick={() => props.onCycleWordLang()}
        >
          {LANG_LABEL[props.wordLang]}
        </button>
        <button
          type="button"
          class="th-icon-btn"
          data-testid="sound-toggle"
          aria-label={props.sound ? "Mute sound" : "Enable sound"}
          onClick={() => props.onToggleSound()}
        >
          <SpeakerIcon muted={!props.sound} />
        </button>
      </div>
    </header>

    <main class="th-shelf-grid" aria-label="Storybook shelf">
      <For each={props.stories}>
        {(story) => (
          <button
            type="button"
            class="th-story-card"
            style={{ "--card-accent": story.theme_color }}
            data-testid={`story-card-${story.id}`}
            aria-label={story.title}
            onClick={() => props.onPickStory(story)}
          >
            <div class="th-story-poster">
              <img
                class="th-story-bg"
                src={backdropAssetPath(story.backdrop)}
                alt=""
                loading="lazy"
                draggable={false}
              />
              <img
                class="th-story-co"
                src={puppetImageByName(story.co_puppet)}
                alt=""
                loading="lazy"
                draggable={false}
              />
              <img
                class="th-story-hero"
                src={puppetImageByName(story.hero_puppet)}
                alt=""
                loading="lazy"
                draggable={false}
              />
              <img
                class="th-story-prop"
                src={propAssetPath(story.prop_icon)}
                alt=""
                loading="lazy"
                draggable={false}
              />
              <div class="th-story-star">
                <StarStickerIcon filled={Boolean(props.stars[story.id])} />
              </div>
            </div>
          </button>
        )}
      </For>
    </main>
  </div>
);
