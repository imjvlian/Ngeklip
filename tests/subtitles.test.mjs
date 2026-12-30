import { test } from "node:test";
import assert from "node:assert/strict";
import { demo, initialStyle, projectSchema } from "../src/clip.ts";
import { speechPlan } from "../src/transcript.ts";
import {
  buildSubtitles,
  currentSubtitles,
  adjustCue,
  subtitleAt,
} from "../src/subtitles.ts";
const doc = {
  ...initialStyle,
  uri: demo,
  start: 0,
  end: 5000,
  duration: 10000,
};
const t = {
  ...speechPlan(doc),
  cues: [
    [0, 500, "Halo"],
    [550, 900, "dunia."],
    [900, 1200, "Ya"],
    [2400, 4000, "Senja"],
  ],
};
const track = buildSubtitles(t);
test("subtitle phrases respect punctuation, silence and half-open intervals", () => {
  assert.deepEqual(track.cues, [
    [0, 900, "Halo dunia."],
    [900, 1200, "Ya"],
    [2400, 4000, "Senja"],
  ]);
  assert.equal(subtitleAt(track.cues, 900)[2], "Ya");
  assert.equal(subtitleAt(track.cues, 1200), undefined);
  assert.equal(subtitleAt(track.cues, 4000), undefined);
  assert.equal(t.cues[0][2], "Halo");
});
test("splits long segments without breaking emoji or losing end time", () => {
  const text = "🌇".repeat(501);
  const rows = buildSubtitles({ ...t, cues: [[100, 4900, text]] }).cues;
  assert.ok(rows.length > 32);
  assert.equal(rows.map((r) => r[2]).join(""), text);
  assert.ok(rows.every((r) => r[2].isWellFormed()));
  assert.equal(rows.at(-1)[1], 4900);
});
test("edits clamp to neighbours and project bounds", () => {
  assert.deepEqual(adjustCue(track, 1, 0, -100), track.cues[1]);
  assert.equal(adjustCue(track, 1, 1, 2000)[1], 2400);
  assert.equal(adjustCue(track, 2, 1, 2000)[1], 5000);
});
test("subtitle timing is independent of transcript but tied to exact cuts", () => {
  const project = projectSchema.parse({ ...doc, subtitles: track });
  assert.deepEqual(currentSubtitles(project), track);
  assert.equal(currentSubtitles({ ...project, start: 100 }), undefined);
  assert.equal(
    projectSchema.safeParse({
      ...doc,
      subtitles: {
        ...track,
        cues: [
          [0, 200, "a"],
          [100, 300, "b"],
        ],
      },
    }).success,
    false,
  );
});
