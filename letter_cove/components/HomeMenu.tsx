import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import { GearIcon, HelperAvatar, HomeIcon, IconButton, PictureCard, SpeakerIcon } from "@aadhyaa/ui";
import { ACTIVITIES, activityPreviewImage } from "../engine/curriculum";
import type { ActivityId, ActivityMeta } from "../engine/types";
import { coveAsset } from "../shared/assets";
import { useCoveAssetBase } from "./AssetBaseContext";
import styles from "./HomeMenu.module.css";

export interface HomeMenuProps {
  soundEnabled: boolean;
  onSelectActivity: (id: ActivityId) => void;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onTapBarnaby: () => void;
}

const READING_ACTIVITIES = ACTIVITIES.filter((item) => item.category === "reading");
const MATH_ACTIVITIES = ACTIVITIES.filter((item) => item.category === "math");

/** Twelve-activity Home Picker (Reading 6 + Math 6) with Sound & Settings controls. */
export function HomeMenu(props: HomeMenuProps): JSX.Element {
  const assetBase = useCoveAssetBase();
  const renderSection = (title: string, items: readonly ActivityMeta[]): JSX.Element => (
    <section class={styles.section} aria-label={title}>
      <h2 class={styles.sectionTitle}>{title}</h2>
      <div class={styles.grid}>
        <For each={items}>
          {(item) => (
            <PictureCard
              src={activityPreviewImage(item, assetBase)}
              fit={item.id === "story" ? "cover" : "contain"}
              aspect="landscape"
              accent={item.accent}
              caption={item.title}
              aria-label={item.title}
              testId={`activity-${item.id}`}
              class={styles.activityCard}
              onClick={() => props.onSelectActivity(item.id)}
            />
          )}
        </For>
      </div>
    </section>
  );
  return (
    <div class={styles.home} data-testid="cove-home">
      <img class={styles.backdrop} src={coveAsset("img/stage_sanctuary/bg_sanctuary.webp", assetBase)} alt="" draggable={false} />
      <div class={styles.scrim} aria-hidden="true" />
      <header class={styles.topBar}>
        <div class={styles.brandGroup}>
          <IconButton href="../" aria-label="Back to launcher" testId="launcher-home-btn">
            <HomeIcon />
          </IconButton>
          <HelperAvatar
            placement="header"
            src={coveAsset("img/stage_village/hero_barnaby_village.webp", assetBase)}
            label="Tap Barnaby for help"
            testId="home-barnaby"
            onTap={() => props.onTapBarnaby()}
          />
          <h1 class={styles.title}>Letter Cove</h1>
        </div>
        <div class={styles.actions}>
          <IconButton
            aria-label={props.soundEnabled ? "Mute sound" : "Unmute sound"}
            testId="home-sound-btn"
            onClick={() => props.onToggleSound()}
          >
            <SpeakerIcon muted={!props.soundEnabled} />
          </IconButton>
          <IconButton
            aria-label="Parent settings"
            testId="home-settings-btn"
            onClick={() => props.onOpenSettings()}
          >
            <GearIcon />
          </IconButton>
        </div>
      </header>
      <main class={styles.sections}>
        {renderSection("Reading & Letters", READING_ACTIVITIES)}
        {renderSection("Numbers & Logic", MATH_ACTIVITIES)}
      </main>
    </div>
  );
}
