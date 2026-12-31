import test from "node:test";
import assert from "node:assert/strict";
import { reframeSpeaker } from "../src/speaker.ts";
import {
  cameraPlan,
  cameraAt,
  activeCamera,
  cameraSchema,
} from "../src/camera.ts";
import { layoutNames, smartLayout } from "../src/smart-layout.ts";
import { projectSchema, initialStyle } from "../src/clip.ts";
import { editorHistory, initialHistory } from "../src/history.ts";
import { centered } from "../src/video-layers.ts";

const doc = {
  ...initialStyle,
  uri: "local:speaker.mp4",
  start: 100,
  end: 2100,
  duration: 3000,
};
const left = [0.2, 0.45, 0.16, 0.1];
test("Automatic placement favors the side opposite captions and supports reversal", () => {
  const source = { ...doc, caption: "Nama", position: "Atas", pip: [pip] };
  assert.ok(smartLayout(source, 0, "gaming").pip[0].transform.y > 0.5);
  assert.ok(smartLayout(source, 0, "gaming", true).pip[0].transform.y < 0.5);
  const bottom = { ...source, position: "Bawah" };
  assert.ok(smartLayout(bottom, 0, "reaction").pip[0].transform.y < 0.5);
});
const right = (amount) => [0.8, 0.4, 0.15, amount];
const scan = (...rows) => ({
  aspect: 16 / 9,
  samples: rows.map((faces, i) => ({ faces, ms: 100 + i * 200 })),
});
test("Brief landmark noise holds the current face, sustained mouth changes move the crop", () => {
  const result = reframeSpeaker(
    doc,
    scan(
      [left, right(0)],
      [right(0.25), left],
      [left, right(0)],
      [right(0.25), left],
    ),
  );
  const plan = cameraPlan(result);
  assert.equal(plan.speaker, true);
  assert.ok(plan.zoom > 3);
  assert.ok(cameraAt(plan, 100).x > 0);
  assert.ok(cameraAt(plan, 300).x > 0);
  assert.ok(cameraAt(plan, 500).x < 0);
  assert.equal(cameraAt(plan, 700).y, 0);
  assert.ok(!JSON.stringify(result).includes("faces"));
});
test("Missing frames hold the crop, failed scans never generate a camera", () => {
  assert.equal(reframeSpeaker(doc, scan([], [], [])), undefined);
  assert.equal(reframeSpeaker(doc, scan([], [left], [])), undefined);
  const result = reframeSpeaker(doc, scan([], [left], [], [left]));
  assert.equal(result.lost, 2);
  assert.ok(result.points.every((p) => p[1] === result.points[0][1]));
  const reopened = projectSchema.parse(
    JSON.parse(JSON.stringify({ ...doc, camera: result })),
  );
  assert.deepEqual(activeCamera(reopened), result);
  assert.equal(activeCamera({ ...reopened, start: 0 }), undefined);
  assert.equal(
    cameraSchema.safeParse({ ...result, speakerZoom: undefined }).success,
    false,
  );
  assert.equal(
    cameraSchema.safeParse({ ...result, end: 121000 }).success,
    false,
  );
});
test("Speaker panning stays within the visible source on portrait and landscape video", () => {
  for (const aspect of [9 / 16, 1, 16 / 9, 2.35]) {
    const plan = cameraPlan(
      reframeSpeaker(doc, {
        ...scan([[0, 1, 0.1, 0.1]], [[1, 0, 0.2, 0.1]]),
        aspect,
      }),
    );
    for (const time of [100, 200, 300]) {
      const shift = cameraAt(plan, time);
      assert.ok(
        Math.abs(shift.x) <=
          (plan.zoom * Math.min(1, aspect / (9 / 16)) - 1) / 2 + 1e-7,
      );
      assert.ok(
        Math.abs(shift.y) <=
          (plan.zoom * Math.min(1, 9 / 16 / aspect) - 1) / 2 + 1e-7,
      );
    }
  }
});
const pip = {
  uri: "local:guest.mp4",
  start: 200,
  end: 2200,
  duration: 2500,
  transform: centered,
  offset: 0,
};
test("Smart layouts are reversible and preserve timing, media and non-selected overlays", () => {
  const original = {
    ...doc,
    pip: [
      pip,
      { ...pip, facecam: { left: 0, top: 0, right: 0.2, bottom: 0.26 } },
    ],
  };
  assert.equal(smartLayout(doc, 0, "gaming"), undefined);
  for (const name of Object.keys(layoutNames))
    for (const reversed of [false, true]) {
      const patch = smartLayout(original, 1, name, reversed);
      const history = editorHistory(initialHistory(original), {
        type: "edit",
        patch,
      });
      const saved = projectSchema.parse(
        JSON.parse(JSON.stringify(history.doc)),
      );
      assert.deepEqual(saved.pip[0], pip);
      assert.equal(saved.pip[1].offset, pip.offset);
      assert.deepEqual(saved.pip[1].facecam, original.pip[1].facecam);
      if (name === "reaction") assert.equal(saved.pip[1].mask, "circle");
      if (name === "podcast")
        assert.equal(saved.pip[1].transform.y + saved.transform.y, 1);
      assert.deepEqual(editorHistory(history, { type: "undo" }).doc, original);
    }
});
test("Podcast keeps primary full-screen when a guest covers only a shorter range", () => {
  const patch = smartLayout(
    { ...doc, pip: [{ ...pip, offset: 500 }] },
    0,
    "podcast",
  );
  assert.deepEqual(patch.transform, centered);
  assert.equal(patch.pip[0].offset, 500);
});
