import { readStorageJson, writeStorageJson } from "@aadhyaa/core";
import type { TheaterPrefs, WordLang } from "./types";

const STORAGE_KEY = "aadhyaa_storytime_theater_v1";

const DEFAULT_PREFS: TheaterPrefs = {
  sound: true,
  wordLang: "en",
  stars: {},
};

/** Reads Storytime sound, word-pop language, and earned story star preferences from localStorage. */
export function loadPrefs(): TheaterPrefs {
  const parsed = readStorageJson<Partial<TheaterPrefs>>(STORAGE_KEY);
  if (!parsed) return { ...DEFAULT_PREFS, stars: {} };
  const wordLang: WordLang =
    parsed.wordLang === "kn" || parsed.wordLang === "both" ? parsed.wordLang : "en";
  return {
    sound: parsed.sound !== false,
    wordLang,
    stars: parsed.stars && typeof parsed.stars === "object" ? { ...parsed.stars } : {},
  };
}

export function savePrefs(prefs: TheaterPrefs): void {
  writeStorageJson(STORAGE_KEY, prefs);
}
