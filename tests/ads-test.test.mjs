import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { after, test } from "node:test";

const hooks = registerHooks({
  resolve(name, context, next) {
    if (name !== "expo") return next(name, context);
    return {
      shortCircuit: true,
      url:
        "data:text/javascript," +
        encodeURIComponent(
          'export const requireOptionalNativeModule = name => name === "NgeklipAds" ? globalThis.adsMock : null',
        ),
    };
  },
});

after(() => {
  hooks.deregister();
  delete globalThis.adsMock;
});

test("Panel LevelPlay hanya tersedia di APK uji dan dibuka atas permintaan", async () => {
  const calls = [];
  const openTestSuite = async (key) => {
    calls.push(key);
    if (calls.length === 1) throw new Error("offline");
  };
  for (const enabled of [undefined, false, "false"]) {
    globalThis.adsMock =
      enabled === undefined ? null : { testEnabled: enabled, openTestSuite };
    const api = await import("../src/ads-test.ts?flag=" + typeof enabled);
    assert.equal(api.adsTestEnabled, false);
    assert.equal(api.rewardEnabled, false);
    await assert.rejects(
      api.watchReward("guest", "sticker:clutch"),
      /belum tersedia/,
    );
    await assert.rejects(api.openAdsTestSuite(), /tidak tersedia/);
  }
  globalThis.adsMock = { testEnabled: true, openTestSuite };
  const api = await import("../src/ads-test.ts?flag=enabled");
  assert.equal(api.adsTestEnabled, true);
  assert.equal(api.rewardEnabled, false);
  assert.deepEqual(calls, []);
  const opening = api.openAdsTestSuite();
  assert.equal(api.openAdsTestSuite(), opening);
  await assert.rejects(opening, /offline/);
  await api.openAdsTestSuite();
  assert.deepEqual(calls, ["2b4f84e65", "2b4f84e65"]);
});

test("Rewarded tidak memuat iklan otomatis, saat ditutup, atau selama akses aktif", async () => {
  const calls = [];
  const selected = ["guest", "sticker:clutch"];
  let confirmed = false;
  let notify;
  globalThis.adsMock = {
    rewardEnabled: true,
    hasUse(owner, asset) {
      return confirmed && owner === selected[0] && asset === selected[1];
    },
    consumeUse(owner, asset) {
      assert.deepEqual([owner, asset], selected);
      confirmed = false;
      return true;
    },
    async watchReward(...args) {
      calls.push(args);
    },
    addListener(name, fn) {
      assert.equal(name, "assetUnlocked");
      notify = fn;
      return {
        remove() {
          notify = null;
        },
      };
    },
  };
  const api = await import("../src/ads-test.ts?rewarded");
  assert.equal(api.rewardEnabled, true);
  await assert.rejects(api.openAdsTestSuite(), /tidak tersedia/);
  let refreshed = 0;
  const sub = api.onUnlock(() => refreshed++);
  assert.deepEqual(calls, []);
  await api.watchReward(...selected);
  assert.equal(api.hasUse(...selected), false);
  confirmed = true;
  notify();
  assert.equal(refreshed, 1);
  assert.equal(api.hasUse(...selected), true);
  assert.equal(api.hasUse("guest", "sticker:ggwp"), false);
  await api.watchReward(...selected);
  assert.deepEqual(calls, [["2b4f84e65", "4n4q0i4a7qqkqvv7", ...selected]]);
  let added = 0;
  assert.throws(() =>
    api.applyReward(...selected, () => {
      throw Error("insert failed");
    }),
  );
  assert.equal(api.hasUse(...selected), true);
  assert.equal(
    api.applyReward(...selected, () => added++),
    true,
  );
  assert.equal(
    api.applyReward(...selected, () => added++),
    false,
  );
  assert.equal(added, 1);
  await api.watchReward(...selected);
  assert.equal(calls.length, 2);
  sub.remove();
  assert.equal(notify, null);
});
