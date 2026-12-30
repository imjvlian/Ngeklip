import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activeCamera,
  cameraAt,
  cameraPlan,
  cameraSchema,
} from "../src/camera.ts";
import { demo, initialStyle, projectSchema } from "../src/clip.ts";
import { initialHistory, editorHistory } from "../src/history.ts";
import { needsPreviewClock, outputToPrimary } from "../src/video-layers.ts";

const camera = {
  mode: "track",
  x: 0.5,
  y: 0.5,
  start: 100,
  end: 2100,
  fit: "cover",
  lost: 0,
  strength: 1,
  points: [
    [100, 0, 0],
    [1100, 0.1, -0.1],
    [2000, 0.05, 0],
  ],
};
const doc = {
  ...initialStyle,
  uri: demo,
  start: 100,
  end: 2100,
  duration: 3000,
  camera,
};
test("camera plans preserve the first and last positions and interpolate in source time", () => {
  const plan = cameraPlan(camera);
  assert.equal(plan.zoom, 1.25);
  assert.equal(cameraAt(plan, 0).x, 0);
  assert.equal(cameraAt(plan, 600).x, 0.0625);
  assert.equal(cameraAt(plan, 600).y, -0.0625);
  assert.equal(cameraAt(plan, 2100).x, 0.0625);
  assert.equal(needsPreviewClock(doc), true);
});
test("split or accelerated clips reuse tracked coordinates; extending or changing fit deactivates them", () => {
  const cut = {
    ...doc,
    start: 0,
    end: 3000,
    segments: [
      { start: 100, end: 500 },
      { start: 1100, end: 2100 },
    ],
    speed: 2,
  };
  assert.equal(activeCamera(cut), camera);
  assert.equal(
    cameraAt(cameraPlan(activeCamera(cut)), outputToPrimary(cut, 200)).x,
    0.125,
  );
  assert.equal(activeCamera({ ...doc, start: 0 }), undefined);
  assert.equal(activeCamera({ ...doc, fit: "contain" }), undefined);
  assert.equal(
    activeCamera({ ...doc, camera: { ...camera, strength: 0 } }),
    undefined,
  );
});
test("zoom contains the translated image and respects the strength and mode limits", () => {
  for (const mode of ["track", "steady"]) {
    const plan = cameraPlan({
      ...camera,
      mode,
      points: [
        [100, 1, -1],
        [200, -1, 1],
      ],
    });
    assert.ok(plan.zoom <= (mode === "track" ? 1.6 : 1.2));
    assert.ok(Math.abs(cameraAt(plan, 100).x) <= (plan.zoom - 1) / 2 + 1e-8);
  }
  assert.ok(
    cameraPlan({ ...camera, strength: 0.5 }).zoom < cameraPlan(camera).zoom,
  );
});
test("camera analysis survives reopen and undo without overwriting manual keyframes", () => {
  const main = {
    ...doc,
    transform: { x: 0.6, y: 0.5, rotation: 10, crop: 0.1, scale: 1 },
    clips: [
      {
        uri: demo,
        fit: "cover",
        duration: 3000,
        start: 100,
        end: 2100,
        camera,
      },
    ],
  };
  assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(main))), main);
  const edit = editorHistory(initialHistory(main), {
    type: "edit",
    patch: { camera: undefined },
  });
  assert.equal(edit.doc.transform, main.transform);
  assert.deepEqual(editorHistory(edit, { type: "undo" }).doc, main);
});
test("invalid sample times and translations never reach the renderer", () => {
  for (const points of [
    [],
    [
      [100, 0, 0],
      [100, 0.1, 0.2],
    ],
    [
      [0, 0, 0],
      [500, 1, 1],
    ],
    [
      [100, 2, 0],
      [200, 0, 0],
    ],
    [
      [100, 0, 0],
      [2100, 0, 0],
    ],
  ])
    assert.equal(cameraSchema.safeParse({ ...camera, points }).success, false);
});
