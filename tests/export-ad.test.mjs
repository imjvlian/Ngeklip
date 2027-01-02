import assert from "node:assert/strict";
import { test } from "node:test";
import {
  adPlan,
  exportAd,
  exportReminder,
  reminderDue,
} from "../src/ad-policy.ts";

const saved = { state: "done", uri: "content://media/external/video/media/18" };
function harness(onLoad) {
  const calls = [];
  let ready, fail;
  let eligible = true;
  const ad = exportAd(
    {
      prepare() {
        calls.push("prepare");
        return new Promise((resolve, reject) => {
          ready = resolve;
          fail = reject;
        });
      },
      async finish(show) {
        calls.push(show ? "show" : "skip");
      },
    },
    () => eligible,
    onLoad,
  );
  return {
    calls,
    ad,
    ready: () => ready(),
    fail: () => fail(),
    block: () => {
      eligible = false;
    },
  };
}

test("Show readiness before rendering and ignore late callbacks after opt-out", async () => {
  const states = [];
  const first = harness((value) => states.push(value));
  first.ad.start();
  first.ad.stop();
  await first.ready();
  assert.deepEqual(states, []);
  const second = harness((value) => states.push(value));
  second.ad.start();
  await second.fail();
  const third = harness((value) => states.push(value));
  third.ad.start();
  await third.ready();
  assert.deepEqual(states, [false, true]);
  assert.deepEqual(third.calls, ["prepare"]);
  third.ad.stop();
  third.ad.complete(saved);
  assert.deepEqual(third.calls, ["prepare", "skip"]);
});

test("Only one display after MediaStore success, never while rendering", async () => {
  const h = harness();
  h.ad.start();
  h.ad.start();
  await h.ready();
  h.ad.complete({ state: "running" });
  assert.deepEqual(h.calls, ["prepare"]);
  h.ad.complete(saved);
  h.ad.complete(saved);
  h.ad.stop();
  assert.deepEqual(h.calls, ["prepare", "show"]);
});

test("Cancelled, failed, missing URI, late load and no fill skip permanently", async () => {
  for (const state of [
    "error",
    "cancelled",
    "done",
    "late",
    "no fill",
    "background",
    "account",
  ]) {
    const h = harness();
    h.ad.start();
    if (state === "no fill") await h.fail();
    else if (state !== "late") await h.ready();
    if (state === "background") h.ad.stop();
    if (state === "account") h.block();
    if (["error", "cancelled", "done"].includes(state))
      h.ad.complete({ state });
    h.ad.complete(saved);
    if (state === "late") await h.ready();
    h.ad.complete(saved);
    assert.deepEqual(h.calls, ["prepare", "skip"], state);
  }
});

test("No ad initialization when the account is Nova or unresolved", () => {
  assert.equal(adPlan(true, "Nova"), "nova");
  assert.equal(adPlan(true, "Clipper"), "clipper");
  assert.equal(adPlan(false, undefined), "unknown");
  assert.equal(adPlan(true, "future"), "unknown");
  const h = harness();
  h.block();
  h.ad.start();
  h.ad.complete(saved);
  assert.deepEqual(h.calls, []);
});

test("Bridge errors cannot interrupt a successful export", () => {
  const broken = () => {
    throw Error("SDK unavailable");
  };
  const ad = exportAd({ prepare: broken, finish: broken }, () => true);
  ad.start();
  ad.complete(saved);
});

test("beta support and Play review use separate weekly reminders", () => {
  const beta = exportReminder(false),
    play = exportReminder(true);
  assert.equal(beta.url, "https://trakteer.id/devbyjvlian");
  assert.equal(
    new URL(play.url).searchParams.get("id"),
    "com.devbyjvlian.ngeklip",
  );
  assert.notEqual(beta.key, play.key);
  assert.equal(reminderDue(null, 100), true);
  assert.equal(reminderDue("100", 101), false);
  assert.equal(reminderDue("100", 100 + 7 * 86400000), true);
});
