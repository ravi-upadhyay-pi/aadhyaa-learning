import type { TheaterPrefs, WordLang } from "./types";

const STORAGE_KEY = "aadhyaa_storytime_theater_v1";

const DEFAULT_PREFS: TheaterPrefs = {
  sound: true,
  wordLang: "en",
  stars: {},
};

export function loadPrefs(): TheaterPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS, stars: {} };
    const parsed = JSON.parse(raw) as Partial<TheaterPrefs>;
    const wordLang: WordLang =
      parsed.wordLang === "kn" || parsed.wordLang === "both" ? parsed.wordLang : "en";
    return {
      sound: parsed.sound !== false,
      wordLang,
      stars: parsed.stars && typeof parsed.stars === "object" ? { ...parsed.stars } : {},
    };
  } catch {
    return { ...DEFAULT_PREFS, stars: {} };
  }
}

export function savePrefs(prefs: TheaterPrefs): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}
