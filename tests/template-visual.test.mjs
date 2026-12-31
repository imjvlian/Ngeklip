import assert from "node:assert/strict";
import test from "node:test";
import { initialStyle, projectSchema } from "../src/clip.ts";
import { centered, inset } from "../src/video-layers.ts";
import { captureTimeline, restoreTimeline } from "../src/template-timeline.ts";
import {
  captureVisual,
  restoreVisual,
  visualSchema,
} from "../src/template-visual.ts";

const uri = "local:secret.mp4";
const frameCrop = { left: 0.1, top: 0.1, right: 0.8, bottom: 0.8 };
const layerMotion = { enter: { kind: "pop", duration: 400, intensity: 1 } };
const camera = {
  mode: "track",
  fit: "cover",
  x: 0.5,
  y: 0.5,
  strength: 1,
  start: 1000,
  end: 5000,
  lost: 0,
  points: [
    [1000, 0, 0],
    [2000, 0.5, 0.2],
    [4999, 0, 0],
  ],
};
const grade = { preset: "Mono", intensity: 50, adjustments: {} };
const pip = {
  uri,
  start: 1000,
  end: 5000,
  offset: 0,
  facecam: frameCrop,
  transform: inset,
  blend: "screen",
  mask: "circle",
  maskSize: 0.6,
  cutout: { mode: "chroma", color: "#00FF00", tolerance: 0.3, softness: 0.1 },
  grade,
  layerMotion,
};
const doc = projectSchema.parse({
  ...initialStyle,
  uri,
  duration: 6000,
  start: 1000,
  end: 5000,
  transform: {
    ...centered,
    frameCrop,
    points: [{ ...centered, at: 50, x: 0.3 }],
  },
  camera,
  grade,
  layerMotion,
  pip: [pip],
  images: [
    {
      uri: "image:secret.png",
      start: 1000,
      end: 3000,
      x: 0.5,
      y: 0.5,
      width: 0.3,
      rotation: 9,
      aspect: 1,
      sprite: { duration: 1000, count: 4, cols: 2 },
      frameCrop,
      layerMotion,
    },
  ],
});
const replacement = { uri: "local:replacement.mp4", duration: 2500 };
const image = { uri: "image:replacement.png", aspect: 2 };
function timeline(source, videos = [replacement]) {
  return projectSchema.parse({
    ...initialStyle,
    ...restoreTimeline(captureTimeline(source), videos),
  });
}

test("visual template excludes media and retains framing, styles and linked PiP", () => {
  const v = captureVisual(doc);
  assert.doesNotMatch(JSON.stringify(v), /uri|secret/i);
  assert.equal(
    visualSchema.safeParse({ ...v, pip: [{ ...v.pip[0], uri }] }).success,
    false,
  );
  assert.deepEqual(v.images[0].sprite, doc.images[0].sprite);
  const restored = restoreVisual(v, timeline(doc), [], [image]);
  assert.deepEqual(restored.transform, doc.transform);
  assert.deepEqual(restored.grade, grade);
  assert.deepEqual(restored.layerMotion, layerMotion);
  assert.deepEqual(restored.camera, {
    ...camera,
    start: 500,
    end: 2500,
    points: [
      [500, 0, 0],
      [1000, 0.5, 0.2],
      [2499, 0, 0],
    ],
  });
  assert.deepEqual(restored.pip[0], {
    ...pip,
    ...replacement,
    start: 500,
    end: 2500,
  });
  assert.deepEqual(restored.images[0], {
    ...doc.images[0],
    ...image,
    sprite: undefined,
    start: 500,
    end: 1500,
  });
});

test("linked clip and independent PiP use their respective media clocks", () => {
  const clip = {
    uri: "local:clip.mp4",
    duration: 6000,
    start: 1000,
    end: 5000,
    fit: "cover",
    camera,
    grade,
    transform: inset,
    layerMotion,
  };
  const source = {
    ...doc,
    clips: [clip, { ...clip, transform: centered }],
    pip: [
      { ...pip, uri: clip.uri, end: 6000 },
      { ...pip, uri: "local:overlay.mp4", offset: 600 },
    ],
  };
  const target = timeline(source, [
    replacement,
    { uri: "local:newclip.mp4", duration: 3000 },
  ]);
  const v = captureVisual(source);
  const media = { uri: "local:newpip.mp4", duration: 1000 };
  assert.throws(() => restoreVisual(v, target, [], [image]));
  assert.throws(() => restoreVisual(v, target, [media], []));
  const result = restoreVisual(v, target, [media], [image]);
  assert.deepEqual(result.clips[0].transform, inset);
  assert.deepEqual(result.clips[1].transform, centered);
  assert.deepEqual(result.clips[1].grade, grade);
  assert.deepEqual(result.clips[0].layerMotion, layerMotion);
  assert.equal(result.clips[0].camera.end, 2500);
  assert.equal(result.pip[0].uri, "local:newclip.mp4");
  assert.equal(result.pip[0].end, 3000);
  assert.deepEqual(result.pip[1], {
    ...pip,
    ...media,
    offset: 300,
    start: 200,
    end: 1000,
  });
});
