/** Unified app persistence with one-time read migration from legacy Letter Cove & Storytime keys. */
import {
  readStorage,
  readStorageBool,
  readStorageJson,
  writeStorageJson,
  type SoundSwitches,
} from "@aadhyaa/core";
import { createProgress, type ProgressState } from "@aadhyaa/letter_cove_ui";
import type { WordLang } from "@aadhyaa/storytime_ui";

export const APP_STORAGE_KEY = "aadhyaa_learning_v2";

const LEGACY_COVE_PROGRESS_KEY = "letter_cove_solid_progress_v1";
const LEGACY_THEATER_KEY = "aadhyaa_storytime_theater_v1";
const LEGACY_SWITCH_KEYS = {
  voice: "lc_voice",
  sfx: "lc_sfx",
  music: "lc_music",
  muted: "lc_mute",
} as const;

export interface UnifiedAppState {
  switches: SoundSwitches;
  wordLang: WordLang;
  storyStars: Record<string, boolean>;
  coveProgress: ProgressState;
}

interface LegacyTheaterPrefs {
  sound?: boolean;
  wordLang?: WordLang;
  stars?: Record<string, boolean>;
}

const DEFAULT_SWITCHES: SoundSwitches = {
  voice: true,
  sfx: true,
  music: true,
  muted: false,
};

export function createDefaultAppState(): UnifiedAppState {
  return {
    switches: { ...DEFAULT_SWITCHES },
    wordLang: "en",
    storyStars: {},
    coveProgress: createProgress(),
  };
}

/** Loads unified state from `aadhyaa_learning_v2`, migrating legacy storage keys on first read. */
export function loadAppState(): UnifiedAppState {
  const unified = readStorageJson<Partial<UnifiedAppState>>(APP_STORAGE_KEY);
  if (unified) return normalizeAppState(unified);
  const migrated = readLegacyState();
  if (migrated) {
    saveAppState(migrated);
    return migrated;
  }
  return createDefaultAppState();
}

export function saveAppState(state: UnifiedAppState): void {
  writeStorageJson(APP_STORAGE_KEY, state);
}

/** Resets all earned stars, critters, and story completions while keeping audio and language prefs. */
export function resetAppProgress(state: UnifiedAppState): UnifiedAppState {
  return {
    ...state,
    storyStars: {},
    coveProgress: createProgress(),
  };
}

function readLegacyState(): UnifiedAppState | null {
  const legacyCove = readStorageJson<Partial<ProgressState>>(LEGACY_COVE_PROGRESS_KEY);
  const legacyTheater = readStorageJson<LegacyTheaterPrefs>(LEGACY_THEATER_KEY);
  const hasLegacySwitch = Object.values(LEGACY_SWITCH_KEYS).some((key) => readStorage(key) !== null);
  if (!legacyCove && !legacyTheater && !hasLegacySwitch) return null;
  const mutedRaw = readStorage(LEGACY_SWITCH_KEYS.muted);
  const muted = mutedRaw !== null ? readStorageBool(LEGACY_SWITCH_KEYS.muted, false) : legacyTheater?.sound === false;
  return normalizeAppState({
    switches: {
      voice: readStorageBool(LEGACY_SWITCH_KEYS.voice, true),
      sfx: readStorageBool(LEGACY_SWITCH_KEYS.sfx, true),
      music: readStorageBool(LEGACY_SWITCH_KEYS.music, true),
      muted,
    },
    wordLang: legacyTheater?.wordLang,
    storyStars: legacyTheater?.stars,
    coveProgress: legacyCove as ProgressState | undefined,
  });
}

function normalizeAppState(raw: Partial<UnifiedAppState>): UnifiedAppState {
  const base = createProgress();
  const cove = raw.coveProgress;
  const coveProgress: ProgressState = cove
    ? {
        ...base,
        ...cove,
        readingAudio:
          Array.isArray(cove.readingAudio) && cove.readingAudio.length === 8
            ? [...cove.readingAudio]
            : base.readingAudio,
        readingEncode:
          Array.isArray(cove.readingEncode) && cove.readingEncode.length === 8
            ? [...cove.readingEncode]
            : base.readingEncode,
        readingDecode:
          Array.isArray(cove.readingDecode) && cove.readingDecode.length === 8
            ? [...cove.readingDecode]
            : base.readingDecode,
        mathMastery:
          Array.isArray(cove.mathMastery) && cove.mathMastery.length === 10
            ? [...cove.mathMastery]
            : base.mathMastery,
        hatchedCritters: Array.isArray(cove.hatchedCritters) ? [...cove.hatchedCritters] : [],
        completedStories: Array.isArray(cove.completedStories) ? [...cove.completedStories] : [],
      }
    : base;
  const sw = raw.switches;
  const wordLang: WordLang =
    raw.wordLang === "kn" || raw.wordLang === "both" ? raw.wordLang : "en";
  return {
    switches: {
      voice: sw?.voice !== false,
      sfx: sw?.sfx !== false,
      music: sw?.music !== false,
      muted: sw?.muted === true,
    },
    wordLang,
    storyStars: raw.storyStars && typeof raw.storyStars === "object" ? { ...raw.storyStars } : {},
    coveProgress,
  };
}
