import { test } from "node:test";
import assert from "node:assert/strict";
import { tabs } from "../src/navigation.ts";
import {
  navigation,
  frameStats,
  coldStart,
  checkPair,
  summary,
} from "../scripts/app-bench.mjs";
const xml = tabs
  .map(
    ([name, title], i) =>
      `<node resource-id="tab-${name}" package="com.imjvlian.ngeklip" enabled="true" clickable="true" selected="${!i}" content-desc="${title}" bounds="[${i * 100},1200][${(i + 1) * 100},1300]"/>`,
  )
  .join("");
test("benchmark targets only complete Ngeklip navigation with confirmed selection", () => {
  assert.deepEqual(navigation(xml, "index").get("settings"), [450, 1250]);
  for (const wrong of [
    xml + xml,
    xml.replace("ngeklip", "other"),
    xml.replace("tab-index", "card"),
    xml.replace("true", "false"),
    xml.replace("100,1200", "200,1200"),
  ])
    assert.throws(() => navigation(wrong, "index"));
  assert.throws(() => navigation(xml, "settings"));
});
test("only successful cold launches count", () => {
  const raw = "Status: ok\nLaunchState: COLD\nTotalTime: 1300\nWaitTime: 1400";
  assert.equal(coldStart(raw), 1300);
  assert.throws(() => coldStart(raw.replace("COLD", "HOT")));
  assert.throws(() => coldStart(raw.replace("ok", "timeout")));
});
test("empty frame counts are not reported as smooth", () => {
  const sample =
    "Total frames rendered: 40\nJanky frames: 3 (7.50%)\n95th percentile: 31ms";
  assert.deepEqual(frameStats(sample), { frames: 40, slow: 3, p95ms: 31 });
  assert.throws(() => frameStats(sample.replace("40", "0")));
  assert.throws(() => frameStats(""));
});

test("paired runs require distinct targets and matching APK digests", () => {
  const hash = "a".repeat(64);
  checkPair("one", "two", hash, hash);
  assert.throws(() => checkPair("one", "one", hash, hash));
  assert.throws(() => checkPair("one", "two", hash, "b".repeat(64)));
  assert.throws(() => checkPair("one", "two", "error", "error"));
});

test("paired summary weights by frame count and keeps warm rounds separate", () => {
  const cold = [2100, 760, 805];
  const rows = [1, 2].flatMap((round) =>
    [...tabs.slice(1), tabs[0]].map(([name], i) => ({
      name,
      round,
      frames: i ? 20 : 120,
      slow: i ? 0 : 10 * round,
      p95ms: 15 + i,
      pssMiB: 120 * round + i,
    })),
  );
  assert.deepEqual(
    summary(cold, rows),
    [1, 2].map((round) => ({
      round,
      medianColdMs: 805,
      frames: 200,
      slow: 10 * round,
      slowPct: 5 * round,
      worstTabP95ms: 19,
      maxSamplePssMiB: 120 * round + 4,
    })),
  );
  assert.throws(() => summary(cold, rows.slice(1)));
  assert.throws(() => summary(cold, rows.toReversed()));
  assert.throws(() => summary(cold.slice(1), rows));
  assert.throws(() =>
    summary(cold, [{ ...rows[0], frames: 0 }, ...rows.slice(1)]),
  );
});
