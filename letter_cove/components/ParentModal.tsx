import { For, Show, createSignal, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { SoundSwitches, SwitchName } from "@aadhyaa/core";
import { CloseIcon, IconButton } from "@aadhyaa/ui";
import type { SettingsPatch } from "../engine/session";
import { activeTier, activityAccuracy, clampTier, weakItemsForActivity } from "../engine/adaptive";
import { ACTIVITIES, TIER_LABELS } from "../engine/curriculum";
import type { ActivityId, AgePreset, ProgressState, Tier } from "../engine/types";
import { PARAMETRIC_STORY_ANIMALS, STORIES, STORY_PROBLEMS } from "../shared/stories";
import { CRITTER_WORDS } from "../shared/words";
import styles from "./ParentModal.module.css";

export type ParentWordLang = "en" | "kn" | "both";

export interface ParentModalProps {
  progress: ProgressState;
  switches: SoundSwitches;
  storyStarsCount?: number;
  totalTheaterStories?: number;
  wordLang?: ParentWordLang;
  onSelectWordLang?: (lang: ParentWordLang) => void;
  onUpdateSettings: (patch: SettingsPatch) => void;
  onToggleSwitch: (name: SwitchName) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

const AUDIO_CHANNELS: readonly { key: SwitchName; label: string }[] = [
  { key: "voice", label: "Voice" },
  { key: "sfx", label: "Effects" },
  { key: "music", label: "Ambient" },
];

const WORD_LANG_OPTIONS: readonly { value: ParentWordLang; label: string }[] = [
  { value: "en", label: "EN" },
  { value: "both", label: "EN + KN" },
  { value: "kn", label: "Kannada" },
];

const AGE_PRESETS: readonly { value: AgePreset; label: string }[] = [
  { value: 0, label: "3–4" },
  { value: 1, label: "4–5" },
  { value: 2, label: "5–6" },
  { value: 3, label: "6–7" },
];

/** Unified parent settings dialog for audio, Storytime language, adaptive locks, and 12-game mastery overview. */
export function ParentModal(props: ParentModalProps): JSX.Element {
  const [confirmingReset, setConfirmingReset] = createSignal(false);
  let dialogEl: HTMLElement | undefined;
  onSettled(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogEl?.focus();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  });
  const handleConfirmReset = (): void => {
    setConfirmingReset(false);
    props.onResetProgress();
  };
  const stepActivityTier = (activity: (typeof ACTIVITIES)[number]["id"], delta: -1 | 1): void => {
    const current = activeTier(props.progress, activity);
    const next = clampTier(current + delta);
    props.onUpdateSettings({ activityTierOverride: { activity, tier: next } });
  };
  const handleDialogKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.stopPropagation();
      props.onClose();
      return;
    }
    if (event.key !== "Tab" || !dialogEl) return;
    const focusables = Array.from(
      dialogEl.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialogEl)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };
  return (
    <div
      class={styles.overlay}
      data-testid="parent-modal-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) props.onClose();
      }}
    >
      <section
        ref={(el) => {
          dialogEl = el;
        }}
        class={styles.dialog}
        tabindex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Parent Settings"
        data-testid="parent-modal"
        onKeyDown={handleDialogKeyDown}
      >
        <header class={styles.header}>
          <h2 class={styles.heading}>Parent Settings</h2>
          <IconButton
            size="sm"
            aria-label="Close Parent Settings"
            testId="parent-close-btn"
            onClick={() => props.onClose()}
          >
            <CloseIcon />
          </IconButton>
        </header>
        <div class={styles.body}>
          <div class={styles.statsRow} aria-label="Progress summary">
            <span class={styles.statPill} data-testid="stat-stars">Stars: {props.progress.stars}</span>
            <span class={styles.statPill} data-testid="stat-critters">Critters: {props.progress.hatchedCritters.length}/{CRITTER_WORDS.length}</span>
            <span class={styles.statPill} data-testid="stat-stories">Stories: {props.progress.completedStories.length}/{STORIES.length}</span>
            <Show when={props.storyStarsCount !== undefined}>
              <span class={styles.statPill} data-testid="stat-storytime-stars">
                Storybooks: {props.storyStarsCount}/{props.totalTheaterStories ?? 8}
              </span>
            </Show>
          </div>
          <div class={styles.group}>
            <h3 class={styles.groupTitle}>Audio Channels</h3>
            <div class={styles.chipRow}>
              <button
                type="button"
                class={[styles.chip, { [styles.mutedChip]: props.switches.muted }]}
                aria-pressed={pressedAttr(!props.switches.muted)}
                data-testid="channel-muted"
                onClick={() => props.onToggleSwitch("muted")}
              >
                All Sound: {props.switches.muted ? "MUTED" : "ON"}
              </button>
              <For each={AUDIO_CHANNELS}>
                {(channel) => (
                  <button
                    type="button"
                    class={styles.chip}
                    aria-pressed={pressedAttr(props.switches[channel.key])}
                    data-testid={`channel-${channel.key}`}
                    onClick={() => props.onToggleSwitch(channel.key)}
                  >
                    {channel.label}: {props.switches[channel.key] ? "ON" : "OFF"}
                  </button>
                )}
              </For>
            </div>
            <Show when={props.switches.muted}>
              <p class={styles.muteNote} role="status" data-testid="parent-mute-note">
                Master sound is muted. Turn All Sound ON to hear voice, effects, and music.
              </p>
            </Show>
          </div>
          {/* Storytime word-pop language selector appears only when hosted in the unified root app. */}
          <Show when={props.wordLang !== undefined && props.onSelectWordLang}>
            <div class={styles.group}>
              <h3 class={styles.groupTitle}>Story Word-Pop Language</h3>
              <div class={styles.chipRow}>
                <For each={WORD_LANG_OPTIONS}>
                  {(option) => (
                    <button
                      type="button"
                      class={styles.chip}
                      aria-pressed={pressedAttr(props.wordLang === option.value)}
                      data-testid={`parent-lang-${option.value}`}
                      onClick={() => props.onSelectWordLang?.(option.value)}
                    >
                      {option.label}
                    </button>
                  )}
                </For>
              </div>
            </div>
          </Show>
          <div class={styles.group}>
            <h3 class={styles.groupTitle}>Starting Age Preset</h3>
            <div class={styles.chipRow}>
              <For each={AGE_PRESETS}>
                {(preset) => (
                  <button
                    type="button"
                    class={styles.chip}
                    aria-pressed={pressedAttr(props.progress.agePreset === preset.value)}
                    data-testid={`age-${preset.value}`}
                    onClick={() => props.onUpdateSettings({ agePreset: preset.value })}
                  >
                    Ages {preset.label}
                  </button>
                )}
              </For>
            </div>
          </div>
          <div class={styles.group}>
            <h3 class={styles.groupTitle}>Global Level Mode</h3>
            <div class={styles.chipRow}>
              <button
                type="button"
                class={styles.chip}
                aria-pressed={pressedAttr(props.progress.tierOverride === null)}
                data-testid="tier-lock-auto"
                onClick={() => props.onUpdateSettings({ tierOverride: null })}
              >
                Auto (Adaptive)
              </button>
              <For each={TIER_LABELS}>
                {(label, idx) => {
                  const tier = (): Tier => (idx() + 1) as Tier;
                  return (
                    <button
                      type="button"
                      class={styles.chip}
                      aria-pressed={pressedAttr(props.progress.tierOverride === tier())}
                      data-testid={`tier-lock-${tier()}`}
                      onClick={() => props.onUpdateSettings({ tierOverride: tier() })}
                    >
                      {label}
                    </button>
                  );
                }}
              </For>
            </div>
          </div>
          <div class={styles.group}>
            <h3 class={styles.groupTitle}>Game Mastery (12 Activities)</h3>
            <div class={styles.masteryGrid} data-testid="mastery-grid">
              <For each={ACTIVITIES}>
                {(item) => {
                  const mastery = () => props.progress.activities[item.id];
                  const tier = () => activeTier(props.progress, item.id);
                  const accuracy = () => activityAccuracy(mastery());
                  const weak = () => weakItemsForActivity(mastery(), 3).map((key) => formatWeakItemLabel(item.id, key));
                  const hasGlobalLock = () => props.progress.tierOverride !== null;
                  const hasActivityOverride = () => mastery().tierOverride !== null;
                  const isActivityLocked = () => hasActivityOverride() || hasGlobalLock();
                  return (
                    <div class={styles.masteryRow} data-testid={`mastery-row-${item.id}`}>
                      <div class={styles.masteryMeta}>
                        <span class={styles.masteryName}>{item.title}</span>
                        <span class={styles.masteryStats}>
                          Lv {tier()} · {accuracy() === null ? "—" : `${accuracy()}%`}
                          {isActivityLocked() ? " · Locked" : ""}
                        </span>
                        <Show when={weak().length > 0}>
                          <span class={styles.masteryWeak} data-testid={`mastery-weak-${item.id}`}>
                            Practicing: {weak().join(", ")}
                          </span>
                        </Show>
                      </div>
                      <div class={styles.masteryControls}>
                        <button
                          type="button"
                          class={styles.stepBtn}
                          data-testid={`mastery-dec-${item.id}`}
                          aria-label={`Lower ${item.title} level`}
                          disabled={tier() <= 1}
                          onClick={() => stepActivityTier(item.id, -1)}
                        >
                          −
                        </button>
                        <button
                          type="button"
                          class={styles.stepBtn}
                          data-testid={`mastery-inc-${item.id}`}
                          aria-label={`Raise ${item.title} level`}
                          disabled={tier() >= 5}
                          onClick={() => stepActivityTier(item.id, 1)}
                        >
                          +
                        </button>
                        <button
                          type="button"
                          class={styles.autoBtn}
                          aria-pressed={pressedAttr(!isActivityLocked())}
                          data-testid={`mastery-auto-${item.id}`}
                          disabled={hasGlobalLock() && !hasActivityOverride()}
                          aria-label={
                            hasGlobalLock() && !hasActivityOverride()
                              ? `Global level lock active for ${item.title}`
                              : `Auto level for ${item.title}`
                          }
                          onClick={() =>
                            props.onUpdateSettings({
                              activityTierOverride: { activity: item.id, tier: null },
                            })
                          }
                        >
                          {hasGlobalLock() && !hasActivityOverride() ? "Global" : "Auto"}
                        </button>
                      </div>
                    </div>
                  );
                }}
              </For>
            </div>
          </div>
          <div class={styles.resetArea}>
            <Show
              when={confirmingReset()}
              fallback={
                <button
                  type="button"
                  class={styles.resetBtn}
                  data-testid="reset-progress-btn"
                  onClick={() => setConfirmingReset(true)}
                >
                  Reset Progress
                </button>
              }
            >
              <div class={styles.confirmRow}>
                <span class={styles.confirmText}>Erase all stars, critters, and stories?</span>
                <button
                  type="button"
                  class={styles.confirmBtn}
                  data-testid="reset-confirm-btn"
                  onClick={handleConfirmReset}
                >
                  Tap again to Reset
                </button>
                <button
                  type="button"
                  class={styles.cancelBtn}
                  data-testid="reset-cancel-btn"
                  onClick={() => setConfirmingReset(false)}
                >
                  Cancel
                </button>
              </div>
            </Show>
          </div>
        </div>
      </section>
    </div>
  );
}

function formatWeakItemLabel(activityId: ActivityId, key: string): string {
  switch (activityId) {
    case "story":
      return STORIES[Number(key)]?.title ?? key;
    case "rocket": {
      const [whole, partA] = key.split("-");
      return whole && partA ? `${partA}+?=${whole}` : key;
    }
    case "dino": {
      const [left, right, askMore] = key.split("-");
      return left && right ? `${left} vs ${right} (${askMore === "true" ? "more" : "fewer"})` : key;
    }
    case "patterns":
      return key.replace(/-valley-\d+$/, "").replace(/-number$/, " #");
    case "subtraction":
      return key.replace("-", "−");
    case "story_math": {
      const [mode, idxText] = key.split("-");
      const idx = Number(idxText);
      const noun = STORY_PROBLEMS[idx]?.noun ?? PARAMETRIC_STORY_ANIMALS[idx - 100]?.noun;
      const op = mode === "m" ? "+?" : mode === "s" ? "−" : "+";
      return noun ? `${noun} (${op})` : key;
    }
    default:
      return key;
  }
}

/** Explicitly serializes boolean state because Solid omits false boolean attributes by default. */
function pressedAttr(value: boolean): "true" | "false" {
  return value ? "true" : "false";
}
