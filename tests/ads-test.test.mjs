import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const hooks = registerHooks({
  resolve(name, context, next) {
    if (name !== "expo") return next(name, context);
    return {
      shortCircuit: true,
      url: "data:text/javascript," + encodeURIComponent(
        'export const requireOptionalNativeModule = name => name === "NgeklipAds" ? globalThis.adsMock : null',
      ),
    };
  },
});

test("LevelPlay hanya tersedia di APK uji dan dibuka atas permintaan", async (t) => {
  t.after(() => {
    hooks.deregister();
    delete globalThis.adsMock;
  });
  const calls = [];
  const openTestSuite = async (key) => {
    calls.push(key);
    if (calls.length === 1) throw new Error("offline");
  };
  for (const enabled of [undefined, false, "false"]) {
    globalThis.adsMock = enabled === undefined ? null : { testEnabled: enabled, openTestSuite };
    const api = await import("../src/ads-test.ts?flag=" + typeof enabled);
    assert.equal(api.adsTestEnabled, false);
    await assert.rejects(api.openAdsTestSuite(), /tidak tersedia/);
  }
  globalThis.adsMock = { testEnabled: true, openTestSuite };
  const api = await import("../src/ads-test.ts?flag=enabled");
  assert.equal(api.adsTestEnabled, true);
  assert.deepEqual(calls, []);
  const opening = api.openAdsTestSuite();
  assert.equal(api.openAdsTestSuite(), opening);
  await assert.rejects(opening, /offline/);
  await api.openAdsTestSuite();
  assert.deepEqual(calls, ["2b4f84e65", "2b4f84e65"]);
});
