import { z } from "zod";
import { randomUUID } from "node:crypto";
import { crc32 } from "node:zlib";
import { join } from "node:path";
import { homedir } from "node:os";
import { mkdir, readFile, writeFile, readdir, unlink } from "node:fs/promises";
import { hash, wavDuration } from "../../../scripts/catalog.mjs";
import {
  assetInfo,
  catalogPath,
  catalogItem,
  parseCatalog,
} from "../../../src/audio-catalog.ts";
import { savedTemplateSchema } from "../../../src/edit-template.ts";
import {
  visualItem,
  visualPath,
  parseVisual,
} from "../../../src/visual-catalog.ts";
import { stack, get, put, aws, privateStore } from "./storage.mjs";
import { managePrivate } from "./private-catalog.mjs";

const local = join(homedir(), ".ngeklip", "assets");
const uid = z.uuid();
const meta = assetInfo.extend({
  type: z.enum(["music", "sound", "sticker", "gif", "template"]),
  tier: z.enum(["free", "rewarded", "nova"]),
});
const review = z.strictObject({
  reviewer: z.string().trim().min(1).max(100),
  source: z.string().trim().min(1).max(500),
  evidence: z.string().trim().min(1).max(500),
  hosting: z.literal(true),
  offline: z.literal(true),
  editing: z.literal(true),
  commercialExport: z.literal(true),
  worldwide: z.literal(true),
  perpetual: z.literal(true),
  noCreditRequired: z.literal(true),
  claimsCleared: z.literal(true),
});
function check(ok) {
  if (!ok) throw Error("Invalid asset");
}
function dimensions(w, h) {
  check(w > 0 && h > 0 && w <= 1280 && h <= 1280);
}
function image(bytes, type) {
  check(bytes.length <= 4194304);
  if (type === "sticker") {
    check(bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a");
    dimensions(bytes.readUInt32BE(16), bytes.readUInt32BE(20));
    let data = false;
    for (let p = 8; p < bytes.length; ) {
      const size = bytes.readUInt32BE(p),
        name = bytes.toString("latin1", p + 4, p + 8);
      check(
        p === 8
          ? name === "IHDR" && size === 13
          : [
              "PLTE",
              "IDAT",
              "IEND",
              "tRNS",
              "sRGB",
              "gAMA",
              "pHYs",
              "cHRM",
              "bKGD",
            ].includes(name),
      );
      check(
        p + 12 + size <= bytes.length &&
          crc32(bytes.subarray(p + 4, p + 8 + size)) ===
            bytes.readUInt32BE(p + 8 + size),
      );
      p += 12 + size;
      if (name === "IDAT") data = true;
      if (name === "IEND") {
        check(data && p === bytes.length && size === 0);
        return;
      }
    }
  } else {
    check(/^GIF8[79]a$/.test(bytes.toString("latin1", 0, 6)));
    const w = bytes.readUInt16LE(6),
      h = bytes.readUInt16LE(8);
    dimensions(w, h);
    const palette = (b) => (b & 128 ? 3 * (2 << (b & 7)) : 0);
    let p = 13 + palette(bytes[10]),
      duration = 0,
      frames = 0;
    function blocks() {
      while (p < bytes.length) {
        const n = bytes[p++];
        if (!n) return;
        p += n;
      }
      throw Error();
    }
    while (p < bytes.length) {
      const tag = bytes[p++];
      if (tag === 59) {
        check(
          p === bytes.length && frames > 1 && duration > 0 && duration <= 600,
        );
        return;
      }
      if (tag === 33) {
        const kind = bytes[p++];
        if (kind === 249) {
          check(bytes[p] === 4);
          duration += bytes.readUInt16LE(p + 2);
        } else
          check(
            kind === 255 &&
              bytes[p] === 11 &&
              bytes.toString("latin1", p + 1, p + 12) === "NETSCAPE2.0",
          );
        blocks();
      } else {
        check(tag === 44 && ++frames <= 300);
        const width = bytes.readUInt16LE(p + 4),
          height = bytes.readUInt16LE(p + 6);
        dimensions(width, height);
        check(
          bytes.readUInt16LE(p) + width <= w &&
            bytes.readUInt16LE(p + 2) + height <= h,
        );
        p += 9 + palette(bytes[p + 8]);
        check(bytes[p] >= 2 && bytes[p++] <= 8);
        blocks();
      }
    }
  }
  throw Error("Invalid image");
}
export function prepare(input, bytes) {
  const { tier, ...info } = meta.parse(input);
  check(bytes.length <= 24 * 1024 * 1024);
  const audio = ["music", "sound"].includes(info.type);
  if (info.type === "template") {
    check(bytes.length <= 262144);
    bytes = Buffer.from(
      JSON.stringify(
        savedTemplateSchema.parse(JSON.parse(bytes.toString("utf8"))),
      ),
    );
  } else if (!audio) image(bytes, info.type);
  const detail = { ...info, bytes: bytes.length, sha256: hash(bytes) };
  const item = audio
    ? catalogItem.parse({ ...detail, duration: wavDuration(bytes) })
    : visualItem.parse(detail);
  return { tier, item, bytes, kind: audio ? "audio" : "visual" };
}
export function updateCatalog(before, command, asset) {
  check(before.revision === command.revision);
  const old = before.items.find((i) => i.id === command.id);
  const items = before.items.filter((i) => i.id !== command.id);
  if (command.action === "withdraw")
    check(old && old.sha256 === command.sha256);
  else {
    check(
      command.action === "publish" &&
        asset.tier === "free" &&
        asset.kind === command.kind &&
        asset.item.id === command.id &&
        asset.item.sha256 === command.sha256,
    );
    check(!old || old.version < asset.item.version);
    check(!items.some((i) => i.sha256 === asset.item.sha256));
    items.push(asset.item);
  }
  const raw = JSON.stringify({
    version: 1,
    revision: before.revision + 1,
    items,
  });
  check(Buffer.byteLength(raw) <= 262144);
  return (command.kind === "audio" ? parseCatalog : parseVisual)(raw);
}

async function live(Bucket, kind, get) {
  const key = kind === "audio" ? "catalog.json" : "visual.json";
  try {
    const { raw, etag } = await get(Bucket, key);
    check(etag);
    return {
      key,
      etag,
      data: (kind === "audio" ? parseCatalog : parseVisual)(raw),
    };
  } catch (e) {
    if (kind !== "visual" || !e.stderr?.includes("(NoSuchKey)")) throw e;
    return { key, data: { version: 1, revision: 0, items: [] } };
  }
}
async function load(key, folder) {
  const path = join(folder, uid.parse(key));
  const record = JSON.parse(await readFile(path + ".json", "utf8"));
  const asset = prepare(record.meta, await readFile(path + ".bin"));
  check(asset.item.sha256 === record.sha256);
  return asset;
}
export async function manage(
  body,
  folder = local,
  store = { stack, get, put, aws, privateStore },
) {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  if (body.action === "stage") {
    const asset = prepare(
      body.meta,
      Buffer.from(z.string().parse(body.data), "base64"),
    );
    const key = randomUUID(),
      path = join(folder, key);
    const record = {
      key,
      meta: meta.parse(body.meta),
      sha256: asset.item.sha256,
    };
    await writeFile(path + ".bin", asset.bytes, { flag: "wx", mode: 0o600 });
    try {
      await writeFile(path + ".json", JSON.stringify(record), {
        flag: "wx",
        mode: 0o600,
      });
    } catch (e) {
      await unlink(path + ".bin");
      throw e;
    }
    return record;
  }
  if (body.action === "list") {
    const drafts = [];
    for (const name of await readdir(folder)) {
      if (!name.endsWith(".json") || !uid.safeParse(name.slice(0, -5)).success)
        continue;
      const record = JSON.parse(await readFile(join(folder, name), "utf8"));
      drafts.push(record);
    }
    return { drafts };
  }
  if (body.action === "preview") {
    const asset = await load(body.key, folder);
    return { data: asset.bytes.toString("base64"), type: asset.item.type };
  }
  if (body.action === "discard") {
    const path = join(folder, uid.parse(body.key));
    await unlink(path + ".json");
    await unlink(path + ".bin");
    return {};
  }
  const kind = z.enum(["audio", "visual", "private"]).parse(body.kind);
  const asset = body.action === "publish" ? await load(body.key, folder) : null;
  if (asset) check((asset.tier !== "free") === (kind === "private"));
  const { Bucket } = await store.stack();
  async function record() {
    const proof = review.parse(body.review);
    const receipt = {
      ...proof,
      reviewedOn: new Date().toISOString(),
      item: asset.item,
      tier: asset.tier,
    };
    const privateDir = join(folder, "reviews");
    await mkdir(privateDir, { recursive: true, mode: 0o700 });
    await writeFile(
      join(privateDir, randomUUID() + ".json"),
      JSON.stringify(receipt),
      { mode: 0o600, flag: "wx" },
    );
  }
  if (kind === "private")
    return managePrivate(store.privateStore, Bucket, body, asset, record);
  const { key, data, etag } = await live(Bucket, kind, store.get);
  if (body.action === "live") return data;
  const next = updateCatalog(data, body, asset);
  if (asset) {
    await record();
    const path = (kind === "audio" ? catalogPath : visualPath)(asset.item);
    try {
      await store.put(Bucket, path, asset.bytes);
    } catch {
      const existing = await store.aws(
        "s3api",
        "head-object",
        "--bucket",
        Bucket,
        "--key",
        "public/" + path,
        "--checksum-mode",
        "ENABLED",
      );
      check(
        existing.ChecksumSHA256 ===
          Buffer.from(asset.item.sha256, "hex").toString("base64"),
      );
    }
  }
  await store.put(Bucket, key, JSON.stringify(next), etag);
  return next;
}
