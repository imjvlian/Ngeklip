import test from "node:test";
import { applyPreset } from "../src/presets.ts";
import assert from "node:assert/strict";
import {
  layerFrame,
  layerMotionSchema,
  layerBeats,
  hasLayerMotion,
  edgeNames,
  loopNames,
} from "../src/layer-motion.ts";
import { defaults } from "../src/audio.ts";
import { projectSchema, demo, initialStyle } from "../src/clip.ts";
import { initialHistory, editorHistory } from "../src/history.ts";
import { needsPreviewClock, inset } from "../src/video-layers.ts";

const step = (kind) => ({ kind, duration: 400, intensity: 1 });
const base = {
  ...initialStyle,
  uri: demo,
  start: 0,
  end: 2000,
  duration: 2000,
};
const motion = { enter: step("fade"), exit: step("zoom"), loop: step("beat") };
const neutral = { alpha: 1, rotation: 0, dy: 0, scale: 1 };

test("Motion validates presets and keeps phases distinct", () => {
  for (const kind of Object.keys(edgeNames)) {
    const m = layerMotionSchema.parse({ enter: step(kind), exit: step(kind) });
    assert.deepEqual(layerFrame(m, 500, 0, 1000, []), neutral);
    assert.notDeepEqual(layerFrame(m, 100, 0, 1000, []), neutral);
    assert.deepEqual(
      layerFrame(m, 100, 0, 1000, []),
      layerFrame(m, 900, 0, 1000, []),
    );
  }
  for (const kind of Object.keys(loopNames)) {
    const loop = step(kind);
    assert.ok(layerMotionSchema.safeParse({ loop }).success);
    assert.deepEqual(
      layerFrame({ loop }, 100, 0, 1000, [0, 400]),
      layerFrame({ loop }, 500, 0, 1000, [0, 400]),
    );
  }
  for (const m of [
    {},
    { enter: step("beat") },
    { loop: step("fade") },
    { exit: { ...step("zoom"), duration: 0 } },
    { enter: { ...step("pop"), intensity: 2 } },
  ])
    assert.equal(layerMotionSchema.safeParse(m).success, false);
});
test("Short layers proportionally shorten both edges and retain loop timing", () => {
  assert.equal(layerFrame(motion, 900, 900, 1100, []).alpha, 0);
  assert.equal(layerFrame(motion, 950, 900, 1100, []).alpha, 0.75);
  assert.deepEqual(layerFrame(motion, 1000, 900, 1100, []), neutral);
  assert.equal(layerFrame(motion, 1050, 900, 1100, []).scale, 0.85);
  assert.equal(layerFrame(motion, 1100, 900, 1100, []).scale, 0.4);
});
test("Beat pulses use output time, audible visible markers and never trigger before a layer", () => {
  const track = {
    ...defaults,
    uri: "audio:beat.wav",
    name: "test",
    start: 100,
    duration: 3000,
    inPoint: 500,
    outPoint: 2500,
    peaks: [],
    beats: [0, 500, 1000, 2000, 2500],
  };
  const doc = {
    ...base,
    layerMotion: motion,
    audio: { source: defaults, track },
  };
  const beats = layerBeats(doc);
  assert.deepEqual(beats, [100, 600, 1600]);
  const loop = { loop: motion.loop };
  assert.equal(layerFrame(loop, 250, 200, 2000, beats).scale, 1);
  assert.equal(layerFrame(loop, 600, 200, 2000, beats).scale, 1.24);
  assert.equal(layerFrame(loop, 800, 200, 2000, beats).scale, 1.06);
  assert.deepEqual(
    layerBeats({
      ...doc,
      audio: { ...doc.audio, track: { ...track, muted: true } },
    }),
    [],
  );
  assert.deepEqual(
    layerBeats({
      ...doc,
      audio: { ...doc.audio, track: { ...track, beatsHidden: true } },
    }),
    [],
  );
});
test("Layer-specific motion survives reopen and history on every visual kind", () => {
  const original = projectSchema.parse(base);
  assert.equal(hasLayerMotion(original), false);
  const patch = {
    layerMotion: motion,
    clips: [{ ...base, layerMotion: motion }],
    pip: [{ ...base, offset: 500, transform: inset, layerMotion: motion }],
    images: [
      {
        uri: "image:test.png",
        start: 0,
        end: 300,
        x: 0.5,
        y: 0.5,
        aspect: 1,
        rotation: 0,
        width: 0.5,
        layerMotion: motion,
      },
    ],
    layers: [
      {
        ...initialStyle,
        caption: "Hi",
        id: "hi",
        start: 100,
        end: 500,
        layerMotion: motion,
      },
    ],
  };
  const edit = editorHistory(initialHistory(original), { type: "edit", patch });
  const undo = editorHistory(edit, { type: "undo" });
  assert.deepEqual(undo.doc, original);
  const restored = projectSchema.parse(
    JSON.parse(JSON.stringify(editorHistory(undo, { type: "redo" }).doc)),
  );
  assert.ok(needsPreviewClock({ ...original, layerMotion: motion }));
  assert.deepEqual(
    applyPreset(restored, initialStyle).layers[0].layerMotion,
    motion,
  );
  for (const group of ["images", "clips", "layers", "pip"]) {
    assert.deepEqual(restored[group][0].layerMotion, motion);
    assert.ok(hasLayerMotion({ ...original, [group]: restored[group] }));
  }
});
