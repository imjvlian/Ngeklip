import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialTourStep,
  setupAnalysis,
  profiles,
  recommendProfile,
} from "../src/setup.ts";

test("Welcome appears on first launch, resumes at benchmark after choosing guest or signing in, and respects completed tours", () => {
  assert.equal(initialTourStep(null), -2);
  assert.equal(initialTourStep("started"), 0);
  assert.equal(initialTourStep("done"), -1);
});

test("Playback benchmark reacts to slow startup, stalls and slow seeking independently", () => {
  const memory = { totalMiB: 8192, availableMiB: 3800, low: false };
  const smooth = { firstFrameMs: 350, playbackRatio: 0.98, seekMs: 140 };
  assert.equal(recommendProfile(memory, smooth), "balanced");
  for (const issue of [
    { firstFrameMs: 2000 },
    { playbackRatio: 0.7 },
    { seekMs: 900 },
  ]) {
    assert.equal(recommendProfile(memory, { ...smooth, ...issue }), "light");
  }
  assert.equal(
    recommendProfile({ ...memory, totalMiB: 4096 }, smooth),
    "light",
  );
});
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
