import { createContext, useContext } from "solid-js";
import { DEFAULT_STORY_ASSET_BASE } from "../../model/engine";

export const StoryAssetBaseContext = createContext<string>(DEFAULT_STORY_ASSET_BASE);

export function useStoryAssetBase(): string {
  return useContext(StoryAssetBaseContext);
}
