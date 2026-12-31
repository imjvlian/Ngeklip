import { z } from "zod";

export const catalogKey = z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/);
export const digest = z.string().regex(/^[a-f0-9]{64}$/);
export const assetInfo = z.strictObject({
  id: catalogKey,
  version: z.int().positive(),
  name: z.string().trim().min(1).max(80),
  type: z.enum(["music", "sound"]),
  category: z.string().trim().min(1).max(32),
  creator: z.string().trim().min(1).max(72),
  license: z.enum(["Ngeklip Originals", "CC0-1.0", "Licensed"]),
});
export const catalogItem = assetInfo.extend({
  bytes: z
    .int()
    .min(46)
    .max(24 * 1024 * 1024),
  sha256: digest,
  duration: z.int().positive().max(600000),
});
export type CatalogItem = z.infer<typeof catalogItem>;
export const catalogSchema = z
  .strictObject({
    version: z.literal(1),
    revision: z.int().positive(),
    items: z.array(catalogItem).max(500),
  })
  .refine(({ items }) => new Set(items.map((a) => a.id)).size === items.length);

export function catalogRoot(value?: string) {
  if (!value) return;
  try {
    const u = new URL(value);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.search ||
      u.hash
    )
      return;
    return u.origin + u.pathname.replace(/\/+$/, "") + "/";
  } catch {
    return;
  }
}
export const catalogPath = (a: CatalogItem) => "audio/" + a.sha256 + ".wav";
export function parseCatalog(raw: string, minimum = 0) {
  if (raw.length > 256 * 1024) throw Error("Katalog terlalu besar.");
  const data = catalogSchema.parse(JSON.parse(raw));
  if (data.revision < minimum) throw Error("Versi katalog sudah lama.");
  return data;
}

export function nextCatalog(
  raw: string,
  previous?: ReturnType<typeof parseCatalog>,
) {
  const next = parseCatalog(raw, previous?.revision);
  if (
    previous &&
    next.revision === previous.revision &&
    JSON.stringify(next) !== JSON.stringify(catalogSchema.parse(previous))
  )
    throw Error("Isi revisi katalog berubah.");
  return next;
}
export function stillListed(
  asset: Pick<CatalogItem, "id" | "version" | "sha256">,
  manifest?: z.infer<typeof catalogSchema>,
) {
  return (
    !manifest ||
    manifest.items.some(
      (item) =>
        item.id === asset.id &&
        item.version === asset.version &&
        item.sha256 === asset.sha256,
    )
  );
}
