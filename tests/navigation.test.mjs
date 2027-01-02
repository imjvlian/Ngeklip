import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { tabs, backBehavior, scheduleProjectTab } from "../src/navigation.ts";

test("five main tabs match the available screens, with the editor outside tabs", () => {
  const names = tabs.map(([name]) => name);
  assert.deepEqual(names, [
    "index",
    "projects",
    "templates",
    "community",
    "settings",
  ]);
  const screens = readdirSync(
    new URL("../src/app/(tabs)/", import.meta.url),
  ).filter((f) => f.endsWith(".tsx") && f !== "_layout.tsx");
  assert.deepEqual(screens.sort(), names.map((n) => n + ".tsx").sort());
  assert.ok(
    readdirSync(new URL("../src/app/", import.meta.url)).includes("editor.tsx"),
  );
  assert.equal(backBehavior, "history");
});

test("project preparation waits for idle and is cancelled on either side of the startup delay", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const idle = new Map();
  let seq = 0;
  globalThis.requestIdleCallback = (callback) => {
    idle.set(seq, callback);
    return seq++;
  };
  globalThis.cancelIdleCallback = (key) => idle.delete(key);
  t.after(() => {
    delete globalThis.requestIdleCallback;
    delete globalThis.cancelIdleCallback;
  });
  const run = t.mock.fn();
  const leaveEarly = scheduleProjectTab(run);
  t.mock.timers.tick(899);
  assert.equal(idle.size, 0);
  leaveEarly();
  t.mock.timers.tick(1);
  assert.equal(idle.size, 0);
  const leaveBeforeIdle = scheduleProjectTab(run);
  t.mock.timers.tick(900);
  assert.equal(idle.size, 1);
  leaveBeforeIdle();
  assert.equal(idle.size, 0);
  const leave = scheduleProjectTab(run);
  t.mock.timers.tick(900);
  assert.equal(run.mock.callCount(), 0);
  idle.values().next().value();
  leave();
  assert.equal(run.mock.callCount(), 1);
  assert.equal(idle.size, 0);
});
