import { test } from "node:test";
import assert from "node:assert/strict";
import { setupAnalysis, profiles, recommendProfile } from "../src/setup.ts";
import { preferences } from "../src/preferences.ts";

test("Setup recommends a lighter preview for limited RAM and respects unrelated settings", () => {
  const normal = { totalMiB: 8192, availableMiB: 3000, low: false };
  assert.equal(recommendProfile(normal), "balanced");
  for (const sample of [
    { totalMiB: 4096 },
    { low: true },
    { availableMiB: 900 },
  ]) {
    assert.equal(recommendProfile({ ...normal, ...sample }), "light");
  }
  for (const preset of Object.values(profiles)) {
    const saved = preferences.parse({
      displayName: "Ari",
      promo: true,
      ...preset,
    });
    assert.deepEqual(saved, {
      ...preferences.parse({ displayName: "Ari", promo: true }),
      ...preset,
    });
  }
});

test("Setup only reports an analysis model when its own key is saved", async () => {
  const choice = { provider: "custom:provider", model: "chosen" };
  const free = ["router", "code"];
  const saved = async (id) => id === choice.provider;
  assert.deepEqual(await setupAnalysis(choice, free, saved), {
    state: "selected",
    model: "chosen",
  });
  assert.deepEqual(await setupAnalysis(choice, free, async () => false), {
    state: "missing",
  });
  assert.deepEqual(
    await setupAnalysis(choice, free, async (id) => id === "code"),
    { state: "free" },
  );
});

test("Free model selection remains possible if another provider fails", async () => {
  const lookup = async (id) => {
    if (id === "broken") throw Error();
    return true;
  };
  assert.deepEqual(await setupAnalysis(undefined, ["broken"], lookup), {
    state: "error",
  });
  assert.deepEqual(
    await setupAnalysis(undefined, ["broken", "router"], lookup),
    { state: "free" },
  );
});
