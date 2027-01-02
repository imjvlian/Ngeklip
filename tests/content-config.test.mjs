import assert from "node:assert/strict";
import { test } from "node:test";
import { defaults, readConfig } from "../src/content-config.ts";
test("Content accepts newer revisions and identical refreshes", () => {
  const next = {
    ...defaults,
    revision: 2,
    announcement: "Selamat datang",
    rewarded: false,
  };
  assert.deepEqual(readConfig(JSON.stringify(next), defaults), next);
  assert.deepEqual(readConfig(JSON.stringify(next), next), next);
  assert.throws(() => readConfig(JSON.stringify(defaults), next));
  assert.throws(() =>
    readConfig(JSON.stringify({ ...next, interstitial: false }), next),
  );
});
test("Remote config cannot configure endpoints, keys or entitlements", () => {
  for (const bad of [
    { apiKey: "x" },
    { nova: true },
    { url: "https://example.org" },
    { announcement: "a".repeat(181) },
    { announcement: "a\nb" },
    { interstitial: 1 },
    { version: 2 },
    { youtubeAnalysis: "true" },
  ]) {
    assert.throws(() => readConfig(JSON.stringify({ ...defaults, ...bad })));
  }
  assert.throws(() => readConfig(" ".repeat(4097)));
});
