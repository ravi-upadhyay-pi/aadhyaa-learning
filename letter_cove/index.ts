export { LetterCoveApp, type LetterCoveAppProps } from "./App";
export { ParentModal, type ParentModalProps, type ParentWordLang } from "./components/ParentModal";
export type { WorldAssets } from "./controller/useCoveController";
export {
  activeTier,
  activityAccuracy,
  promotionStreakTarget,
  weakItemsForActivity,
} from "./engine/adaptive";
export { ACTIVITIES, ACTIVITY_BY_ID, TIER_LABELS, activityPreviewImage } from "./engine/curriculum";
export {
  createProgress,
  normalizeProgress,
  updateSettings,
  type SettingsPatch,
} from "./engine/session";
export type {
  ActivityCategory,
  ActivityId,
  ActivityMastery,
  ActivityMeta,
  AgePreset,
  ItemStat,
  ProgressState,
  Tier,
  TierTransition,
  WorldId,
} from "./engine/types";
export { DEFAULT_COVE_ASSET_BASE, coveAsset } from "./shared/assets";
export { Sound, type SoundOptions } from "./sound/sound";
