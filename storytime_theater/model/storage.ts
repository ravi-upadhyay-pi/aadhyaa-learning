import { readStorageJson, writeStorageJson } from "@aadhyaa/core";
import type { TheaterPrefs, WordLang, WordPopMode } from "./types";

const STORAGE_KEY = "aadhyaa_storytime_theater_v4";
const LEGACY_KEY = "aadhyaa_storytime_theater_v1";

const DEFAULT_PREFS: TheaterPrefs = {
  sound: true,
  music: true,
  wordLang: "en",
  wordMode: "sight",
  autoAdvance: true,
  stars: {},
};

/** Parses a persisted or URL-supplied word pop-in mode string. */
export function parseWordMode(raw: unknown): WordPopMode | null {
  if (raw === "off" || raw === "cvc" || raw === "sight" || raw === "kannada") return raw;
  return null;
}

/** Reads Storytime sound, music, word pop-in mode, auto-advance, language, and star preferences. */
export function loadPrefs(): TheaterPrefs {
  const parsed =
    readStorageJson<Partial<TheaterPrefs>>(STORAGE_KEY) ??
    readStorageJson<Partial<TheaterPrefs>>(LEGACY_KEY);
  if (!parsed) return { ...DEFAULT_PREFS, stars: {} };
  const wordLang: WordLang =
    parsed.wordLang === "kn" || parsed.wordLang === "both" ? parsed.wordLang : "en";
  const wordMode = parseWordMode(parsed.wordMode) ?? (wordLang === "kn" ? "kannada" : "sight");
  return {
    sound: parsed.sound !== false,
    music: parsed.music !== false,
    wordLang,
    wordMode,
    autoAdvance: parsed.autoAdvance !== false,
    stars: parsed.stars && typeof parsed.stars === "object" ? { ...parsed.stars } : {},
  };
}

export function savePrefs(prefs: TheaterPrefs): void {
  writeStorageJson(STORAGE_KEY, prefs);
}
