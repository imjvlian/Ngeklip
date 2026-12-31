import { projectPresets } from "./project-presets.ts";
import { community } from "./community.ts";
import { presets, type Preset } from "./presets.ts";

export const collections = [
  ["catalog", "Katalog"],
  ["favorites", "Favorit"],
  ["downloads", "Unduhan"],
] as const;

export type Collection = (typeof collections)[number][0];

export function templateCollections(
  downloadedIds: readonly string[],
  favoriteIds: readonly string[],
  personal: readonly Preset[],
): Record<Collection, Preset[]> {
  const downloads = community.filter((item) => downloadedIds.includes(item.id));
  const favorites = new Set(favoriteIds);
  return {
    catalog: [...projectPresets, ...presets, ...downloads],
    favorites: [
      ...presets,
      ...projectPresets,
      ...community,
      ...personal,
    ].filter((item) => favorites.has(item.id)),
    downloads,
  };
}
