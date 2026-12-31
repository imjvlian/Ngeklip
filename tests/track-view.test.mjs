import { test } from "node:test";
import assert from "node:assert/strict";
import { initialStyle, projectSchema, demo } from "../src/clip.ts";
import { speechPlan } from "../src/transcript.ts";
import { buildSubtitles } from "../src/subtitles.ts";
import { timelineRows } from "../src/tracks.ts";
import { editBlock, zoomWindow } from "../src/track-edit.ts";
import {
  alignedEdge,
  visibleBlocks,
  timelineZoomLimit,
} from "../src/track-view.ts";

const base = projectSchema.parse({
  ...initialStyle,
  uri: demo,
  duration: 10000,
  start: 0,
  end: 9000,
});
const doc = projectSchema.parse({
  ...base,
  subtitles: buildSubtitles({
    ...speechPlan(base),
    cues: [
      [0, 1000, "Senja."],
      [2000, 3000, "Di tepi sungai."],
      [4500, 5600, "Malam."],
    ],
  }),
});
const row = timelineRows(doc)[1];
test("subtitle row keeps original indices and disappears after video timing changes", () => {
  assert.deepEqual(
    row.map((b) => [b.group, b.index, b.start, b.end]),
    [
      ["subtitles", 0, 0, 1000],
      ["subtitles", 1, 2000, 3000],
      ["subtitles", 2, 4500, 5600],
    ],
  );
  assert.equal(
    timelineRows({ ...doc, end: 8000 }).some((r) => r[0].group === "subtitles"),
    false,
  );
});
test("subtitle shift snaps both edges and never overlaps the neighbouring cues", () => {
  const slide = (delta, anchors = [], tol = 0) =>
    editBlock(doc, row[1], "move", delta, anchors, tol).patch.subtitles.cues[1];
  assert.deepEqual(slide(998, [4000], 12), [3000, 4000, "Di tepi sungai."]);
  assert.deepEqual(slide(998, [4000], 0), [2998, 3998, "Di tepi sungai."]);
  assert.deepEqual(slide(3000), [3500, 4500, "Di tepi sungai."]);
  assert.deepEqual(slide(-3000), [1000, 2000, "Di tepi sungai."]);
  assert.equal(doc.subtitles.cues[1][0], 2000);
});
test("caption trim respects neighbours, one millisecond minimum and style", () => {
  const result = editBlock(doc, row[1], "start", -4000, [], 0);
  assert.equal(result.start, 1000);
  assert.deepEqual(result.patch.subtitles.style, doc.subtitles.style);
  const end = editBlock(doc, row[1], "end", -4000, [], 0);
  assert.equal(end.end, 2001);
  projectSchema.parse({ ...doc, ...end.patch });
});
test("magnetic guide follows the correct edge and ignores an unchanged trim edge", () => {
  assert.equal(alignedEdge("start", 901, 2000, [900, 2000]), undefined);
  assert.equal(alignedEdge("end", 900, 1998, [900, 2000]), undefined);
  assert.equal(alignedEdge("move", 901, 2000, [900, 2000]), 2000);
  assert.equal(alignedEdge("move", 0, 1099, [0, 2000]), 0);
});
test("long subtitle tracks keep the selected cue and limit rendered blocks", () => {
  const all = Array.from({ length: 3600 }, (_, index) => ({
    ...row[0],
    index,
    start: index * 1000,
    end: index * 1000 + 900,
  }));
  const visible = visibleBlocks(all, 0, 3600000, 360, "subtitles1201");
  assert.ok(visible.length <= 60);
  assert.ok(visible.includes(all[1201]));
  const max = timelineZoomLimit(3600000);
  const view = zoomWindow({ zoom: 1, start: 0 }, 3600000, max, 0.5, 0.5, max);
  const zoomed = visibleBlocks(all, view.start, 3600000 / view.zoom, 360);
  assert.deepEqual(
    zoomed.map((b) => b.index),
    [1797, 1798, 1799, 1800, 1801, 1802],
  );
});
