import { createContext, useContext } from "solid-js";
import { DEFAULT_COVE_ASSET_BASE } from "../shared/assets";

/** Provides the static media URL prefix to nested Letter Cove boards and menus. */
export const CoveAssetBaseContext = createContext<string>(DEFAULT_COVE_ASSET_BASE);

/** Reads the active Letter Cove asset base prefix from Solid context. */
export function useCoveAssetBase(): string {
  return useContext(CoveAssetBaseContext);
}
