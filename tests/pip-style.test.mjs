import test from "node:test";
import assert from "node:assert/strict";
import { hasPipEffect, maskBox, blends, masks } from "../src/pip-style.ts";
import { demo, initialStyle, projectSchema } from "../src/clip.ts";
import { initialHistory, editorHistory } from "../src/history.ts";

const source = { uri: demo, start: 0, end: 3000, duration: 10000 };
const pip = {
  ...source,
  offset: 100,
  transform: { x: 0.5, y: 0.5, rotation: 25, crop: 0, scale: 0.6 },
};
const doc = { ...source, ...initialStyle, pip: [pip] };
test("older PiP stays full frame and bypasses the extra compositing pass", () => {
  assert.deepEqual(projectSchema.parse(doc), doc);
  assert.equal(hasPipEffect(pip), false);
  assert.equal(
    hasPipEffect({ ...pip, blend: "normal", mask: "none", maskSize: 0.2 }),
    false,
  );
  assert.deepEqual(maskBox({ mask: "none", maskSize: 0.2 }), {
    width: 1,
    height: 1,
    round: false,
  });
});
test("circle and square use equal pixel dimensions on a 9:16 canvas", () => {
  for (const mask of masks) {
    const box = maskBox({ mask, maskSize: 0.8 });
    assert.equal(box.round, mask === "circle" || mask === "oval");
    if (mask === "square" || mask === "circle")
      assert.equal(720 * box.width, 1280 * box.height);
    else assert.equal(box.width, box.height);
  }
});
test("mask and blend combinations round trip with independent layers and undo", () => {
  for (const blend of blends)
    for (const mask of masks) {
      const layer = { ...pip, mask, maskSize: 0.65, blend };
      const edit = editorHistory(initialHistory(doc), {
        type: "edit",
        patch: { pip: [pip, layer] },
      });
      assert.deepEqual(
        projectSchema.parse(JSON.parse(JSON.stringify(edit.doc))),
        edit.doc,
      );
      assert.equal(hasPipEffect(layer), mask !== "none" || blend !== "normal");
      assert.deepEqual(editorHistory(edit, { type: "undo" }).doc, doc);
    }
});
test("reject malformed PiP effects before export", () => {
  for (const patch of [
    { mask: "unknown" },
    { maskSize: 0 },
    { maskSize: 1.1 },
    { blend: "invalid" },
  ]) {
    assert.equal(
      projectSchema.safeParse({ ...doc, pip: [{ ...pip, ...patch }] }).success,
      false,
    );
  }
});
