import test from "node:test";
import assert from "node:assert/strict";
import { initialStyle, projectSchema, demo } from "../src/clip.ts";
import { speedMap } from "../src/speed.ts";
import {
  appendedAt,
  centered,
  outputDuration,
  outputToPrimary,
  poseAt,
  primaryToOutput,
} from "../src/video-layers.ts";
import { timelineRows, captionRange } from "../src/tracks.ts";
import { trimBlock } from "../src/track-edit.ts";
import { DatabaseSync } from "node:sqlite";
import { durationSql } from "../src/database/projects.ts";

const doc = {
  ...initialStyle,
  uri: demo,
  duration: 10000,
  start: 1000,
  end: 8000,
  segments: [
    { start: 1000, end: 3000 },
    { start: 4000, end: 8000 },
  ],
  speed: 2,
  clips: [
    {
      uri: demo,
      start: 0,
      end: 1000,
      fit: "cover",
      duration: 10000,
      speed: 0.5,
    },
  ],
};

test("speed joins cuts without stretching output captions or following clips", () => {
  assert.equal(outputDuration(doc), 5000);
  assert.equal(primaryToOutput(doc, 3500), 1000);
  assert.equal(outputToPrimary(doc, 1000), 4000);
  assert.equal(appendedAt(doc, 4000).sourceMs, 500);
  assert.deepEqual(
    timelineRows(doc)[0].map((p) => p.end),
    [1000, 3000, 5000],
  );
  assert.deepEqual(captionRange(doc, { start: 2000, end: 5000 }), {
    start: 500,
    end: 1500,
  });
  assert.deepEqual(
    captionRange(doc, { start: 2000, end: 5000, timing: "output" }),
    { start: 2000, end: 5000 },
  );
});

test("the three control points map both directions including short trims", () => {
  const map = speedMap(6000, [0.5, 2, 0.5]);
  assert.equal(map.duration, 5524);
  for (let i = 0; i <= 6000; i += 7)
    assert.ok(Math.abs(map.toSource(map.toOutput(i)) - i) <= 1);
  assert.equal(speedMap(1, 2).duration, 1);
  assert.equal(speedMap(0, 1).duration, 0);
  assert.equal(speedMap(200, [1, 1, 1]).duration, 200);
});

test("trim drag converts timeline milliseconds to source milliseconds", () => {
  const rows = timelineRows(doc)[0];
  const main = trimBlock(doc, rows[0], "end", 750);
  assert.equal(main.patch.segments[0].end, 2500);
  const extra = trimBlock(doc, rows[2], "start", 3500);
  assert.equal(extra.patch.clips[0].start, 250);
  assert.equal(extra.end, 4500);
});

const pose = { x: 0.5, y: 0.5, rotation: 0, scale: 1 };
const middle = { ...pose, opacity: 0, rotation: 90, at: 50 };
const transform = { ...centered, points: [middle], end: pose };
test("opacity defaults to opaque on either side of an intermediate point", () => {
  assert.equal(poseAt(transform, 250, 1000).opacity, 0.5);
  assert.equal(poseAt(transform, 500, 1000).opacity, 0);
  assert.equal(poseAt(transform, 750, 1000).rotation, 45);
  assert.equal(poseAt(transform, 1000, 1000).opacity, 1);
});

test("project retains motion and rejects invalid curves and unordered keyframes", () => {
  const curve = { ...doc, speed: [0.5, 1, 2], transform };
  assert.deepEqual(
    projectSchema.parse(JSON.parse(JSON.stringify(curve))),
    curve,
  );
  for (const speed of [0, 3, [1, 1], [1, 3, 1]])
    assert.equal(projectSchema.safeParse({ ...doc, speed }).success, false);
  for (const points of [
    [middle, middle],
    [middle, { ...middle, at: 40 }],
    [{ ...middle, opacity: 2 }],
  ]) {
    assert.equal(
      projectSchema.safeParse({ ...doc, transform: { ...transform, points } })
        .success,
      false,
    );
  }
});

test("library sorting reads rendered duration and falls back for old documents", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const stmt = db.prepare(
    "SELECT " + durationSql + " AS ms FROM (SELECT ? AS document)",
  );
  assert.equal(
    stmt.get(JSON.stringify({ ...doc, outputMs: outputDuration(doc) })).ms,
    5000,
  );
  assert.equal(
    stmt.get(JSON.stringify({ ...doc, speed: undefined, clips: [] })).ms,
    6000,
  );
});
