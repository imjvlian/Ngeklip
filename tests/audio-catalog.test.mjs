import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { drafts } from "../scripts/catalog-drafts.mjs";
import { hash, pack, wavDuration } from "../scripts/catalog.mjs";
import {
  catalogRoot,
  catalogPath,
  parseCatalog,
  stillListed,
} from "../src/audio-catalog.ts";
import { defaults, trackSchema } from "../src/audio.ts";
import { effects } from "../src/creator-assets.ts";
const { bytes, ...meta } = drafts().next().value;
const item = {
  ...meta,
  sha256: hash(bytes),
  type: "sound",
  version: 1,
  creator: "Ngeklip",
  license: "Ngeklip Originals",
  bytes: bytes.length,
  duration: wavDuration(bytes),
};
test("Catalog accepts only HTTPS roots without credentials and immutable relative files", () => {
  assert.equal(
    catalogRoot("https://example.com/bucket"),
    "https://example.com/bucket/",
  );
  for (const url of [
    "https://user:key@example.com",
    "http://example.com",
    "https://example.com/?key=x",
    "file:///",
  ])
    assert.equal(catalogRoot(url), undefined);
  assert.equal(catalogPath(item), "audio/" + item.sha256 + ".wav");
  const json = (items) => JSON.stringify({ version: 1, revision: 2, items });
  assert.throws(() => parseCatalog(json([item]), 3));
  assert.throws(() => parseCatalog(json([item, item])));
  for (const patch of [
    { id: "../test" },
    { url: "https://example.com" },
    { sha256: "123" },
    { duration: 0 },
    { bytes: 3e7 },
  ])
    assert.throws(() => parseCatalog(json([{ ...item, ...patch }])));
  assert.equal(parseCatalog(json([item])).items.length, 1);
  assert.equal(stillListed(item, parseCatalog(json([]))), false);
  assert.equal(stillListed(item, parseCatalog(json([item]))), true);
  assert.equal(
    stillListed(item, parseCatalog(json([{ ...item, version: 2 }]))),
    false,
  );
});
test("All draft patches produce unique bounded non-silent WAV files", () => {
  const seen = new Set();
  for (const { bytes } of drafts()) {
    assert.ok(wavDuration(bytes) > 0);
    assert.ok(bytes.subarray(44).some((v) => v !== 0));
    seen.add(hash(bytes));
  }
  assert.equal(seen.size, 192);
  assert.equal(seen.size + effects.length, 200);
});
test("Release rejects missing approval, bad evidence and changed bytes; strips internal records", (t) => {
  const dir = mkdtempSync(join(process.cwd(), ".catalog-test-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const record = {
    ...meta,
    sha256: item.sha256,
    type: item.type,
    version: 1,
    creator: "demo",
    license: item.license,
    source: "private-test-source",
    reviewer: "test",
    reviewedOn: "2025-01-01",
    evidence: "private-test-document",
    hosting: true,
    offline: true,
    editing: true,
    commercialExport: true,
    worldwide: true,
    perpetual: true,
    noCreditRequired: true,
    claimsCleared: true,
  };
  const file = join(dir, record.id + ".wav");
  const approve = (r) =>
    writeFileSync(
      join(dir, "approved.json"),
      JSON.stringify({ revision: 1, items: [r] }),
    );
  writeFileSync(file, bytes);
  for (const patch of [
    { offline: false },
    { evidence: "" },
    { sha256: "0".repeat(64) },
  ]) {
    approve({ ...record, ...patch });
    assert.throws(() => pack(dir));
  }
  approve(record);
  const ready = pack(dir);
  const json = readFileSync(join(ready, "catalog.json"), "utf8");
  assert.ok(!json.includes("private-test"));
  const { items } = parseCatalog(json);
  assert.equal(
    hash(readFileSync(join(ready, catalogPath(items[0])))),
    item.sha256,
  );
  assert.throws(() => pack(dir));
  const { duration, bytes: size, ...catalog } = items[0];
  const track = trackSchema.parse({
    ...defaults,
    uri: "audio:clip.wav",
    name: "FX",
    start: 0,
    duration,
    peaks: [],
    origin: "Ngeklip",
    catalog,
  });
  assert.equal(track.catalog.sha256, item.sha256);
});
