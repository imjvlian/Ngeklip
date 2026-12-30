import test from "node:test";
import assert from "node:assert/strict";
import {
  hasPipEffect,
  maskBox,
  blends,
  masks,
  defaultCutout,
  parseKeyColor,
} from "../src/pip-style.ts";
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

test("chroma and person removal remain independent across PiP layers, masks, undo and redo", () => {
  const chroma = {
    ...defaultCutout,
    color: "#0000FF",
    tolerance: 0.55,
    softness: 0.15,
  };
  const person = { ...defaultCutout, mode: "person" };
  const layers = [
    { ...pip, cutout: chroma, mask: "circle", blend: "screen" },
    { ...pip, cutout: person },
  ];
  const edit = editorHistory(initialHistory(doc), {
    type: "edit",
    patch: { pip: layers },
  });
  const parsed = projectSchema.parse(JSON.parse(JSON.stringify(edit.doc)));
  assert.deepEqual(parsed.pip, layers);
  assert.equal(hasPipEffect(parsed.pip[1]), false);
  const undo = editorHistory(edit, { type: "undo" });
  assert.deepEqual(undo.doc, doc);
  assert.deepEqual(editorHistory(undo, { type: "redo" }).doc.pip, layers);
  assert.deepEqual(
    projectSchema.parse({ ...doc, pip: [{ ...pip, cutout: undefined }] }).pip[0]
      .cutout,
    undefined,
  );
});

test("only valid six-digit key colors can be applied", () => {
  assert.equal(parseKeyColor(" 12aBc3 "), "#12ABC3");
  assert.equal(parseKeyColor("#00ff00"), "#00FF00");
  for (const value of [
    "",
    "#0f0",
    "#ff000000",
    "#00gg00",
    "##FFFFFF",
    "abc def",
  ])
    assert.equal(parseKeyColor(value), undefined);
});

test("cutout validation rejects missing fields and out-of-range parameters", () => {
  const accepts = (cutout) =>
    projectSchema.safeParse({ ...doc, pip: [{ ...pip, cutout }] }).success;
  assert.equal(accepts({ ...defaultCutout, tolerance: 0, softness: 1 }), true);
  for (const patch of [
    { mode: "unknown" },
    { color: "00FF00" },
    { color: "#xyz" },
    { tolerance: -0.05 },
    { softness: 1.05 },
    { tolerance: NaN },
    { softness: undefined },
  ])
    assert.equal(accepts({ ...defaultCutout, ...patch }), false);
});
