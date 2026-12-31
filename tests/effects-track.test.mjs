import { test } from "node:test";
import assert from "node:assert/strict";
import { demo, initialStyle } from "../src/clip.ts";
import { timelineRows } from "../src/tracks.ts";
import { editBlock, trimBlock } from "../src/track-edit.ts";

const fx = (start, end, kind = "grain") => ({
  start,
  end,
  kind,
  intensity: 0.65,
});
const project = (...effects) => ({
  ...initialStyle,
  uri: demo,
  start: 0,
  end: 5000,
  duration: 5000,
  effects,
});
const lanes = (doc) => timelineRows(doc).filter(([b]) => b.group === "effects");

test("effect lanes pack adjacent ranges and preserve render indices", () => {
  const doc = project(fx(2000, 3000), fx(0, 2000, "vhs"), fx(500, 2500));
  const rows = lanes(doc);
  assert.deepEqual(
    rows.map((row) => row.map((b) => b.index)),
    [[1, 0], [2]],
  );
  assert.match(rows[0][0].label, /VHS/);
  assert.equal(doc.effects[0].start, 2000);
});

test("move snaps either edge, keeps duration, order and intensity, and clamps to output", () => {
  const doc = project(fx(4000, 4500), fx(500, 1500, "vhs"));
  const b = lanes(doc)[0][0];
  const move = (delta) => editBlock(doc, b, "move", delta, [3000], 20);
  assert.deepEqual(move(1490).patch.effects, [
    doc.effects[0],
    fx(2000, 3000, "vhs"),
  ]);
  assert.equal(move(2510).start, 3000);
  assert.equal(move(-600).start, 0);
  assert.equal(move(6000).end, 5000);
  assert.equal(doc.effects[1].start, 500);
});

test("trim snaps edges and refuses a fifth simultaneous effect", () => {
  const doc = project(
    ...Array.from({ length: 4 }, () => fx(0, 1000)),
    fx(1500, 2500),
  );
  const b = lanes(doc)[0][1];
  assert.equal(editBlock(doc, b, "start", -505, [1000], 10).start, 1000);
  assert.equal(editBlock(doc, b, "end", 505, [3000], 10).end, 3000);
  assert.equal(trimBlock(doc, b, "start", 999), null);
  assert.equal(editBlock(doc, b, "move", -510, [], 0), null);
  assert.equal(trimBlock(project(), b, "end", 3000), null);
});

test("shortening the video clips visible effects without destroying later ranges", () => {
  const doc = project(fx(2000, 3500), fx(3000, 4000));
  const short = { ...doc, end: 3000 };
  const blocks = lanes(short).flat();
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].end, 3000);
  assert.equal(trimBlock(short, blocks[0], "end", 4000), null);
  assert.deepEqual(
    editBlock(short, blocks[0], "move", -500, [], 0).patch.effects,
    [fx(1500, 2500), fx(3000, 4000)],
  );
  assert.equal(lanes(doc).flat()[0].end, 3500);
});
