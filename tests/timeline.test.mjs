import test from "node:test";
import assert from "node:assert/strict";
import { sampleTimes, dragTime, dragTarget } from "../src/timeline.ts";

const range = { start: 2000, end: 8000, duration: 10000 };
test("timeline samples are ordered, bounded and capped at eight even for long videos", () => {
  for (const duration of [1, 50, 250, 251, 1500, 10000, 3600000]) {
    const times = sampleTimes(duration);
    assert.ok(times.length > 0 && times.length <= 8);
    times.forEach((time, i) => {
      assert.ok(time > 0 && time < duration / 1000);
      if (i) assert.ok(time > times[i - 1]);
    });
  }
  assert.deepEqual(sampleTimes(1000), [0.125, 0.375, 0.625, 0.875]);
});
test("timeline distinguishes outside trim handles from scrubbing, including narrow selections", () => {
  assert.equal(dragTarget(50, 300, range, true), "start");
  assert.equal(dragTarget(245, 300, range, true), "end");
  assert.equal(dragTarget(50, 300, range, false), "playhead");
  assert.equal(dragTarget(150, 300, range, true), "playhead");
  const short = { ...range, end: 2001 };
  assert.equal(dragTarget(59, 300, short, true), "start");
  assert.equal(dragTarget(61, 300, short, true), "end");
});
test("dragging cannot cross the other handle or exceed the source", () => {
  assert.equal(dragTime("start", 2000, 30, 300, range), 3000);
  assert.equal(dragTime("start", 2000, 500, 300, range), 7999);
  assert.equal(dragTime("end", 8000, -500, 300, range), 2001);
  assert.equal(dragTime("end", 8000, 500, 300, range), 10000);
  assert.equal(dragTime("playhead", 5000, -300, 300, range), 0);
  assert.equal(dragTime("playhead", 5000, 300, 300, range), 10000);
  assert.equal(dragTime("playhead", 5000, 1, 300, range), 5033);
});
