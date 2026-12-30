import test from "node:test";
import assert from "node:assert/strict";
import {
  gradeSchema,
  colorValues,
  neutral,
  channels,
  presets,
} from "../src/color-grade.ts";
import { demo, initialStyle, projectSchema } from "../src/clip.ts";
import { initialHistory, editorHistory } from "../src/history.ts";
const mono = { ...neutral, preset: "Mono" };
const clip = { uri: demo, start: 0, end: 3000, duration: 10000, fit: "cover" };
const pip = {
  uri: demo,
  start: 0,
  end: 3000,
  duration: 10000,
  offset: 100,
  transform: { x: 0.5, y: 0.5, scale: 0.5, rotation: 0, crop: 0 },
};
const doc = { ...initialStyle, ...clip };
test("neutral and zero intensity bypass rendering without discarding corrections", () => {
  assert.equal(colorValues(undefined), undefined);
  assert.equal(colorValues(neutral), undefined);
  assert.equal(colorValues({ ...mono, intensity: 0 }), undefined);
  assert.deepEqual(
    colorValues({ ...mono, intensity: 0, adjustments: { exposure: 15 } }),
    [0, 0, 0, 15, 0, 0, 0, 0],
  );
  assert.deepEqual(
    colorValues({ ...mono, intensity: 50 }),
    [0, 0, -50, 0, 0, 0, 0, 0],
  );
});
test("native channel order and bounds are stable across preset blends", () => {
  assert.deepEqual(channels, [
    "brightness",
    "contrast",
    "saturation",
    "exposure",
    "temperature",
    "tint",
    "highlights",
    "shadows",
  ]);
  for (const preset of presets)
    for (const limit of [-100, 100]) {
      const adjustments = Object.fromEntries(channels.map((k) => [k, limit]));
      const values = colorValues({ preset, intensity: 100, adjustments });
      assert.equal(values.length, 8);
      assert.ok(values.every((v) => Number.isFinite(v) && Math.abs(v) <= 100));
    }
});
test("schema rejects invalid values, including unknown channels", () => {
  for (const change of [
    { intensity: 101 },
    { preset: "?" },
    { adjustments: { tint: -101 } },
    { adjustments: { unknown: 0 } },
    { adjustments: { brightness: NaN } },
  ]) {
    assert.equal(gradeSchema.safeParse({ ...mono, ...change }).success, false);
  }
});
test("old documents stay neutral and per-video grades survive save and undo", () => {
  assert.deepEqual(projectSchema.parse(doc), doc);
  const graded = {
    ...doc,
    grade: mono,
    clips: [{ ...clip, grade: { ...neutral, preset: "Sejuk" } }],
    pip: [{ ...pip, grade: { ...neutral, preset: "Hangat" } }],
  };
  assert.deepEqual(
    projectSchema.parse(JSON.parse(JSON.stringify(graded))),
    graded,
  );
  const reset = editorHistory(initialHistory(graded), {
    type: "edit",
    patch: { grade: undefined },
  });
  assert.equal(reset.doc.grade, undefined);
  assert.deepEqual(reset.doc.pip, graded.pip);
  assert.deepEqual(editorHistory(reset, { type: "undo" }).doc, graded);
});
