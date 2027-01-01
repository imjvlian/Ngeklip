import { gamingSquad } from "../src/gaming-squad.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { initialStyle } from "../src/clip.ts";
import { projectPresets } from "../src/project-presets.ts";
import {
  restoreProjectEdit,
  projectSlots,
  applyEdit,
} from "../src/edit-template.ts";
import { locateSquadHost, followFacecamTrim } from "../src/facecam.ts";
const edit = projectPresets.find((p) => p.id === "gaming-cam").edit;
const gameplay = { uri: "local:match.mp4", duration: 51400 };
const media = { videos: [gameplay], pip: [], images: [], tracks: [] };
const scan = (faces) =>
  locateSquadHost({
    aspect: 16 / 9,
    duration: 51400,
    samples: Array.from({ length: 5 }, () => ({
      faces,
      movement: 0.5,
      detail: 0.3,
    })),
  });
test("Gaming Facecam uses the detected player only and follows the full gameplay clock", () => {
  assert.deepEqual(projectSlots(edit), {
    videos: 1,
    pip: 0,
    images: 0,
    tracks: 0,
  });
  for (const [x, y] of [
    [0.12, 0.14],
    [0.88, 0.14],
    [0.15, 0.83],
    [0.89, 0.85],
  ]) {
    const area = scan([[x, y, 0.08, 0.13]]);
    const doc = restoreProjectEdit(edit, media, area);
    assert.equal(doc.end, 51400);
    assert.equal(doc.layers[0].caption, "PLAY OF THE DAY");
    assert.equal(doc.layers[0].layerMotion.enter.kind, "pop");
    assert.equal(doc.pip.length, 1);
    const cam = doc.pip[0];
    assert.equal(cam.uri, gameplay.uri);
    assert.deepEqual(cam.facecam, area);
    assert.ok(
      area.left < x && area.right > x && area.top < y && area.bottom > y,
    );
    assert.ok(area.right - area.left < 0.4);
    assert.equal(cam.end, doc.end);
    assert.equal(followFacecamTrim(doc, { start: 3000 }).pip[0].start, 3000);
  }
});
test("Missing detection produces no duplicate, even from a project containing an old crop", () => {
  const area = scan([]);
  assert.deepEqual(restoreProjectEdit(edit, media, area).pip, []);
  assert.throws(
    () => restoreProjectEdit(edit, { ...media, pip: [gameplay] }),
    RangeError,
  );
  const old = { ...initialStyle, ...gameplay, start: 1200, end: 43000 };
  const existing = applyEdit(old, edit, scan([[0.12, 0.15, 0.08, 0.13]]));
  const fixed = applyEdit(existing, edit, scan([[0.88, 0.81, 0.08, 0.13]]));
  assert.ok(fixed.pip[0].facecam.left > 0.6);
  assert.equal(fixed.pip[0].start, 1200);
  assert.equal(fixed.pip[0].end, 43000);
  assert.deepEqual(applyEdit(existing, edit, area).pip, []);
  assert.ok(existing.pip[0].facecam.left < 0.2);
});

test("Gaming Facecam matches the Squad host and fills the remaining canvas with gameplay", () => {
  const area = scan([[0.12, 0.15, 0.08, 0.13]]);
  const original = {
    ...initialStyle,
    ...gameplay,
    start: 0,
    end: gameplay.duration,
    fit: "contain",
  };
  const squad = gamingSquad(original, area);
  for (const doc of [
    applyEdit(original, edit, area),
    restoreProjectEdit(edit, media, area),
  ]) {
    assert.equal(doc.fit, "cover");
    assert.equal(doc.pip.length, 1);
    assert.deepEqual(doc.pip[0].transform, squad.pip[0].transform);
    const ranges = [doc.pip[0], doc].map(({ transform: t }) =>
      [t.frameCrop.top, t.frameCrop.bottom].map((edge) =>
        Math.round(100 * (t.y + (edge - 0.5) * t.scale)),
      ),
    );
    assert.deepEqual(ranges, [
      [0, 46],
      [46, 100],
    ]);
  }
});
