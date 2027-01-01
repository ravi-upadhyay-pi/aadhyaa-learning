export { LetterCoveApp, type LetterCoveAppProps } from "./App";
export { ActivityCard, type ActivityCardProps } from "./components/ActivityCard";
export { ParentModal, type ParentModalProps, type ParentWordLang } from "./components/ParentModal";
export { activeTier } from "./engine/adaptive";
export { ACTIVITIES, ACTIVITY_BY_ID } from "./engine/curriculum";
export {
  createProgress,
  normalizeProgress,
  updateSettings,
  type SettingsPatch,
} from "./engine/session";
export type {
  ActivityId,
  ActivityMeta,
  AgePreset,
  ProgressState,
  Tier,
} from "./engine/types";
export { DEFAULT_COVE_ASSET_BASE, coveAsset } from "./shared/assets";
export { Sound } from "./sound/sound";
