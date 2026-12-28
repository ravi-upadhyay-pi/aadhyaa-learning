/** Asset URL helpers for Letter Cove images and phoneme recordings. */

export const DEFAULT_COVE_ASSET_BASE = "./cove";

/** Resolves a relative Letter Cove media path against the active mount prefix. */
export function coveAsset(rel: string, base = DEFAULT_COVE_ASSET_BASE): string {
  const cleanBase = base.replace(/\/+$/, "") || ".";
  return `${cleanBase}/${rel.replace(/^\/+/, "")}`;
}
