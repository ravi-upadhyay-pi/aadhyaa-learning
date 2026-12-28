import { createContext, useContext } from "solid-js";
import { DEFAULT_STORY_ASSET_BASE } from "../../model/engine";

/** Provides the Storytime media URL prefix to nested stage layers and story cards. */
export const StoryAssetBaseContext = createContext<string>(DEFAULT_STORY_ASSET_BASE);

/** Reads the active Storytime asset base URL from Solid context. */
export function useStoryAssetBase(): string {
  return useContext(StoryAssetBaseContext);
}
