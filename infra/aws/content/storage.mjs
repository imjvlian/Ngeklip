import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { join, resolve } from "node:path";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { defaults, readConfig } from "../../../src/content-config.ts";
import { parseCatalog, catalogPath } from "../../../src/audio-catalog.ts";
import { reviewedCatalog, hash } from "../../../scripts/catalog.mjs";
import { validateUpdate } from "../../../scripts/catalog-publish.mjs";
const win = join(
  process.env.LOCALAPPDATA || "",
  "Programs/Amazon/AWSCLIV2/aws.exe",
);
const exe = process.platform === "win32" && existsSync(win) ? win : "aws";
export async function aws(...args) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) =>
        !/^(NGEKLIP_|SUPABASE_|EXPO_|GOOGLE_|FCM_|FIREBASE_)/i.test(name),
    ),
  );
  const { stdout } = await promisify(execFile)(
    exe,
    [
      "--profile",
      "ngeklip-dev",
      "--region",
      ["freetier", "budgets"].includes(args[0])
        ? "us-east-1"
        : "ap-southeast-2",
      "--no-cli-pager",
      "--output",
      "json",
      ...args,
    ],
    { windowsHide: true, timeout: 30000, env },
  );
  return JSON.parse(stdout || "{}");
}
export async function stack() {
  const info = await aws(
    "cloudformation",
    "describe-stacks",
    "--stack-name",
    "ngeklip-content-beta",
  );
  const { Bucket, ContentUrl } = Object.fromEntries(
    info.Stacks[0].Outputs.map((x) => [x.OutputKey, x.OutputValue]),
  );
  if (
    !/^ngeklip-content-beta-origin-[a-z0-9]+$/.test(Bucket) ||
    !/^https:\/\/[a-z0-9]+\.cloudfront\.net\/public\/$/.test(ContentUrl)
  )
    throw Error("Stack belum siap");
  return { Bucket, ContentUrl };
}
async function temp(fn) {
  const dir = await mkdtemp(join(tmpdir(), "ngeklip-"));
  try {
    return await fn(join(dir, "body"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
export function objectKey(scope, key) {
  const common =
    /^(catalog\.json|audio\/[a-f0-9]{64}\.wav|visual\/[a-f0-9]{64}\.(png|gif|json))$/;
  const allowed =
    scope === "public"
      ? /^(config|visual)\.json$/
      : /^(tickets\/[a-f0-9]{32}|events\/[a-f0-9]{64})\.json$/;
  if (
    !["public", "private"].includes(scope) ||
    typeof key !== "string" ||
    !(common.test(key) || allowed.test(key))
  )
    throw Error("Jalur aset tidak valid");
  return scope + "/" + key;
}
export async function get(bucket, key) {
  return readObject(bucket, objectKey("public", key), "utf8");
}
async function readObject(bucket, key, encoding) {
  return temp(async (path) => {
    const res = await aws(
      "s3api",
      "get-object",
      "--bucket",
      bucket,
      "--key",
      key,
      path,
    );
    return { raw: await readFile(path, encoding), etag: res.ETag };
  });
}
export async function put(bucket, key, body, etag) {
  return writeObject(bucket, objectKey("public", key), body, etag);
}
async function writeObject(bucket, key, body, etag) {
  const audio = key.endsWith(".wav");
  return temp(async (file) => {
    await writeFile(file, body);
    return aws(
      "s3api",
      "put-object",
      "--bucket",
      bucket,
      "--key",
      key,
      "--body",
      file,
      "--checksum-algorithm",
      "SHA256",
      "--content-type",
      audio
        ? "audio/wav"
        : key.endsWith(".gif")
          ? "image/gif"
          : key.endsWith(".png")
            ? "image/png"
            : "application/json",
      "--cache-control",
      key.startsWith("private/")
        ? "private,no-store"
        : audio
          ? "public,max-age=3600"
          : "public,max-age=60",
      ...(etag ? ["--if-match", etag] : ["--if-none-match", "*"]),
    );
  });
}
export const privateStore = {
  async read(bucket, key) {
    try {
      return await readObject(bucket, objectKey("private", key));
    } catch (e) {
      if (e.stderr?.includes("(NoSuchKey)")) return null;
      throw e;
    }
  },
  async write(bucket, key, bytes, etag) {
    try {
      await writeObject(bucket, objectKey("private", key), bytes, etag);
      return true;
    } catch (e) {
      if (
        e.stderr?.includes("(PreconditionFailed)") ||
        e.stderr?.includes("(412)")
      )
        return false;
      throw e;
    }
  },
};
export async function snapshot() {
  const { Bucket, ContentUrl } = await stack();
  const [a, b] = await Promise.all([
    get(Bucket, "config.json"),
    get(Bucket, "catalog.json"),
  ]);
  return {
    url: ContentUrl,
    config: readConfig(a.raw),
    catalog: parseCatalog(b.raw),
  };
}
export async function save(input) {
  const config = readConfig(JSON.stringify(input));
  const { Bucket } = await stack();
  const before = await get(Bucket, "config.json");
  if (config.revision !== readConfig(before.raw).revision + 1)
    throw Error("Revision conflict");
  await put(Bucket, "config.json", JSON.stringify(config), before.etag);
  return config;
}
async function main() {
  const { Bucket, ContentUrl } = await stack();
  if (process.argv[2] === "init") {
    const existing = await aws(
      "s3api",
      "list-objects-v2",
      "--bucket",
      Bucket,
      "--prefix",
      "public/",
    );
    for (const [key, data] of [
      ["config.json", defaults],
      ["catalog.json", { version: 1, revision: 1, items: [] }],
    ]) {
      if (!existing.Contents?.some((o) => o.Key === key))
        await put(Bucket, key, JSON.stringify(data));
    }
  } else if (process.argv[2] === "publish") {
    const { files, catalog, json } = reviewedCatalog(
      resolve("dist/catalog-review"),
    );
    const before = await get(Bucket, "catalog.json");
    validateUpdate(parseCatalog(before.raw), catalog);
    for (const item of catalog.items) {
      const bytes = await readFile(files.get(item.sha256));
      if (hash(bytes) !== item.sha256) throw Error("Changed after review");
      const key = catalogPath(item);
      try {
        await put(Bucket, key, bytes);
      } catch (e) {
        const head = await aws(
          "s3api",
          "head-object",
          "--bucket",
          Bucket,
          "--key",
          "public/" + key,
          "--checksum-mode",
          "ENABLED",
        );
        if (
          head.ChecksumSHA256 !==
          Buffer.from(item.sha256, "hex").toString("base64")
        )
          throw e;
      }
    }
    await put(Bucket, "catalog.json", json, before.etag);
  }
  const state = await snapshot();
  console.log(
    ContentUrl,
    "Config",
    state.config.revision,
    "Catalog",
    state.catalog.revision,
    "Items",
    state.catalog.items.length,
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
  main().catch((e) => {
    console.error(e.stderr?.slice(0, 300) || e.message);
    process.exitCode = 1;
  });
