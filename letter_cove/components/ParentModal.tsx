import { For, Show, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { SoundSwitches, SwitchName } from "@aadhyaa/core";
import { CloseIcon, IconButton } from "@aadhyaa/ui";
import type { SettingsPatch } from "../controller/useCoveController";
import { MATH_SKILL_LABELS, READING_STAGE_LABELS } from "../engine/curriculum";
import type { AgePreset, Difficulty, ProgressState } from "../engine/types";
import { STORIES } from "../shared/stories";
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
  { value: "both", label: "EN + ಕ" },
  { value: "kn", label: "ಕನ್ನಡ" },
];

const AGE_PRESETS: readonly { value: AgePreset; label: string }[] = [
  { value: 0, label: "3–4" },
  { value: 1, label: "4–5" },
  { value: 2, label: "5–6" },
  { value: 3, label: "6–7" },
];

const DIFFICULTIES: readonly { value: Difficulty; label: string }[] = [
  { value: 0, label: "Easy" },
  { value: 1, label: "Medium" },
  { value: 2, label: "Hard" },
];

/** Unified parent settings dialog for audio channels, Storytime language, level presets, and progress reset. */
export function ParentModal(props: ParentModalProps): JSX.Element {
  const [confirmingReset, setConfirmingReset] = createSignal(false);
  const handleConfirmReset = (): void => {
    setConfirmingReset(false);
    props.onResetProgress();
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
        class={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label="Parent Settings"
        data-testid="parent-modal"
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
            <h3 class={styles.groupTitle}>Age Preset</h3>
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
            <h3 class={styles.groupTitle}>Difficulty</h3>
            <div class={styles.chipRow}>
              <For each={DIFFICULTIES}>
                {(item) => (
                  <button
                    type="button"
                    class={styles.chip}
                    aria-pressed={pressedAttr(props.progress.difficulty === item.value)}
                    data-testid={`diff-${item.value}`}
                    onClick={() => props.onUpdateSettings({ difficulty: item.value })}
                  >
                    {item.label}
                  </button>
                )}
              </For>
            </div>
          </div>
          <div class={styles.group}>
            <h3 class={styles.groupTitle}>Reading Stage</h3>
            <div class={styles.chipRow}>
              <button
                type="button"
                class={styles.chip}
                aria-pressed={pressedAttr(props.progress.readingStageOverride === null)}
                data-testid="reading-stage-auto"
                onClick={() => props.onUpdateSettings({ readingStageOverride: null })}
              >
                Auto
              </button>
              <For each={READING_STAGE_LABELS}>
                {(label, idx) => (
                  <button
                    type="button"
                    class={styles.chip}
                    aria-pressed={pressedAttr(props.progress.readingStageOverride === idx())}
                    data-testid={`reading-stage-${idx()}`}
                    onClick={() => props.onUpdateSettings({ readingStageOverride: idx() })}
                  >
                    {label}
                  </button>
                )}
              </For>
            </div>
          </div>
          <div class={styles.group}>
            <h3 class={styles.groupTitle}>Math Skill</h3>
            <div class={styles.chipRow}>
              <button
                type="button"
                class={styles.chip}
                aria-pressed={pressedAttr(props.progress.mathSkillOverride === null)}
                data-testid="math-skill-auto"
                onClick={() => props.onUpdateSettings({ mathSkillOverride: null })}
              >
                Auto
              </button>
              <For each={MATH_SKILL_LABELS}>
                {(label, idx) => (
                  <button
                    type="button"
                    class={styles.chip}
                    aria-pressed={pressedAttr(props.progress.mathSkillOverride === idx())}
                    data-testid={`math-skill-${idx()}`}
                    onClick={() => props.onUpdateSettings({ mathSkillOverride: idx() })}
                  >
                    {label}
                  </button>
                )}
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

/** Explicitly serializes boolean state because Solid omits false boolean attributes by default. */
function pressedAttr(value: boolean): "true" | "false" {
  return value ? "true" : "false";
}
