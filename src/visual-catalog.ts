import { z } from "zod";
import { assetInfo, digest } from "./audio-catalog.ts";
export const visualItem = assetInfo
  .extend({
    type: z.enum(["sticker", "gif", "template"]),
    bytes: z.int().min(46).max(4194304),
    sha256: digest,
  })
  .refine((a) => a.type !== "template" || a.bytes <= 262144);
export type VisualItem = z.infer<typeof visualItem>;
export const extensions = {
  sticker: "png",
  gif: "gif",
  template: "json",
} as const;
export const visualPath = (a: VisualItem) =>
  "visual/" + a.sha256 + "." + extensions[a.type];
export function parseVisual(raw: string) {
  if (raw.length > 262144) throw Error("Katalog terlalu besar");
  return z
    .strictObject({
      version: z.literal(1),
      revision: z.int().positive(),
      items: z.array(visualItem).max(500),
    })
    .refine((c) => new Set(c.items.map((i) => i.id)).size === c.items.length)
    .parse(JSON.parse(raw));
}
