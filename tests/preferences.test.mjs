import {
  isSettingsPage,
  settingsGroups,
  settingsItems,
  promoStatus,
} from "../src/settings-menu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  readPreferences,
  bufferFor,
  previewBuffer,
  formatSpace,
} from "../src/preferences.ts";

test("local settings survive reload, malformed values revert to defaults", () => {
  const defaults = readPreferences(null);
  const changed = {
    ...defaults,
    displayName: "Nara",
    fps: "60",
    bitrate: "8 Mbps",
    resolution: "720p",
    preview: "Hemat",
  };
  assert.deepEqual(readPreferences(JSON.stringify(changed)), changed);
  assert.deepEqual(readPreferences("invalid"), defaults);
  assert.deepEqual(
    readPreferences('{"fps":"99","displayName":"   ","preview":"Hemat"}'),
    { ...defaults, preview: "Hemat" },
  );
});
test("preview modes bound memory independently of export preferences", () => {
  const MiB = 1024 * 1024;
  assert.deepEqual(bufferFor("Seimbang"), {
    maxBufferBytes: 16 * MiB,
    preferredForwardBufferDuration: 12,
  });
  assert.equal(bufferFor("Hemat").maxBufferBytes, 8 * MiB);
  assert.equal(bufferFor("Lancar").maxBufferBytes, 32 * MiB);
  assert.equal(readPreferences('{"preview":"Hemat"}').resolution, "1080p");
});
test("storage labels distinguish empty and unavailable data", () => {
  assert.equal(formatSpace(null), "Tidak tersedia");
  assert.equal(formatSpace(0), "0 B");
  assert.equal(formatSpace(1024 * 1024), "1 MiB");
  assert.equal(formatSpace(1024 ** 3), "1 GiB");
});

test("every settings row has one destination, account and Trakteer are direct", () => {
  const items = settingsGroups.flatMap(([, rows]) => rows);
  assert.deepEqual(items.sort(), Object.keys(settingsItems).sort());
  for (const key of items)
    assert.equal(isSettingsPage(key), !["support", "account"].includes(key));
  for (const key of ["__proto__", "constructor", ["models"], null, undefined])
    assert.equal(isSettingsPage(key), false);
});
test("promos require explicit opt-in and preserve existing preferences", () => {
  const old = readPreferences('{"preview":"Hemat","fps":"60"}');
  assert.equal(old.promo, false);
  assert.equal(readPreferences('{"promo":"true"}').promo, false);
  assert.equal(promoStatus(false, true), "Promo nonaktif");
  const enabled = readPreferences(JSON.stringify({ ...old, promo: true }));
  assert.equal(promoStatus(enabled.promo, false), "Diblokir Android");
  assert.equal(promoStatus(enabled.promo, true), "Promo aktif");
  assert.deepEqual({ ...enabled, promo: false }, old);
});

test("4 GB phones and memory pressure reduce preview buffers without changing the mode", () => {
  const MiB = 1048576;
  const high = { totalMiB: 8192, availableMiB: 3200, low: false };
  for (const memory of [
    undefined,
    { ...high, totalMiB: 4096 },
    { ...high, availableMiB: 900 },
    { ...high, low: true },
  ]) {
    const budgets = ["Hemat", "Seimbang", "Lancar"].map(
      (mode) => previewBuffer("main", mode, memory).maxBufferBytes / MiB,
    );
    assert.deepEqual(budgets, [4, 8, 12]);
    assert.equal(
      previewBuffer("layer", "Lancar", memory).maxBufferBytes,
      2 * MiB,
    );
  }
  for (const mode of ["Hemat", "Seimbang", "Lancar"]) {
    const profile = previewBuffer("main", mode, high);
    assert.equal(profile.maxBufferBytes, bufferFor(mode).maxBufferBytes);
    assert.equal(
      profile.preferredForwardBufferDuration,
      bufferFor(mode).preferredForwardBufferDuration,
    );
  }
  assert.equal(previewBuffer("layer", "Hemat", high).maxBufferBytes, 4 * MiB);
  assert.equal(previewBuffer("probe", "Lancar", high).maxBufferBytes, MiB);
});
