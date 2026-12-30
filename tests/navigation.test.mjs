import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { tabs, backBehavior } from "../src/navigation.ts";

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
