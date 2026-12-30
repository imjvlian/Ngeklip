import test from "node:test";
import assert from "node:assert/strict";
import { projectSchema, initialStyle, demo } from "../src/clip.ts";
import {
  textLayers,
  freshLayer,
  layerPatch,
  moveLayer,
  applyPreset,
  presets,
} from "../src/presets.ts";
const legacy = {
  ...initialStyle,
  caption: "Satu",
  uri: demo,
  start: 0,
  end: 2000,
  duration: 3000,
};
test("legacy projects retain text and support independent duplicate, order and removal", () => {
  const [first] = textLayers(legacy);
  const copy = freshLayer(legacy, first);
  assert.notEqual(first.id, copy.id);
  copy.caption = "Dua";
  copy.start = 500;
  const layers = moveLayer([first, copy], 0, 1);
  const doc = projectSchema.parse({ ...legacy, ...layerPatch(layers) });
  assert.equal(doc.caption, "Dua");
  assert.equal(doc.layers[1].caption, "Satu");
  assert.equal(applyPreset(doc, presets[0].style).layers[0].start, 500);
  assert.deepEqual(textLayers({ ...doc, ...layerPatch([]) }), []);
  assert.equal(legacy.caption, "Satu");
});
test("layer intervals and identifiers are validated before save", () => {
  const [layer] = textLayers(legacy);
  for (const layers of [
    [layer, layer],
    [{ ...layer, start: 3000 }],
    [{ ...layer, end: 3001 }],
    [{ ...layer, start: -1 }],
  ]) {
    assert.equal(projectSchema.safeParse({ ...legacy, layers }).success, false);
  }
});
