import { test } from "node:test";
import assert from "node:assert/strict";
import { demo, initialStyle, projectSchema } from "../src/clip.ts";
import { speechPlan } from "../src/transcript.ts";
import {
  appliedLook,
  looks,
  previewPlan,
  previewCue,
  withLook,
} from "../src/subtitle-gallery.ts";
import { animationPlan, subtitleFrame } from "../src/subtitle-animation.ts";

const doc = { ...initialStyle, uri: demo, start: 0, end: 5000, duration: 5000 };
const { duration, timeline } = speechPlan(doc);
const track = {
  duration,
  timeline,
  cues: [
    [0, 1000, "Satu"],
    [1100, 1800, " "],
    [2000, 4000, "Dua lagi"],
  ],
  style: {
    color: "#FF76B5",
    size: 16,
    position: "Atas",
    x: 0.3,
    y: 0.2,
    scale: 1.2,
    rotation: 6,
  },
};
const transcript = {
  duration,
  timeline,
  provider: "Lokal",
  model: "Whisper",
  timing: "word",
  cues: [
    [2000, 2190, "Dua"],
    [2200, 4000, "lagi"],
  ],
};
test("gallery chooses current cue then next readable cue then first, skipping blank corrections", () => {
  assert.equal(previewCue(track.cues, 100), track.cues[0]);
  assert.equal(previewCue(track.cues, 1000), track.cues[2]);
  assert.equal(previewCue(track.cues, 1500), track.cues[2]);
  assert.equal(previewCue(track.cues, 4000), track.cues[0]);
  assert.equal(previewCue([[0, 100, ""]], 10), undefined);
});
test("gallery keeps geometry, corrections and word times in every saved preset and matches the full export plan", () => {
  const cue = track.cues[2];
  const before = structuredClone(track);
  assert.equal(appliedLook(track), undefined);
  assert.equal(new Set(looks.map((x) => x.name)).size, looks.length);
  for (const look of looks) {
    const subtitles = withLook(track, look);
    const preview = previewPlan({ ...doc, transcript }, subtitles, cue);
    const saved = projectSchema.parse(
      JSON.parse(JSON.stringify({ ...doc, subtitles, transcript })),
    );
    const output = animationPlan(saved);
    assert.equal(appliedLook(saved.subtitles), look);
    assert.equal(
      appliedLook({
        ...subtitles,
        style: { ...subtitles.style, color: "#CD9BFF" },
      }),
      undefined,
    );
    for (const key of ["position", "x", "y", "scale", "rotation"])
      assert.equal(saved.subtitles.style[key], track.style[key]);
    assert.deepEqual(saved.subtitles.cues, track.cues);
    assert.equal(output.effect, look.motion.effect);
    if (output.words) assert.equal(preview.words[0][1][0], 2200);
    for (const t of [2000, 2100, 2200, 3190, 3900])
      assert.deepEqual(
        subtitleFrame(preview, cue, 0, t),
        subtitleFrame(output, cue, 2, t),
      );
  }
  assert.deepEqual(track, before);
});
