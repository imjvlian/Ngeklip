import { test } from "node:test";
import assert from "node:assert/strict";
import {
  gesturePose,
  canvasHandles,
  handlePose,
  adjustCrop,
  whole,
  canvasPatch,
  canvasLayer,
} from "../src/canvas-transform.ts";
import { centered } from "../src/video-layers.ts";
import { projectSchema, initialStyle, demo } from "../src/clip.ts";
const doc = { ...initialStyle, uri: demo, start: 0, end: 1000, duration: 1000 };
const point = (x, y) => ({ x, y });
test("Corner handles respect rotation and crop and stay reachable for zoomed video", () => {
  const handles = canvasHandles(centered, 1, 200, 300, {
    ...whole,
    right: 0.75,
  });
  assert.deepEqual(handles[0], { x: 150, y: 250, mode: "scale" });
  const turned = canvasHandles({ ...centered, rotation: 90 }, 1, 200, 300, {
    ...whole,
    right: 0.75,
  });
  assert.equal(turned[0].x, 14);
  assert.equal(turned[0].y, 200);
  const full = canvasHandles({ ...centered, scale: 3 }, 9 / 16, 200, 300);
  assert.ok(
    full.every((p) => p.x >= 14 && p.x <= 186 && p.y >= 14 && p.y <= 286),
  );
});
test("Dragging scale and rotation handles maintains the selected layer centre", () => {
  const pose = { ...centered, rotation: 170 };
  assert.deepEqual(
    handlePose(pose, "scale", point(75, 100), point(100, 100), 100, 200, false),
    { ...pose, scale: 2 },
  );
  assert.equal(
    handlePose(pose, "scale", point(75, 100), point(100, 100), 100, 200, true)
      .scale,
    1,
  );
  const next = handlePose(
    pose,
    "rotate",
    point(75, 100),
    point(50, 125),
    100,
    200,
    false,
  );
  assert.deepEqual(next, { ...pose, rotation: -100 });
  const video = {
    ...doc,
    transform: { ...pose, end: { ...pose, rotation: 160 } },
  };
  const t = { group: "primary", index: 0 };
  const layer = canvasLayer(video, t, 0);
  assert.equal(canvasPatch(video, t, layer, next).transform.end.rotation, -110);
});
test("canvas gestures preserve the pinch pivot on a vertical frame and honor layer bounds", () => {
  const scale = gesturePose(
    centered,
    [point(15, 100), point(35, 100)],
    [point(5, 100), point(45, 100)],
    100,
    200,
    false,
  );
  assert.equal(scale.scale, 2);
  assert.equal(scale.x, 0.75);
  const turn = gesturePose(
    centered,
    [point(15, 100), point(35, 100)],
    [point(25, 90), point(25, 110)],
    100,
    200,
    false,
  );
  assert.equal(turn.rotation, 90);
  assert.equal(turn.x, 0.25);
  assert.equal(turn.y, 0.625);
  const pan = gesturePose(
    centered,
    [point(0, 0)],
    [point(200, 20)],
    100,
    200,
    true,
  );
  assert.equal(pan.x, 1);
  assert.equal(pan.y, 0.6);
});
test("corner crops clamp to at least 5 percent and survive project serialization", () => {
  const frameCrop = adjustCrop(whole, "lt", 0.15, 2);
  assert.equal(frameCrop.left, 0.15);
  assert.equal(frameCrop.top, 0.95);
  assert.equal(whole.left, 0);
  const saved = projectSchema.parse({
    ...doc,
    transform: { ...centered, frameCrop },
  });
  assert.deepEqual(saved.transform.frameCrop, frameCrop);
  assert.throws(() =>
    projectSchema.parse({
      ...doc,
      transform: { ...centered, frameCrop: { ...frameCrop, left: 1 } },
    }),
  );
  assert.equal(projectSchema.parse(doc).transform, undefined);
});
test("duplicate PiP and images stay independent even when they share the same source", () => {
  const crop = adjustCrop(whole, "rb", -0.4, -0.3);
  const pip = {
    uri: demo,
    offset: 500,
    start: 0,
    end: 1000,
    transform: centered,
  };
  const image = {
    uri: "image:a.png",
    x: 0.5,
    y: 0.5,
    width: 0.6,
    rotation: 0,
    aspect: 1,
    start: 500,
    end: 1000,
  };
  const d = { ...doc, pip: [pip, pip], images: [image, image] };
  for (const group of ["pip", "images"]) {
    const target = { group, index: 1 };
    assert.equal(canvasLayer(d, target, 499), undefined);
    const layer = canvasLayer(d, target, 500);
    const patch = canvasPatch(
      d,
      target,
      layer,
      { ...layer.pose, x: 0.1 },
      crop,
    );
    assert.equal(patch[group][0], d[group][0]);
    const roundTrip = projectSchema.parse({ ...d, ...patch });
    const edited = canvasLayer(roundTrip, target, 500);
    assert.equal(edited.crop.right, 0.6);
    assert.ok(Math.abs(edited.pose.x - 0.1) < 1e-6);
  }
});
test("moving a duplicated clip preserves its own keyframes and source crop", () => {
  const clip = {
    ...doc,
    transform: {
      ...centered,
      crop: 0.1,
      end: { ...centered, x: 0.7 },
      points: [{ ...centered, at: 50, x: 0.6 }],
    },
  };
  const d = { ...doc, clips: [clip, clip] };
  const target = { group: "clips", index: 1 };
  const layer = canvasLayer(d, target, 2500);
  const patch = canvasPatch(d, target, layer, { ...layer.pose, x: 0.7 }, whole);
  assert.equal(patch.clips[0], clip);
  const { transform } = patch.clips[1];
  assert.equal(transform.crop, 0.1);
  assert.equal(transform.points[0].at, 50);
  assert.equal(transform.points[0].x, 0.7);
  assert.ok(Math.abs(transform.end.x - 0.8) < 1e-6);
});
