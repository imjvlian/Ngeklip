import test from "node:test";
import assert from "node:assert/strict";
import { projectSchema, initialStyle } from "../src/clip.ts";
import { speechPlan } from "../src/transcript.ts";
import { buildSubtitles, subtitleIndex } from "../src/subtitles.ts";
import { timelineRows } from "../src/tracks.ts";
import { visibleBlocks } from "../src/track-view.ts";
import {
  outputDuration,
  outputToPrimary,
  primaryToOutput,
  appendedAt,
  inset,
} from "../src/video-layers.ts";
import { sampleTimes } from "../src/timeline.ts";

const range = (end) => ({
  uri: "local:long.mp4",
  start: 0,
  end,
  duration: end,
  fit: "cover",
});
const all = (length, make) => Array.from({ length }, (_, i) => make(i));
test("30 minute multilayer project retains timing through a save and reload", () => {
  const length = 1800000;
  const doc = projectSchema.parse({
    ...initialStyle,
    ...range(length),
    segments: all(64, (i) => ({ start: i * 28125, end: (i + 1) * 28125 })),
    clips: all(12, () => range(5000)),
    layers: all(32, (i) => ({
      ...initialStyle,
      id: "text" + i,
      caption: "Judul " + i,
      start: i * 1000,
      end: length,
    })),
    images: all(6, (i) => ({
      uri: "image:layer" + i + ".png",
      width: 0.15,
      aspect: 1,
      x: 0.5,
      y: 0.5,
      rotation: 0,
      start: i * 1000,
      end: length,
    })),
    pip: all(2, (i) => ({
      ...range(length),
      offset: 0,
      transform: { ...inset, x: i ? 0.25 : 0.75 },
    })),
  });
  const total = outputDuration(doc);
  assert.equal(total, length + 60000);
  const plan = speechPlan(doc);
  const subtitles = buildSubtitles({
    ...plan,
    cues: all(total / 500, (i) => [i * 500, i * 500 + 490, "Teks " + i + "."]),
  });
  const restored = projectSchema.parse(
    JSON.parse(JSON.stringify({ ...doc, subtitles })),
  );
  const rows = timelineRows(restored);
  assert.equal(rows[0].length, 76);
  assert.equal(rows[1].length, total / 500);
  assert.equal(sampleTimes(restored.duration).length, 8);
  for (let i = 0; i < 1000; i++) {
    const ms = (i * 123457) % length;
    assert.equal(primaryToOutput(restored, outputToPrimary(restored, ms)), ms);
  }
  assert.equal(appendedAt(restored, total - 1).index, 11);
  assert.equal(subtitleIndex(restored.subtitles.cues, total - 1), -1);
  assert.equal(subtitleIndex(restored.subtitles.cues, total - 20), 3719);
  assert.equal(
    visibleBlocks(rows[1], total - 5000, 5000, 360).at(-1).index,
    3719,
  );
});

test("40,000 subtitles preserve the reference selection and bound lookups at both zoom extremes", () => {
  const row = all(40000, (i) => ({
    group: "subtitles",
    index: i,
    start: i * 100,
    end: i * 100 + 65,
    label: "caption",
  }));
  for (const [start, span, width, selection] of [
    [0, 4000000, 360, 39999],
    [3995000, 5000, 300, 39977],
    [11, 12222, 361, 78],
    [65, 36, 72, 0],
    [152.3, 10487.8, 216, 1],
    [99, 1, 333, 1],
    [0, 900000, 99, 9000],
  ]) {
    let reads = 0;
    const counted = new Proxy(row, {
      get(target, key) {
        if (/^\d+$/.test(String(key))) reads++;
        return target[key];
      },
    });
    const actual = visibleBlocks(
      counted,
      start,
      span,
      width,
      "subtitles" + selection,
    );
    const expected = [];
    let last = -Infinity;
    for (const b of row) {
      if (b.end <= start) continue;
      if (b.start >= start + span) break;
      if (b.start - last < (6 * span) / width) {
        if (b.index === selection) expected[expected.length - 1] = b;
      } else {
        expected.push(b);
        last = b.start;
      }
    }
    assert.deepEqual(actual, expected);
    assert.ok(reads < 1500, "excess lookups: " + reads);
  }
});
