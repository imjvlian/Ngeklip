import { z } from "zod";
import { catalogItem, catalogPath } from "../../../src/audio-catalog.ts";
import { visualItem, visualPath } from "../../../src/visual-catalog.ts";
import { hash } from "../../../scripts/catalog.mjs";

const schema = z
  .strictObject({
    version: z.literal(1),
    revision: z.int().positive(),
    items: z
      .array(
        z.strictObject({
          tier: z.enum(["rewarded", "nova"]),
          item: z.union([catalogItem, visualItem]),
        }),
      )
      .max(500),
  })
  .refine(
    (m) => new Set(m.items.map((e) => e.item.id)).size === m.items.length,
  );
const manifest = "catalog.json";
export const privatePath = (item) =>
  ["music", "sound"].includes(item.type) ? catalogPath(item) : visualPath(item);

export async function privateCatalog(store, bucket) {
  const obj = await store.read(bucket, manifest);
  if (!obj) return { data: { version: 1, revision: 0, items: [] } };
  if (!obj.etag || obj.raw.length > 524288) throw Error("Invalid catalog");
  return {
    data: schema.parse(JSON.parse(obj.raw.toString("utf8"))),
    etag: obj.etag,
  };
}

export async function managePrivate(store, bucket, cmd, asset, record) {
  const { data, etag } = await privateCatalog(store, bucket);
  if (cmd.action === "live") return data;
  const old = data.items.find((e) => e.item.id === cmd.id);
  if (data.revision !== cmd.revision) throw Error("Conflict");
  const items = data.items.filter((e) => e !== old);
  if (cmd.action === "withdraw") {
    if (!old || cmd.sha256 !== old.item.sha256) throw Error("Missing asset");
  } else {
    if (
      cmd.action !== "publish" ||
      !asset ||
      asset.tier !== cmd.tier ||
      asset.tier === "free" ||
      asset.item.id !== cmd.id ||
      asset.item.sha256 !== cmd.sha256 ||
      hash(asset.bytes) !== cmd.sha256 ||
      (old && asset.item.version <= old.item.version) ||
      items.some((e) => e.item.sha256 === cmd.sha256)
    )
      throw Error("Invalid private publication");
    items.push({ tier: asset.tier, item: asset.item });
  }
  const next = schema.parse({ version: 1, revision: data.revision + 1, items });
  const body = Buffer.from(JSON.stringify(next));
  if (body.length > 524288) throw Error("Too large");
  if (asset) {
    await record();
    const key = privatePath(asset.item);
    if (!(await store.write(bucket, key, asset.bytes))) {
      const obj = await store.read(bucket, key);
      if (!obj || hash(obj.raw) !== cmd.sha256) throw Error("Integrity");
    }
  }
  if (!(await store.write(bucket, manifest, body, etag)))
    throw Error("Conflict");
  return next;
}
