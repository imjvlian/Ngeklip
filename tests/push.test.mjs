import assert from "node:assert/strict";
import { test } from "node:test";
import { readPreferences } from "../src/preferences.ts";
import {
  changePush,
  selectedPush,
  pushSummary,
  pushKeys,
} from "../src/settings-menu.ts";
import { createPush, payload } from "../infra/aws/content/push.mjs";

const data = { category: "promo", title: "Halo", body: "Penawaran baru" };
const preview = { action: "preview", data };
const env = {
  NGEKLIP_FCM_PROJECT: "ngeklip-example",
  NGEKLIP_FCM_ACCESS_TOKEN: "dummy",
  NGEKLIP_FCM_SEND: "1",
};
test("Old promo settings don't grant new consent and categories change independently", () => {
  const old = readPreferences('{"promo":true}');
  assert.deepEqual(selectedPush(old), []);
  let values = changePush(old, "news", true);
  assert.deepEqual(selectedPush(values), ["news"]);
  values = changePush(values, "promo", true);
  values = changePush(values, "updates", true);
  assert.deepEqual(selectedPush(values), pushKeys);
  values = changePush(values, "news", false);
  assert.deepEqual(selectedPush(values), ["promo", "updates"]);
  assert.equal(pushSummary(values, false, true), "Diblokir Android");
  assert.equal(pushSummary(values, true, false), "Pilihan tersimpan");
});
test("Local-only previews exclude users without category consent and never send", async () => {
  const run = createPush({ env: {}, send: () => assert.fail() });
  for (const category of pushKeys) {
    const result = await run({
      action: "preview",
      data: { ...data, category },
    });
    assert.equal(result.id, null);
    assert.deepEqual(
      result.examples.map((e) => e.eligible),
      [true, false, false, false],
    );
  }
  await assert.rejects(
    run({ action: "send", id: "00000000-0000-4000-8000-000000000000" }),
  );
});
test("Only allow listed data messages fit the Android notification limits", () => {
  for (const bad of [
    { title: " " },
    { category: "export" },
    { title: "x".repeat(61) },
    { body: "x".repeat(181) },
    { body: "one\ntwo" },
    { url: "https://invalid.example" },
    { topic: "other" },
    { notification: {} },
  ])
    assert.throws(() => payload({ ...data, ...bad }));
  for (const category of pushKeys) {
    const { message } = payload({ ...data, category });
    assert.equal(message.topic, "ngeklip_" + category);
    assert.equal(message.notification, undefined);
    assert.equal(message.android.ttl, "86400s");
  }
});
test("FCM adapter sends only the last approved preview once, with expiry and cooldown", async () => {
  let time = 0,
    calls = 0;
  const run = createPush({
    env,
    now: () => time,
    send: async (url, req) => {
      calls++;
      assert.equal(
        url,
        "https://fcm.googleapis.com/v1/projects/ngeklip-example/messages:send",
      );
      assert.equal(req.headers.authorization, "Bearer dummy");
      assert.deepEqual(JSON.parse(req.body), payload(data));
      return Response.json({ name: "fixture" });
    },
  });
  const next = async () => ({ action: "send", id: (await run(preview)).id });
  const old = await next(),
    valid = await next();
  await assert.rejects(run(old));
  await assert.rejects(run({ ...valid, data }));
  const results = await Promise.allSettled([run(valid), run(valid)]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  const later = await next();
  await assert.rejects(run(later));
  time = 121000;
  await assert.rejects(run(later));
  assert.equal(calls, 1);
});
