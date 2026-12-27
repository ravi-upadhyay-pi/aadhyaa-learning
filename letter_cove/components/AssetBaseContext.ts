import { createContext, useContext } from "solid-js";
import { DEFAULT_COVE_ASSET_BASE } from "../shared/assets";

export const CoveAssetBaseContext = createContext<string>(DEFAULT_COVE_ASSET_BASE);

export function useCoveAssetBase(): string {
  return useContext(CoveAssetBaseContext);
}
