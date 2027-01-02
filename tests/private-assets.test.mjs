import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  fixture,
  simulateAccess,
} from "../infra/aws/content/private-simulation.mjs";
import {
  managePrivate,
  privatePath,
} from "../infra/aws/content/private-catalog.mjs";
import { manage } from "../infra/aws/content/assets.mjs";
import { initialStyle } from "../src/clip.ts";

test("Private simulation enforces eligibility and one conditional redemption", async () => {
  const rows = await simulateAccess();
  assert.equal(rows.length, 10);
  for (const row of rows) assert.ok(row.ok, row.label);
});
test("One LevelPlay event cannot grant two uses, and a bad download does not spend a reward", async () => {
  const { post, reward, publish, objects } = fixture();
  const asset = await publish("rewarded", 0);
  const create = async () =>
    (await (await post("ticket", asset)).json()).ticket;
  const a = await create(),
    b = await create();
  assert.equal((await reward(a)).status, 200);
  assert.equal((await reward(b)).status, 409);
  assert.equal((await post("download", { ...asset, ticket: b })).status, 425);
  const key = privatePath({ ...asset, type: "template" });
  const original = objects.get(key);
  objects.set(key, { raw: Buffer.alloc(original.raw.length) });
  const claim = { ...asset, ticket: a };
  assert.equal((await post("download", claim)).status, 503);
  objects.set(key, original);
  const attempts = await Promise.all(
    Array.from({ length: 12 }, () => post("download", claim)),
  );
  assert.equal(attempts.filter((r) => r.status === 200).length, 1);
  assert.equal(attempts.filter((r) => r.status === 409).length, 11);
  const ok = attempts.find((r) => r.ok);
  assert.equal(ok.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(Buffer.from(await ok.arrayBuffer()), original.raw);
});
test("Private catalog rejects forged access, entitlement changes, and withdrawn versions", async () => {
  const { post, reward, publish, store } = fixture();
  const paid = await publish("nova", 0);
  const ad = await publish("rewarded", 1);
  assert.equal((await post("list", {}, "unknown")).status, 401);
  assert.equal((await post("ticket", paid)).status, 403);
  assert.equal((await post("download", { ...paid, plan: "nova" })).status, 400);
  assert.equal(
    (await post("download", { ...paid, token: "active" }, "bob")).status,
    403,
  );
  assert.equal(
    (await post("download", { ...paid, token: "active", version: 2 })).status,
    404,
  );
  const { ticket } = await (await post("ticket", ad)).json();
  await reward(ticket);
  assert.equal((await post("download", { ...paid, ticket })).status, 403);
  await managePrivate(store, "demo", {
    ...ad,
    action: "withdraw",
    revision: 2,
  });
  assert.equal((await post("download", { ...ad, ticket })).status, 404);
});
test("Private admin never writes to public storage or puts review details in a manifest", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "private-admin-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const { store, objects } = fixture();
  const admin = (body) =>
    manage(body, dir, {
      stack: async () => ({ Bucket: "demo" }),
      privateStore: store,
      put: () => assert.fail("public upload"),
    });
  const { fit, ...style } = initialStyle;
  const meta = {
    id: "demo",
    name: "Demo",
    creator: "Test",
    version: 1,
    tier: "nova",
    license: "Licensed",
    type: "template",
    category: "Test",
  };
  const data = Buffer.from(
    JSON.stringify({
      version: 1,
      title: "Test",
      style: { ...style, caption: "Test" },
    }),
  ).toString("base64");
  const { key, sha256 } = await admin({ action: "stage", meta, data });
  const cmd = {
    action: "publish",
    key,
    id: meta.id,
    revision: 0,
    tier: "nova",
    kind: "private",
    sha256,
  };
  await assert.rejects(admin(cmd));
  const review = {
    source: "Sensitive",
    reviewer: "Sensitive",
    evidence: "Sensitive",
    hosting: true,
    offline: true,
    editing: true,
    commercialExport: true,
    worldwide: true,
    perpetual: true,
    noCreditRequired: true,
    claimsCleared: true,
  };
  await assert.rejects(admin({ ...cmd, kind: "visual", review }));
  await assert.rejects(admin({ ...cmd, tier: "rewarded", review }));
  assert.equal(objects.size, 0);
  await admin({ ...cmd, review });
  assert.equal(objects.size, 2);
  const live = await admin({ kind: "private", action: "live" });
  assert.equal(live.items[0].tier, "nova");
  assert.doesNotMatch(JSON.stringify(live), /Sensitive/);
  await assert.rejects(admin({ ...cmd, review }));
  await admin({ ...cmd, action: "withdraw", revision: 1 });
  assert.equal(
    (await admin({ kind: "private", action: "live" })).items.length,
    0,
  );
});
