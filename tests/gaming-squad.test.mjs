import test from "node:test";
import assert from "node:assert/strict";
import { initialStyle, demo, projectSchema } from "../src/clip.ts";
import {
  applyEdit,
  projectSlots,
  captureProjectEdit,
  restoreProjectEdit,
} from "../src/edit-template.ts";
import { projectPresets } from "../src/project-presets.ts";
import {
  gamingSquad,
  discordCrop,
  hostBottomRight,
  discordTopRight,
} from "../src/gaming-squad.ts";
import { followFacecamTrim, correctFacecam } from "../src/facecam.ts";

const preset = projectPresets.find((p) => p.id === "gaming-squad");
const video = { uri: demo, duration: 60000 };
const media = { videos: [video], pip: [], images: [], tracks: [] };
const doc = { ...initialStyle, ...video, start: 1200, end: 45500 };
test("Gaming Squad fills 9:16 with three contiguous bands from one full recording", () => {
  const edit = preset.edit;
  assert.deepEqual(projectSlots(edit), {
    videos: 1,
    pip: 0,
    images: 0,
    tracks: 0,
  });
  const layout = restoreProjectEdit(edit, media);
  assert.equal(layout.end, 60000);
  assert.equal(layout.caption, "");
  assert.equal(layout.pip.length, 2);
  assert.equal(layout.pip[1].discord, true);
  const ranges = [...layout.pip, layout].map(({ transform: t }) =>
    [t.frameCrop.top, t.frameCrop.bottom].map((y) =>
      Math.round((t.y + (y - 0.5) * t.scale) * 100),
    ),
  );
  assert.deepEqual(ranges, [
    [0, 46],
    [46, 52],
    [52, 100],
  ]);
  for (const p of layout.pip) {
    assert.equal(p.uri, layout.uri);
    assert.equal(p.offset, 0);
    const { left, right, top, bottom } = p.facecam;
    const aspect = ((right - left) * 16) / 9 / (bottom - top);
    assert.ok(
      Math.abs(
        aspect -
          9 / 16 / (p.transform.frameCrop.bottom - p.transform.frameCrop.top),
      ) < 1e-6,
    );
  }
});
test("Existing camera, trim and caption survive applying Gaming Squad", () => {
  const original = gamingSquad(doc);
  const host = original.pip[0];
  host.facecam = correctFacecam(host.facecam, -2);
  const layout = applyEdit(
    { ...doc, pip: [host], caption: "Tes" },
    preset.edit,
  );
  assert.deepEqual(layout.pip[0].facecam, host.facecam);
  assert.equal(layout.caption, "Tes");
  const changed = followFacecamTrim(layout, { start: 3000, end: 40000 });
  for (const p of changed.pip)
    assert.deepEqual([p.start, p.end], [3000, 40000]);
  assert.equal(gamingSquad(layout), layout);
  assert.throws(() => applyEdit({ ...doc, speed: 2 }, preset.edit), RangeError);
});
test("Custom Discord framing survives project and template round trips", () => {
  const layout = gamingSquad(doc);
  const crop = correctFacecam(discordCrop(0.5), 0, 0, 1.2);
  layout.pip[1].facecam = crop;
  const saved = captureProjectEdit(
    projectSchema.parse(JSON.parse(JSON.stringify(layout))),
    preset.style,
  );
  const restored = restoreProjectEdit(saved, media);
  assert.equal(restored.pip[1].discord, true);
  assert.deepEqual(restored.pip[1].facecam, crop);
  assert.equal(restored.end, doc.end);
});

test("Gaming Squad separates the lower-right host from all seven upper-right tiles", () => {
  const host = gamingSquad(doc).pip[0];
  for (const facecam of [
    { left: 0.82, right: 0.96, top: 0, bottom: 0.185 },
    { left: 0.85, right: 0.99, top: 0.77, bottom: 0.956 },
    host.facecam,
  ]) {
    const [primary, row] = gamingSquad({
      ...doc,
      pip: [{ ...host, facecam }],
    }).pip;
    assert.deepEqual(primary.facecam, hostBottomRight);
    assert.deepEqual(row.facecam, discordTopRight);
    assert.ok(primary.facecam.top > row.facecam.bottom);
    assert.equal(primary.facecam.bottom, 1);
    assert.equal(primary.facecam.right, 1);
    assert.ok(row.facecam.left < 0.34 && row.facecam.left > 0.32);
    assert.equal(row.facecam.right, 1);
    assert.equal(row.facecam.top, 0);
  }
});
