import test from "node:test";
import assert from "node:assert/strict";
import { initialStyle, projectSchema, demo } from "../src/clip.ts";
import {
  focusBlock,
  nearBoundary,
  scrubPoint,
  shortcuts,
  splitBlock,
} from "../src/timeline-tools.ts";
import { timelineRows } from "../src/tracks.ts";
import { centered, outputDuration } from "../src/video-layers.ts";
import { speechPlan } from "../src/transcript.ts";
import { currentSubtitles } from "../src/subtitles.ts";
import { editorHistory, initialHistory } from "../src/history.ts";
const base = {
  ...initialStyle,
  uri: demo,
  start: 0,
  end: 8000,
  duration: 10000,
};
const block = (doc, group, index = 0) =>
  timelineRows(doc)
    .flat()
    .find((b) => b.group === group && b.index === index);
function cut(doc, group, ms, index = 0) {
  const before = JSON.stringify(doc);
  const patch = splitBlock(doc, block(doc, group, index), ms);
  assert.ok(patch);
  assert.equal(JSON.stringify(doc), before);
  const saved = projectSchema.parse({ ...doc, ...patch });
  assert.equal(outputDuration(saved), outputDuration(doc));
  const edited = editorHistory(initialHistory(doc), { type: "edit", patch });
  assert.deepEqual(editorHistory(edited, { type: "undo" }).doc, doc);
  return saved;
}
test("Compact actions follow the selected track, not the last project panel", () => {
  assert.ok(shortcuts.pip.includes("Masker"));
  assert.ok(!shortcuts.primary.includes("Masker"));
  assert.ok(shortcuts.subtitles.includes("Animasi"));
  assert.ok(shortcuts.images.includes("Gerak"));
  assert.ok(shortcuts.music.includes("Beat"));
  for (const tools of Object.values(shortcuts))
    assert.ok(tools.length > 0 && tools.length <= 5);
});
test("Fit selection at either edge and constrain magnification", () => {
  assert.deepEqual(focusBlock({ start: 0, end: 500 }, 10000, 10), {
    zoom: 10,
    start: 0,
  });
  assert.deepEqual(focusBlock({ start: 9500, end: 10500 }, 10000, 10), {
    zoom: 10,
    start: 9000,
  });
  assert.deepEqual(focusBlock({ start: 2500, end: 7500 }, 10000, 10), {
    zoom: 1.5,
    start: (10000 - 10000 / 1.5) / 2,
  });
});
test("Anchor jumps skip the current point and scrub snaps within a capped distance", () => {
  const times = [0, 100, 1000, 1700, 5000];
  assert.equal(nearBoundary(times, 1000, -1), 100);
  assert.equal(nearBoundary(times, 1000, 1), 1700);
  assert.equal(nearBoundary(times, 0, -1), undefined);
  assert.equal(nearBoundary(times, 5000, 1), undefined);
  assert.deepEqual(scrubPoint(985, times, 16, 5500), {
    time: 1000,
    guide: 1000,
  });
  assert.deepEqual(scrubPoint(985, times, 0, 5500), { time: 985 });
  assert.deepEqual(scrubPoint(3500, times, 9000, 5500), { time: 3500 });
  assert.equal(scrubPoint(8000, times, 15, 5500).time, 5499);
});
test("Split on output time after a gap and a speed adjustment preserves valid annotations", () => {
  const project = {
    ...base,
    speed: 2,
    segments: [
      { start: 0, end: 2000 },
      { start: 4000, end: 8000 },
    ],
  };
  const { timeline, duration } = speechPlan(project);
  const track = {
    timeline,
    duration,
    cues: [[0, 2000, "Halo selamat pagi semua"]],
  };
  const doc = projectSchema.parse({
    ...project,
    subtitles: { ...track, style: initialStyle },
    transcript: { ...track, model: "whisper", provider: "groq" },
  });
  const next = cut(doc, "primary", 1500, 1);
  assert.equal(next.segments[2].start, 5000);
  assert.equal(next.transcript.timeline, speechPlan(next).timeline);
  assert.ok(currentSubtitles(next));
  assert.deepEqual(cut(next, "subtitles", 1000).subtitles.cues, [
    [0, 1000, "Halo selamat"],
    [1000, 2000, "pagi semua"],
  ]);
  const stale = cut(
    { ...doc, transcript: { ...doc.transcript, timeline: "old" } },
    "primary",
    500,
  );
  assert.equal(stale.transcript.timeline, "old");
});
test("Additional clip and PiP keep source offsets, crops and interpolated poses", () => {
  const transform = {
    ...centered,
    frameCrop: { left: 0.1, right: 0.9, top: 0, bottom: 1 },
    end: { ...centered, x: 0.9 },
  };
  const clip = { ...base, start: 1000, end: 5000, transform, speed: 2 };
  const doc = projectSchema.parse({
    ...base,
    clips: [clip],
    pip: [{ ...clip, offset: 500 }],
  });
  const { clips } = cut(doc, "clips", 9000);
  assert.equal(clips[0].end, 3000);
  assert.equal(clips[1].start, 3000);
  assert.equal(clips[1].transform.x, 0.7);
  assert.deepEqual(clips[0].transform.frameCrop, transform.frameCrop);
  const { pip } = cut(doc, "pip", 2500);
  assert.equal(pip[0].end, 3000);
  assert.equal(pip[1].offset, 2500);
  assert.equal(pip[1].start, 3000);
  assert.equal(
    splitBlock({ ...doc, pip }, block({ ...doc, pip }, "pip"), 2000),
    null,
  );
});
test("Text, image and effect splits preserve style and create adjacent intervals", () => {
  const doc = projectSchema.parse({
    ...base,
    caption: "Halo",
    images: [
      {
        uri: "image:one.png",
        x: 0.5,
        y: 0.5,
        width: 0.5,
        aspect: 1,
        rotation: 0,
        start: 0,
        end: 1000,
      },
    ],
    effects: [{ kind: "blur", intensity: 0.5, start: 0, end: 1000 }],
  });
  for (const group of ["text", "images", "effects"]) {
    assert.equal(splitBlock(doc, block(doc, group), 0), null);
    const next = cut(doc, group, 400);
    assert.equal(block(next, group).end, 400);
    assert.equal(block(next, group, 1).start, 400);
  }
});
