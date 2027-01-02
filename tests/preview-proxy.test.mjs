import test from "node:test";
import assert from "node:assert/strict";
import { canUsePreview, requestPreview } from "../src/preview-proxy.ts";
import { readPreferences } from "../src/preferences.ts";

test("heavy local preview thresholds preserve manual quality and legacy preferences", () => {
  assert.equal(canUsePreview(1920, 1080, 720), true);
  assert.equal(canUsePreview(2160, 3840, 360), true);
  assert.equal(canUsePreview(1280, 720, 360), false);
  assert.equal(canUsePreview(1920, 540, 540), false);
  const legacy = readPreferences(
    '{"resolution":"720p","previewQuality":"540p"}',
  );
  assert.equal(legacy.proxyMode, "Otomatis");
  assert.equal(legacy.resolution, "720p");
  assert.equal(
    readPreferences(JSON.stringify({ ...legacy, proxyMode: "Nonaktif" }))
      .proxyMode,
    "Nonaktif",
  );
});
test("cancellation drops stale proxy results and cannot cancel the next request", async () => {
  const jobs = [],
    cancelled = [],
    uris = [];
  const engine = {
    preparePreviewProxy(key, edge, token) {
      return new Promise((resolve) => jobs.push({ resolve, token }));
    },
    async cancelPreviewProxy(token) {
      cancelled.push(token);
    },
  };
  const first = requestPreview(engine, "local:a.mp4", 360, (u) => uris.push(u));
  first();
  first();
  const second = requestPreview(engine, "local:a.mp4", 360, (u) =>
    uris.push(u),
  );
  assert.notEqual(jobs[0].token, jobs[1].token);
  jobs[0].resolve("file:///stale.mp4");
  jobs[1].resolve("file:///new.mp4");
  await Promise.resolve();
  second();
  assert.deepEqual(uris, ["file:///new.mp4"]);
  assert.deepEqual(cancelled, [jobs[0].token]);
});
test("missing cache and codec failures keep the original preview", async () => {
  for (const preparePreviewProxy of [
    () => Promise.resolve(null),
    () => Promise.resolve("https://example.invalid/video.mp4"),
    () => Promise.reject(Error()),
    () => {
      throw Error();
    },
  ]) {
    const results = [];
    requestPreview(
      { preparePreviewProxy, async cancelPreviewProxy() {} },
      "local:a.mp4",
      540,
      (u) => results.push(u),
    );
    await Promise.resolve();
    assert.deepEqual(results, [null]);
  }
});
