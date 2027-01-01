import { For, Show, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import { GearIcon, HelperAvatar, IconButton, PictureCard, SpeakerIcon } from "@aadhyaa/ui";
import {
  ACTIVITIES,
  activeTier,
  activityPreviewImage,
  coveAsset,
  type ActivityMeta,
} from "@aadhyaa/letter_cove_ui";
import { StoryCard, puppetImageByName, type WordLang } from "@aadhyaa/storytime_ui";
import { useApp } from "./AppContext";
import styles from "./HomeScreen.module.css";

type SectionFilter = "all" | "stories" | "reading" | "math";

const READING_ACTIVITIES = ACTIVITIES.filter((item) => item.category === "reading");
const MATH_ACTIVITIES = ACTIVITIES.filter((item) => item.category === "math");

const LANG_LABEL: Record<WordLang, string> = {
  en: "EN",
  both: "EN + ಕ",
  kn: "ಕನ್ನಡ",
};

const FILTER_TABS: readonly { id: SectionFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "stories", label: "Stories" },
  { id: "reading", label: "Reading" },
  { id: "math", label: "Math" },
];

/** Single unified Home screen showcasing Stories, Reading & Letters, and Numbers & Logic. */
export function HomeScreen(): JSX.Element {
  const ctx = useApp();
  const [filter, setFilter] = createSignal<SectionFilter>("all");
  const soundEnabled = (): boolean => !ctx.switches().muted;
  const showSection = (id: Exclude<SectionFilter, "all">): boolean =>
    filter() === "all" || filter() === id;
  // Shared helper rendering either Reading & Letters or Numbers & Logic activity grid when visible.
  const renderActivitySection = (
    id: "reading" | "math",
    title: string,
    items: readonly ActivityMeta[],
  ): JSX.Element => (
    <Show when={showSection(id)}>
      <section class={styles.section} aria-label={title} data-testid={`home-section-${id}`}>
        <div class={styles.sectionHead}>
          <h2 class={styles.sectionTitle}>{title}</h2>
        </div>
        <div class={styles.activityGrid}>
          <For each={items}>
            {(item) => {
              const played = () => ctx.coveProgress().activities[item.id].roundsPlayed > 0;
              const tier = () => activeTier(ctx.coveProgress(), item.id);
              return (
                <PictureCard
                  src={activityPreviewImage(item, ctx.coveAssetBase)}
                  // Story Spotter previews a full-bleed meadow scene, whereas other activities use cutouts.
                  fit={item.id === "story" ? "cover" : "contain"}
                  aspect="landscape"
                  accent={item.accent}
                  caption={item.title}
                  aria-label={item.title}
                  testId={`activity-${item.id}`}
                  class={styles.activityCard}
                  overlay={
                    <Show when={played()}>
                      <span class={styles.levelBadge} data-testid={`level-badge-${item.id}`}>
                        Lv {tier()}
                      </span>
                    </Show>
                  }
                  onClick={() => ctx.openActivity(item.id)}
                />
              );
            }}
          </For>
        </div>
      </section>
    </Show>
  );
  return (
    <div class={styles.home} data-testid="unified-home">
      <img
        class={styles.backdrop}
        src={coveAsset("img/stage_sanctuary/bg_sanctuary.webp", ctx.coveAssetBase)}
        alt=""
        draggable={false}
      />
      <div class={styles.scrim} aria-hidden="true" />
      <header class={styles.topBar}>
        <div class={styles.brandGroup}>
          <HelperAvatar
            placement="header"
            src={puppetImageByName("barnaby", ctx.storyAssetBase)}
            label="Tap Barnaby for welcome"
            testId="home-barnaby"
            onTap={ctx.tapHomeBarnaby}
          />
          <h1 class={styles.title}>Aadhyaa's World</h1>
        </div>
        <nav class={styles.filterNav} aria-label="Activity sections">
          <For each={FILTER_TABS}>
            {(tab) => (
              <button
                type="button"
                class={[styles.filterPill, { [styles.filterActive]: filter() === tab.id }]}
                aria-pressed={filter() === tab.id ? "true" : "false"}
                data-testid={`filter-${tab.id}`}
                onClick={() => setFilter(tab.id)}
              >
                {tab.label}
              </button>
            )}
          </For>
        </nav>
        <div class={styles.actions}>
          <IconButton
            aria-label={soundEnabled() ? "Mute sound" : "Unmute sound"}
            testId="home-sound-btn"
            onClick={ctx.toggleMasterSound}
          >
            <SpeakerIcon muted={!soundEnabled()} />
          </IconButton>
          <IconButton
            aria-label="Parent settings"
            testId="home-settings-btn"
            onClick={ctx.openSettings}
          >
            <GearIcon />
          </IconButton>
        </div>
      </header>
      <main class={styles.sections}>
        <Show when={showSection("stories")}>
          <section class={styles.section} aria-label="Stories" data-testid="home-section-stories">
            <div class={styles.sectionHead}>
              <h2 class={styles.sectionTitle}>Stories</h2>
              <button
                type="button"
                class={styles.langPill}
                data-testid="word-lang-toggle"
                aria-label="Switch word pop language"
                onClick={ctx.cycleWordLang}
              >
                {LANG_LABEL[ctx.wordLang()]}
              </button>
            </div>
            <div class={styles.storyGrid}>
              <For each={ctx.catalog()?.stories ?? []}>
                {(story) => (
                  <StoryCard
                    story={story}
                    earned={Boolean(ctx.storyStars()[story.id])}
                    assetBase={ctx.storyAssetBase}
                    class={styles.storyCard}
                    onPick={(picked) => ctx.openStory(picked.id)}
                  />
                )}
              </For>
            </div>
          </section>
        </Show>
        {renderActivitySection("reading", "Reading & Letters", READING_ACTIVITIES)}
        {renderActivitySection("math", "Numbers & Logic", MATH_ACTIVITIES)}
      </main>
    </div>
  );
}
