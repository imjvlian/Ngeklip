import test from "node:test";
import assert from "node:assert/strict";
import {
  sampleTimes,
  dragTime,
  dragTarget,
  sections,
  clipDuration,
  playbackTime,
  normalizeTrim,
  windowStart,
  splitAt,
} from "../src/timeline.ts";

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

test("zoom centers the playhead while respecting the first and last frames", () => {
  assert.equal(windowStart(6000, 10000, 1), 0);
  assert.equal(windowStart(6000, 10000, 4), 4750);
  assert.equal(windowStart(100, 10000, 8), 0);
  assert.equal(windowStart(9999, 10000, 8), 8750);
  assert.equal(dragTime("playhead", 5000, 30, 300 * 4, range), 5250);
});
test("splitting preserves source time and rejects endpoints, gaps and excess cuts", () => {
  const segments = splitAt(range, 4200);
  assert.deepEqual(segments, [
    { start: 2000, end: 4200 },
    { start: 4200, end: 8000 },
  ]);
  const edited = { ...range, segments };
  assert.equal(clipDuration(edited), clipDuration(range));
  for (const ms of [2000, 4200, 8000, 8100, 3000.25])
    assert.equal(splitAt(edited, ms), null);
  assert.equal(splitAt({ ...range, segments: [segments[1]] }, 2500), null);
  assert.equal(
    splitAt(
      {
        ...range,
        segments: Array.from({ length: 64 }, (_, i) => ({
          start: 2000 + 2 * i,
          end: 2002 + 2 * i,
        })),
      },
      2001,
    ),
    null,
  );
});
const cut = {
  ...range,
  segments: [
    { start: 2500, end: 4000 },
    { start: 4000, end: 4500 },
    { start: 6000, end: 7100 },
  ],
};
test("preview skips removed sections, maintains continuous playback across cuts and stops at final cut", () => {
  assert.equal(clipDuration(cut), 3100);
  assert.equal(playbackTime(cut, 0), 2500);
  assert.equal(playbackTime(cut, 4000), 4000);
  assert.equal(playbackTime(cut, 4500), 6000);
  assert.equal(playbackTime(cut, 5000), 6000);
  assert.equal(playbackTime(cut, 7100), null);
  assert.equal(playbackTime(range, 1000), 2000);
  assert.equal(playbackTime(range, 8000), null);
});
test("trim updates clamp cuts and preserve retained outer boundaries on expansion", () => {
  assert.deepEqual(normalizeTrim(cut, { start: 4120, end: 6100 }).segments, [
    { start: 4120, end: 4500 },
    { start: 6000, end: 6100 },
  ]);
  const edited = { ...range, segments: splitAt(range, 4200) };
  assert.deepEqual(normalizeTrim(edited, { start: 1200, end: 8100 }).segments, [
    { start: 1200, end: 4200 },
    { start: 4200, end: 8100 },
  ]);
  assert.deepEqual(normalizeTrim(cut, { start: 5000, end: 5500 }), {
    start: 5000,
    end: 5500,
    segments: undefined,
  });
  assert.deepEqual(normalizeTrim(cut, { caption: "Title" }), {
    caption: "Title",
  });
  assert.deepEqual(sections({ ...cut, segments: undefined }), [
    { start: 2000, end: 8000 },
  ]);
  assert.deepEqual(
    normalizeTrim(cut, { start: 0, end: 10000, segments: undefined }),
    { start: 0, end: 10000, segments: undefined },
  );
});
