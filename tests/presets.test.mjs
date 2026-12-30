import { test } from "node:test";
import assert from "node:assert/strict";
import { demo, initialStyle, projectSchema } from "../src/clip.ts";
import { presets, applyPreset, filterPresets } from "../src/presets.ts";

for (const { title, style } of presets) {
  test(title + " can be saved as a demo project", () => {
    const doc = {
      ...initialStyle,
      ...style,
      uri: demo,
      start: 0,
      end: 10000,
      duration: 10000,
    };
    assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(doc))), doc);
  });
}
test("templates have stable unique IDs and can be filtered by title, caption, position and favorites", () => {
  assert.equal(new Set(presets.map((p) => p.id)).size, presets.length);
  const favorites = ["senja", "podcast"];
  assert.equal(filterPresets("  CATATAN ", favorites, true)[0].id, "senja");
  assert.equal(filterPresets("Kata mereka", favorites, true)[0].id, "podcast");
  assert.equal(filterPresets("Bawah", favorites, true).length, 2);
  assert.deepEqual(filterPresets("Sorotan", favorites, true), []);
  assert.equal(filterPresets("Sorotan", favorites, false).length, 1);
  assert.deepEqual(filterPresets("", [], true), []);
});
test("applying a text style keeps the original project and its media edits intact", () => {
  const doc = Object.freeze({
    ...initialStyle,
    uri: "local:123.mp4",
    fileName: "Pantai.mp4",
    fit: "contain",
    caption: "Subtitel saya",
    start: 1200,
    end: 3400,
    duration: 7400,
  });
  for (const { style } of presets) {
    const applied = applyPreset(doc, style);
    assert.deepEqual(projectSchema.parse(applied), {
      ...doc,
      ...style,
      caption: doc.caption,
    });
    assert.equal(
      applyPreset({ ...doc, caption: "  " }, style).caption,
      style.caption,
    );
  }
});
