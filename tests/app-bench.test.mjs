import { test } from "node:test";
import assert from "node:assert/strict";
import { tabs } from "../src/navigation.ts";
import { navigation, frameStats, coldStart } from "../scripts/app-bench.mjs";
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
