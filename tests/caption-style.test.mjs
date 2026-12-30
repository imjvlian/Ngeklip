import test from "node:test";
import assert from "node:assert/strict";
import {
  projectSchema,
  templateSchema,
  initialStyle,
  demo,
} from "../src/clip.ts";
import { captionOnly, applyPreset } from "../src/presets.ts";
const doc = {
  ...initialStyle,
  uri: demo,
  start: 0,
  end: 1000,
  duration: 1000,
  caption: "Judul",
  x: 0.33,
  y: 0.77,
  scale: 1.3,
  rotation: -22,
  font: "serif",
  stroke: true,
  shadow: true,
  background: false,
};
test("caption transformations round trip through projects and templates without media", () => {
  const parsed = projectSchema.parse(doc);
  const style = captionOnly(parsed);
  const template = templateSchema.parse({ version: 1, title: "Uji", style });
  assert.deepEqual(style, template.style);
  assert.deepEqual(
    applyPreset({ ...doc, x: 0, font: "monospace" }, style),
    doc,
  );
  assert.equal(applyPreset(doc, captionOnly(initialStyle)).x, undefined);
  assert.equal(style.uri, undefined);
});
test("reject invalid caption transforms", () => {
  for (const patch of [
    { x: -1 },
    { y: 2 },
    { scale: 0 },
    { rotation: 181 },
    { font: "bad" },
  ])
    assert.equal(projectSchema.safeParse({ ...doc, ...patch }).success, false);
});
