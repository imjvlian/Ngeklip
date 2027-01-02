import { test } from "node:test";
import assert from "node:assert/strict";
import {
  exportButton,
  reading,
  report,
  renderCpu,
} from "../scripts/render-bench.mjs";

const title = '<node package="com.imjvlian.ngeklip" text="Ekspor video"/>';
const save =
  '<node package="com.imjvlian.ngeklip" text="" content-desc="⬇, Simpan ke galeri" enabled="true" clickable="true" bounds="[20,600][280,682]"/>';
test("render benchmark only accepts one enabled Ngeklip save button on the export sheet", () => {
  assert.deepEqual(exportButton(title + save), [150, 641]);
  for (const xml of [
    save,
    title,
    title + save + save,
    title + save.replace("ngeklip", "other"),
    title + save.replace('enabled="true"', 'enabled="false"'),
  ])
    assert.throws(() => exportButton(xml));
});
test("counter parsing uses app user and system ticks and separate thermal sensors", () => {
  const r = reading(
    "time 1000\n553 (process name) S 1 2 3 4 5 6 7 8 9 10 100 50 12 21\n  temperature: 372\nThermal Status: 0\nTemperature{mValue=41.7, mType=0, mName=AP, mStatus=0}",
  );
  assert.deepEqual(r, {
    at: 1000,
    ticks: 150,
    chargeUah: null,
    discharging: false,
    batteryC: 37.2,
    apC: 41.7,
    thermal: "0",
  });
  assert.throws(() => reading("time 1000"));
});
test("publication timing and process CPU are independent of MediaStore response delay", () => {
  const start = { at: 1000, ticks: 150 };
  const end = { at: 4000, ticks: 550 };
  const stats = report(start, end, 100, 3000);
  assert.equal(stats.untilPublishMs, 2000);
  assert.equal(stats.observedSavedMs, 3000);
  assert.deepEqual(
    renderCpu(
      start,
      [{ at: 2990, ticks: 445 }, { at: 3020, ticks: 453 }, end],
      100,
      3000,
    ),
    { cpuMs: 3030, cores: 1.5, sampleLagMs: 20 },
  );
  assert.throws(() => report(start, end, 100, 999));
  assert.throws(() => report(start, { ...end, ticks: 50 }, 100, 2000));
});

test("device drain requires two decreasing counters on battery power", () => {
  const sample = (at, charge, power = "false", status = 3) =>
    reading(
      `time ${at}\n553 (app) S 1 2 3 4 5 6 7 8 9 10 100 50\n  status: ${status}\n  USB powered: ${power}\n  Charge counter: ${charge}`,
    );
  const start = sample(1000, 50900);
  const end = sample(3000, 50100);
  assert.equal(report(start, end, 100, 2000).deviceDrainUah, 800);
  for (const invalid of [
    sample(3000, 50100, "true"),
    sample(3000, 50100, "false", 2),
    sample(3000, 50900),
    sample(3000, 51000),
    sample(3000, "unknown"),
  ])
    assert.equal(report(start, invalid, 100, 2000).deviceDrainUah, null);
});
