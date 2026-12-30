import test from "node:test";
import assert from "node:assert/strict";
import { alignJoins, beatCuts, visibleBeats } from "../src/beats.ts";
import { defaults, audioSchema } from "../src/audio.ts";
import { initialStyle, demo, projectSchema } from "../src/clip.ts";
import { outputDuration, clipOffset } from "../src/video-layers.ts";
import { timelineRows } from "../src/tracks.ts";
import { editBlock } from "../src/track-edit.ts";
const beats = Array.from({ length: 12 }, (_, i) => i * 500);
const track = {
  ...defaults,
  uri: "audio:click.wav",
  name: "click",
  duration: 6000,
  start: 0,
  peaks: [],
  beats,
};
const clip = { uri: demo, start: 0, end: 2240, duration: 10000, fit: "cover" };
const doc = {
  ...initialStyle,
  ...clip,
  clips: [
    { ...clip, end: 2300 },
    { ...clip, end: 1500 },
  ],
  audio: { source: defaults, track },
};
test("musical markers follow trim, offsets and visibility without including the end", () => {
  assert.deepEqual(
    visibleBeats({ ...track, inPoint: 500, outPoint: 2000, start: 100 }, 6000),
    [100, 600, 1100],
  );
  assert.deepEqual(visibleBeats({ ...track, start: 100 }, 1100), [100, 600]);
  assert.deepEqual(visibleBeats({ ...track, beatsHidden: true }, 6000), []);
  assert.deepEqual(visibleBeats(undefined, 6000), []);
});
test("beat splits skip gaps, respect speed and preserve duration", () => {
  const source = {
    ...doc,
    end: 7000,
    speed: 2,
    segments: [
      { start: 0, end: 2000 },
      { start: 3000, end: 7000 },
    ],
  };
  const result = beatCuts(source, beats, 2);
  assert.equal(result.count, 1);
  assert.deepEqual(
    result.segments.map((s) => s.end),
    [2000, 5000, 7000],
  );
  assert.equal(
    outputDuration({ ...source, segments: result.segments }),
    outputDuration(source),
  );
  const many = beatCuts(
    { ...doc, end: 10000 },
    Array.from({ length: 90 }, (_, i) => i * 100),
    1,
  );
  assert.equal(many.segments.length, 64);
  assert.ok(many.truncated);
});
test("align joins in sequence without mutating clips, extending sources or trimming the last clip", () => {
  const result = alignJoins(doc, beats);
  const next = projectSchema.parse({ ...doc, ...result.patch });
  assert.equal(result.count, 2);
  assert.equal(clipOffset(next, 0), 2000);
  assert.equal(clipOffset(next, 1), 4000);
  assert.equal(outputDuration(next), 5500);
  assert.equal(doc.clips[0].end, 2300);
  assert.equal(alignJoins(next, beats).count, 0);
  assert.equal(alignJoins(doc, [1000]).count, 0);
});
test("beat snap follows the magnet tolerance", () => {
  const first = timelineRows(doc)[0][0];
  assert.equal(editBlock(doc, first, "end", -235, beats, 10).end, 2000);
  assert.equal(editBlock(doc, first, "end", -235, beats, 0).end, 2005);
});
test("legacy tracks work and invalid beat arrays are rejected", () => {
  const parse = (beats) =>
    audioSchema.safeParse({ source: defaults, track: { ...track, beats } })
      .success;
  assert.ok(parse(undefined));
  for (const values of [[0, 0], [6000], [-1], [100, 50], [1.5]])
    assert.equal(parse(values), false);
});
