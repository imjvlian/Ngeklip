import assert from "node:assert/strict";
import { test } from "node:test";
import { demo, initialStyle, projectSchema } from "../src/clip.ts";
import { transitionPlan } from "../src/joins.ts";
import { centered, outputDuration } from "../src/video-layers.ts";
import {
  captureTimeline,
  restoreTimeline,
  timelineScale,
  timelineSchema,
  timelineSlotCount,
  timelineSources,
} from "../src/template-timeline.ts";

const first = { uri: "local:private.mp4", duration: 10000 };
const second = { uri: "https://example.org/private.mp4", duration: 8000 };
const entry = { effect: "wipe", ms: 400 };
const doc = projectSchema.parse({
  ...initialStyle,
  ...first,
  start: 500,
  end: 7500,
  transition: "fade",
  speed: {
    steps: [
      [0, 1],
      [1500, 1.5],
      [3500, 0.5],
    ],
  },
  segments: [
    { start: 500, end: 3000 },
    { start: 5000, end: 7500, entry },
  ],
  clips: [
    {
      ...second,
      start: 0,
      end: 1500,
      speed: [1, 2, 0.5],
      fit: "contain",
      entry,
    },
    { ...first, start: 7500, end: 8000, speed: 2, fit: "cover" },
    {
      ...second,
      start: 1000,
      end: 4000,
      speed: {
        steps: [
          [0, 2],
          [800, 1],
        ],
      },
      fit: "cover",
    },
  ],
  pip: [{ ...first, start: 0, end: 9000, offset: 0, transform: centered }],
});
const raw = JSON.stringify(captureTimeline(doc));
const timeline = timelineSchema.parse(JSON.parse(raw));

test("timeline shares slots across duplicate clips without saving source identifiers", () => {
  assert.doesNotMatch(raw, /private|uri|https|local:/);
  assert.deepEqual(timelineSources(doc), [first.uri, second.uri]);
  assert.equal(timelineSlotCount(timeline), 2);
  assert.deepEqual(
    timeline.clips.map((c) => c.slot),
    [1, 0, 1],
  );
  const restored = projectSchema.parse({
    ...initialStyle,
    ...restoreTimeline(timeline, [first, second]),
  });
  assert.equal(
    JSON.stringify(captureTimeline({ ...restored, pip: doc.pip })),
    raw,
  );
  assert.equal(outputDuration(restored), outputDuration(doc));
  assert.deepEqual(transitionPlan(restored), transitionPlan(doc));
});

test("short replacements retime segments and speed steps on the appropriate source clock", () => {
  const restored = projectSchema.parse({
    ...initialStyle,
    ...restoreTimeline(timeline, [
      { uri: demo, duration: 4500 },
      { uri: "local:other.mp4", duration: 1000 },
    ]),
  });
  assert.equal(timelineScale(timeline, 0, 4500), 0.5);
  assert.deepEqual(
    restored.segments.map((p) => [p.start, p.end]),
    [
      [250, 1500],
      [2500, 3750],
    ],
  );
  assert.deepEqual(restored.speed.steps, [
    [0, 1],
    [750, 1.5],
    [1750, 0.5],
  ]);
  assert.deepEqual(restored.clips[2].speed.steps, [
    [0, 2],
    [200, 1],
  ]);
  assert.deepEqual(restored.clips[0].speed, [1, 2, 0.5]);
  assert.equal(restored.clips[1].uri, demo);
  assert.equal(restored.clips[2].end, 1000);
  assert.equal(restored.clips[1].end, 4000);
  assert.equal(transitionPlan(restored).length, 2);
});

test("tiny replacements reject impossible cuts and keep millisecond cuts valid", () => {
  const replace = (duration) =>
    restoreTimeline(timeline, [{ uri: demo, duration }, second]);
  assert.throws(() => replace(1), RangeError);
  const tiny = projectSchema.parse({ ...initialStyle, ...replace(2) });
  assert.deepEqual(
    tiny.segments.map((p) => [p.start, p.end]),
    [
      [0, 1],
      [1, 2],
    ],
  );
  assert.ok(tiny.speed.steps.every(([at]) => at < 2));
  assert.ok(tiny.clips[1].start < tiny.clips[1].end);
});

test("timeline rejects invalid slots, mistimed segments and unsupported replacements", () => {
  for (const invalid of [
    { uri: demo },
    { clips: [{ ...timeline.clips[0], slot: 2 }] },
    { lastUsedEnd: [1, 1] },
    { lastUsedEnd: [10000, 8000, 1] },
    {
      segments: [
        { start: 500, end: 1200 },
        { start: 1100, end: 2000 },
      ],
    },
    {
      speed: {
        steps: [
          [0, 1],
          [0, 1],
        ],
      },
    },
  ])
    assert.equal(
      timelineSchema.safeParse({ ...timeline, ...invalid }).success,
      false,
    );
  assert.throws(() => restoreTimeline(timeline, [first]), RangeError);
  assert.throws(
    () =>
      restoreTimeline(timeline, [
        { uri: "file:/private", duration: 10000 },
        second,
      ]),
    RangeError,
  );
  assert.throws(
    () => restoreTimeline(timeline, [first, { ...second, duration: 0 }]),
    RangeError,
  );
});
