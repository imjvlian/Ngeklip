import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  manage,
  prepare,
  updateCatalog,
} from "../infra/aws/content/assets.mjs";
import { drafts } from "../scripts/catalog-drafts.mjs";
import { projectPresets } from "../src/project-presets.ts";
import { parseVisual } from "../src/visual-catalog.ts";

const meta = {
  id: "example",
  name: "Example",
  version: 1,
  license: "Ngeklip Originals",
  category: "Test",
  creator: "Test",
  tier: "free",
  type: "template",
};
const { title, style, edit } = projectPresets[0];
const data = Buffer.from(JSON.stringify({ version: 3, title, style, edit }));
const empty = { version: 1, revision: 0, items: [] };
const review = {
  source: "Private source",
  reviewer: "Private reviewer",
  evidence: "Private evidence",
  hosting: true,
  offline: true,
  editing: true,
  commercialExport: true,
  worldwide: true,
  perpetual: true,
  noCreditRequired: true,
  claimsCleared: true,
};
test("Local project template lifecycle with conditional mock CDN and private proof", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "ngeklip-local-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const bucket = new Map();
  const api = (body) =>
    manage(body, dir, {
      stack: async () => ({ Bucket: "local" }),
      get: async (_, key) => {
        if (!bucket.has(key)) throw { stderr: "(NoSuchKey)" };
        return { raw: bucket.get(key), etag: "current" };
      },
      put: async (_, key, body, etag) => {
        assert.equal(etag, bucket.has(key) ? "current" : undefined);
        bucket.set(key, body);
      },
    });
  const entry = await api({
    action: "stage",
    meta,
    data: data.toString("base64"),
  });
  const key = entry.key;
  assert.equal((await api({ action: "list" })).drafts.length, 1);
  const preview = await api({ action: "preview", key });
  assert.equal(JSON.parse(Buffer.from(preview.data, "base64")).title, title);
  const publish = {
    action: "publish",
    key,
    id: meta.id,
    sha256: entry.sha256,
    revision: 0,
    kind: "visual",
  };
  await assert.rejects(api(publish));
  assert.equal(bucket.size, 0);
  const live = await api({ ...publish, review });
  assert.equal(bucket.size, 2);
  assert.equal(live.items[0].sha256, entry.sha256);
  assert.ok(!bucket.get("visual.json").includes("Private"));
  await assert.rejects(api({ ...publish, review }));
  await assert.rejects(api({ ...publish, revision: 1, review }));
  await assert.rejects(
    api({ ...publish, revision: 1, action: "withdraw", sha256: "wrong" }),
  );
  await api({ ...publish, revision: 1, action: "withdraw" });
  assert.deepEqual(parseVisual(bucket.get("visual.json")).items, []);
  await api({ action: "discard", key });
  assert.deepEqual(await api({ action: "list" }), { drafts: [] });
  await assert.rejects(api({ action: "discard", key: "../config" }));
});
test("Premium and rewarded cannot enter public CDN, even with a forged request", () => {
  for (const tier of ["rewarded", "nova"]) {
    const asset = prepare({ ...meta, tier }, data);
    assert.throws(() =>
      updateCatalog(
        empty,
        {
          action: "publish",
          revision: 0,
          id: meta.id,
          sha256: asset.item.sha256,
          kind: "visual",
          tier: "free",
        },
        asset,
      ),
    );
  }
  assert.throws(() =>
    prepare(
      meta,
      Buffer.from(
        JSON.stringify({
          version: 3,
          title,
          style,
          edit,
          uri: "file:///private.mp4",
        }),
      ),
    ),
  );
});
test("WAV catalog stays compatible, images and animation have bounds", () => {
  const wav = drafts().next().value.bytes;
  for (const type of ["music", "sound"]) {
    const asset = prepare({ ...meta, type }, wav);
    assert.ok(asset.item.duration > 0);
    assert.equal(asset.kind, "audio");
  }
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  );
  const frame = "21f904000a0000002c0000000001000100000202440100";
  const gif = Buffer.from(
    "47494638396101000100800000000000ffffff" + frame + frame + "3b",
    "hex",
  );
  for (const [type, bytes] of [
    ["sticker", png],
    ["gif", gif],
  ]) {
    assert.equal(prepare({ ...meta, type }, bytes).kind, "visual");
    assert.throws(() => prepare({ ...meta, type }, bytes.subarray(0, -1)));
    assert.throws(() => prepare({ ...meta, type }, wav));
  }
  gif.writeUInt16LE(601, 23);
  assert.throws(() => prepare({ ...meta, type: "gif" }, gif));
});
test("Dashboard refreshes drafts after deleting and hides paid publication controls", async () => {
  const { runInNewContext } = await import("node:vm");
  const { readFileSync } = await import("node:fs");
  const node = () => ({
    children: [],
    append(child) {
      this.children.push(child);
    },
    prepend() {},
    replaceChildren() {
      this.children = [];
    },
  });
  const nodes = new Map();
  const el = (id) => {
    if (!nodes.has(id)) nodes.set(id, node());
    return nodes.get(id);
  };
  let select;
  let records = [{ key: "demo", meta: { ...meta, tier: "nova" } }];
  runInNewContext(
    readFileSync(
      new URL("../infra/aws/content/assets.js", import.meta.url),
      "utf8",
    ),
    {
      el,
      confirm: () => true,
      document: {
        createElement: node,
        querySelector: () => ({
          addEventListener: (name, fn) => {
            select = fn;
          },
        }),
      },
      request: async (url, input) => {
        if (input.action === "discard") records = [];
        return { drafts: records };
      },
    },
  );
  await select();
  const buttons = el("drafts").children[0].children;
  assert.deepEqual(
    buttons.map((b) => b.textContent),
    ["Pratinjau", "Hapus draf"],
  );
  await buttons[1].onclick();
  assert.equal(el("drafts").textContent, "Belum ada draf.");
});
