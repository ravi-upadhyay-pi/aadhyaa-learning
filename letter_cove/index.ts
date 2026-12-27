export { LetterCoveApp, type LetterCoveAppProps } from "./App";
export { ParentModal, type ParentModalProps, type ParentWordLang } from "./components/ParentModal";
export type { SettingsPatch, WorldAssets } from "./controller/useCoveController";
export { ACTIVITIES, ACTIVITY_BY_ID, activityPreviewImage } from "./engine/curriculum";
export { createProgress, normalizeProgress, updateSettings } from "./engine/session";
export type { ActivityCategory, ActivityId, ActivityMeta, AgePreset, Difficulty, ProgressState, WorldId } from "./engine/types";
export { DEFAULT_COVE_ASSET_BASE, coveAsset } from "./shared/assets";
export { Sound, type SoundOptions } from "./sound/sound";
