import { createHash } from "node:crypto";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  renameSync,
  realpathSync,
  statSync,
} from "node:fs";
import { join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import {
  assetInfo,
  catalogPath,
  parseCatalog,
  digest,
} from "../src/audio-catalog.ts";

export const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
// Only accept canonical PCM16 WAV files. Never publish embedded metadata.
export function wavDuration(b) {
  const channels = b.readUInt16LE(22),
    rate = b.readUInt32LE(24);
  if (
    b.toString("ascii", 0, 4) !== "RIFF" ||
    b.toString("ascii", 8, 16) !== "WAVEfmt " ||
    b.readUInt32LE(4) !== b.length - 8 ||
    b.readUInt32LE(16) !== 16 ||
    b.readUInt16LE(20) !== 1 ||
    ![1, 2].includes(channels) ||
    rate < 16000 ||
    rate > 48000 ||
    b.readUInt32LE(28) !== rate * channels * 2 ||
    b.readUInt16LE(32) !== channels * 2 ||
    b.readUInt16LE(34) !== 16 ||
    b.toString("ascii", 36, 40) !== "data" ||
    b.readUInt32LE(40) !== b.length - 44 ||
    (b.length - 44) % (2 * channels)
  )
    throw Error("Expected canonical PCM16 WAV");
  return Math.round((1000 * (b.length - 44)) / (rate * channels * 2));
}
const review = assetInfo.extend({
  sha256: digest,
  reviewer: z.string().trim().min(1),
  reviewedOn: z.iso.date(),
  source: z.string().trim().min(1),
  evidence: z.string().trim().min(1),
  hosting: z.literal(true),
  offline: z.literal(true),
  editing: z.literal(true),
  commercialExport: z.literal(true),
  worldwide: z.literal(true),
  perpetual: z.literal(true),
  noCreditRequired: z.literal(true),
  claimsCleared: z.literal(true),
});
export function reviewedCatalog(root) {
  const raw = JSON.parse(readFileSync(join(root, "approved.json"), "utf8"));
  const { revision, items } = z
    .strictObject({
      revision: z.int().positive(),
      items: z.array(review).max(500),
      withdrawAll: z.literal(true).optional(),
    })
    .refine((v) =>
      v.items.length === 0
        ? v.withdrawAll === true
        : v.withdrawAll === undefined,
    )
    .parse(raw);
  const dir = join(root, "release-" + revision);

  const files = new Map();
  const catalog = {
    version: 1,
    revision,
    items: items.map((r) => {
      const path = realpathSync(join(root, r.id + ".wav"));
      if (
        !path.startsWith(realpathSync(root) + sep) ||
        statSync(path).size > 24 * 1024 * 1024
      )
        throw Error(r.id);
      const data = readFileSync(path);
      if (
        hash(data) !== r.sha256 ||
        files.has(r.sha256) ||
        r.reviewedOn > new Date().toISOString().slice(0, 10)
      )
        throw Error("Review mismatch " + r.id);
      files.set(r.sha256, path);
      return {
        ...assetInfo.strip().parse(r),
        sha256: r.sha256,
        bytes: data.length,
        duration: wavDuration(data),
      };
    }),
  };
  const json = JSON.stringify(catalog);
  parseCatalog(json);
  if (Buffer.byteLength(json) > 262144) throw Error("Manifest too large");
  return { dir, files, catalog, json };
}
export function pack(root) {
  const { dir, files, catalog, json } = reviewedCatalog(root);
  if (existsSync(dir)) throw Error("Revision already built");
  const tmp = dir + "-building";
  mkdirSync(tmp);
  mkdirSync(join(tmp, "audio"));
  for (const a of catalog.items) {
    const bytes = readFileSync(files.get(a.sha256));
    if (hash(bytes) !== a.sha256) throw Error("Changed after review");
    writeFileSync(join(tmp, catalogPath(a)), bytes);
  }
  writeFileSync(join(tmp, "catalog.json"), json);
  renameSync(tmp, dir);
  return dir;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
  console.log(pack(resolve(process.argv[2] ?? "dist/catalog-review")));
