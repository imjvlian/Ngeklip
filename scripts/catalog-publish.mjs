import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { parseEnv } from "node:util";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { hash, reviewedCatalog, wavDuration } from "./catalog.mjs";
import { drafts } from "./catalog-drafts.mjs";
import {
  parseCatalog,
  stillListed,
  catalogPath,
} from "../src/audio-catalog.ts";
const bucket = "ngeklip-audio";
const empty = { version: 1, revision: 1, items: [] };
export function validateUpdate(before, next) {
  if (next.revision <= before.revision)
    throw Error("Increase catalog revision");
  for (const item of next.items) {
    const prev = before.items.find((a) => a.id === item.id);
    if (
      prev &&
      (item.version < prev.version ||
        (item.version === prev.version && prev.sha256 !== item.sha256))
    )
      throw Error("Increase asset version: " + item.id);
  }
}
function checked(result) {
  if (result.error)
    throw Error("Storage: " + (result.error.statusCode ?? result.error.name));
  return result.data;
}
async function main() {
  const action = process.argv[2];
  if (!["probe", "publish"].includes(action))
    throw Error("Choose probe or publish");
  const ref = readFileSync("supabase/.temp/project-ref", "utf8").trim();
  const url = "https://" + ref + ".supabase.co";
  const env = parseEnv(readFileSync(".env.local", "utf8"));
  if (
    !/^[a-z0-9]{20}$/.test(ref) ||
    env.EXPO_PUBLIC_SUPABASE_URL !== url ||
    JSON.parse(readFileSync("supabase/.temp/linked-project.json", "utf8"))
      .name !== "Ngeklip"
  )
    throw Error("Wrong project");
  const root = url + "/storage/v1/object/public/" + bucket + "/";
  if (action === "publish" && env.EXPO_PUBLIC_NGEKLIP_CATALOG !== root)
    throw Error("Catalog URL mismatch");
  const key = readFileSync(0, "utf8").trim();
  if (!key.startsWith("sb_secret_"))
    throw Error("Missing Storage admin key on stdin");
  const storage = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) => fetch(input, { ...init, redirect: "error" }),
    },
  }).storage;
  const buckets = checked(await storage.listBuckets());
  const existing = buckets.find((b) => b.id === bucket);
  if (!existing && action === "probe") {
    checked(
      await storage.createBucket(bucket, {
        public: true,
        fileSizeLimit: 25165824,
        allowedMimeTypes: ["audio/wav", "application/json"],
      }),
    );
    console.log("Created public audio bucket");
  } else if (!existing?.public) throw Error("Public bucket required");
  const client = storage.from(bucket);
  async function upload(path, bytes, upsert = false) {
    const wav = path.endsWith(".wav");
    checked(
      await client.upload(path, bytes, {
        upsert,
        contentType: wav ? "audio/wav" : "application/json",
        cacheControl: wav && !path.startsWith("probe-") ? "31536000" : "0",
      }),
    );
  }
  async function read(path) {
    const response = await fetch(root + path + "?check=" + randomUUID(), {
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw Error("Public check failed: " + response.status);
    return Buffer.from(await response.arrayBuffer());
  }
  async function manifest(prefix = "") {
    return parseCatalog((await read(prefix + "catalog.json")).toString("utf8"));
  }
  async function putManifest(prefix, data, upsert) {
    const body = Buffer.from(JSON.stringify(data));
    const normalized = parseCatalog(body.toString());
    await upload(prefix + "catalog.json", body, upsert);
    const actual = await manifest(prefix);
    if (JSON.stringify(normalized) !== JSON.stringify(actual))
      throw Error("Published revision mismatch");
    return actual;
  }
  if (action === "probe") {
    const listing = checked(await client.list("", { search: "catalog.json" }));
    if (!listing.some((o) => o.name === "catalog.json"))
      await putManifest("", empty, false);
    const live = await manifest();
    console.log("Public catalog", live.revision, live.items.length);
    const prefix = "probe-" + randomUUID() + "/";
    const { bytes } = drafts().next().value;
    const test = {
      id: "probe",
      name: "Uji",
      category: "Uji",
      creator: "Ngeklip",
      type: "sound",
      version: 1,
      license: "Ngeklip Originals",
      duration: wavDuration(bytes),
      sha256: hash(bytes),
      bytes: bytes.length,
    };
    const path = prefix + catalogPath(test);
    try {
      await upload(path, bytes);
      if (hash(await read(path)) !== test.sha256)
        throw Error("Public WAV mismatch");
      const initial = await putManifest(
        prefix,
        { ...empty, items: [test] },
        false,
      );
      const next = await putManifest(prefix, { ...empty, revision: 2 }, true);
      if (!stillListed(test, initial) || stillListed(test, next))
        throw Error("Withdrawal failed");
      console.log("Public WAV, revision update and withdrawal verified");
    } finally {
      checked(await client.remove([path, prefix + "catalog.json"]));
      if (
        checked(await client.list(prefix + "audio")).length ||
        checked(await client.list(prefix)).some(
          (o) => o.name === "catalog.json",
        )
      )
        throw Error("Check probe cleanup");
      console.log("Probe removed");
    }
    return;
  }
  const { dir, catalog, json } = reviewedCatalog(
    resolve("dist/catalog-review"),
  );
  if (readFileSync(join(dir, "catalog.json"), "utf8") !== json)
    throw Error("Rebuild reviewed package");
  const before = await manifest();
  validateUpdate(before, catalog);
  for (const item of catalog.items) {
    const path = catalogPath(item);
    const data = readFileSync(join(dir, path));
    if (hash(data) !== item.sha256) throw Error("Invalid audio " + item.id);
    const listed = checked(await client.list("audio", { search: item.sha256 }));
    if (!listed.some((o) => o.name === item.sha256 + ".wav"))
      await upload(path, data);
    if (hash(await read(path)) !== item.sha256)
      throw Error("Remote WAV mismatch");
  }
  if ((await manifest()).revision !== before.revision)
    throw Error("Remote revision changed");
  await putManifest("", catalog, true);
  console.log("Published", catalog.revision, catalog.items.length);
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main().catch((error) => {
    console.error(
      error.name === "ZodError" ? "Invalid release data" : error.message,
    );
    process.exitCode = 1;
  });
}
