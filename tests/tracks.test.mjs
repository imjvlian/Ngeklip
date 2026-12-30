import { test } from "node:test";
import assert from "node:assert/strict";
import { initialStyle, projectSchema, demo } from "../src/clip.ts";
import {
  shiftBlock,
  trackRows,
  timelineRows,
  captionRange,
} from "../src/tracks.ts";
import { defaults } from "../src/audio.ts";
import { inset } from "../src/video-layers.ts";
import { editorHistory, initialHistory } from "../src/history.ts";
const picture = {
  uri: "image:asset.png",
  start: 200,
  end: 900,
  x: 0.5,
  y: 0.5,
  rotation: 0,
  width: 0.5,
  aspect: 1,
};
const doc = projectSchema.parse({
  ...initialStyle,
  uri: demo,
  start: 500,
  end: 4500,
  duration: 5000,
  segments: [
    { start: 500, end: 1500 },
    { start: 2500, end: 4500 },
  ],
  clips: [1000, 2000].map((end) => ({
    uri: demo,
    start: 0,
    end,
    duration: 5000,
    fit: "cover",
  })),
  pip: [{ uri: demo, start: 100, end: 900, offset: 3000, transform: inset }],
  images: [picture],
  audio: {
    source: defaults,
    track: {
      ...defaults,
      start: 2500,
      uri: "audio:test.wav",
      name: "Musik",
      duration: 7000,
      peaks: [],
    },
  },
  layers: [
    { ...initialStyle, id: "layer", caption: "Senja", start: 1000, end: 2800 },
  ],
});
const [video, [pip], [image], [text], [source], [music]] = trackRows(doc);
test("all tracks share output time after cuts and concatenation", () => {
  assert.deepEqual(
    video.map((b) => [b.start, b.end]),
    [
      [0, 3000],
      [3000, 4000],
      [4000, 6000],
    ],
  );
  assert.deepEqual(
    [text.start, text.end, pip.end, source.end],
    [500, 1300, 3800, 6000],
  );
});
test("caption drag preserves visible duration across removed source sections", () => {
  const { patch } = shiftBlock(doc, text, 500);
  const [caption] = patch.layers;
  assert.equal(caption.timing, "output");
  assert.deepEqual([caption.start, caption.end], [1000, 1800]);
  assert.equal(shiftBlock(doc, text, 9999).patch.layers[0].end, 6000);
});
test("clip reorder changes one history entry without overwriting source trims", () => {
  const edit = shiftBlock(doc, video[1], 1800);
  assert.equal(edit.time, 5000);
  assert.deepEqual(edit.patch.clips, [doc.clips[1], doc.clips[0]]);
  const state = editorHistory(initialHistory(doc), {
    type: "edit",
    patch: edit.patch,
  });
  assert.deepEqual(editorHistory(state, { type: "undo" }).doc, doc);
});
test("dragging clamps offsets without altering media or gain", () => {
  assert.equal(shiftBlock(doc, pip, -9999).patch.pip[0].offset, 0);
  assert.deepEqual(shiftBlock(doc, image, 2000).patch.images[0], {
    ...picture,
    start: 2200,
    end: 2900,
  });
  assert.deepEqual(shiftBlock(doc, music, 9999).patch.audio.track, {
    ...doc.audio.track,
    start: 5999,
  });
  assert.equal(shiftBlock(doc, music, 0), null);
  assert.equal(shiftBlock(doc, source, 1000), null);
});
test("project schema validates owned pictures and rejects path traversal and invalid time", () => {
  for (const invalid of [
    { uri: "image:../outside.png" },
    { uri: "file:///private.png" },
    { end: 200 },
    { aspect: 0 },
    { width: 2 },
  ]) {
    assert.equal(
      projectSchema.safeParse({ ...doc, images: [{ ...picture, ...invalid }] })
        .success,
      false,
    );
  }
  assert.equal(
    projectSchema.safeParse({ ...doc, images: Array(7).fill(picture) }).success,
    false,
  );
  assert.deepEqual(projectSchema.parse(JSON.parse(JSON.stringify(doc))), doc);
});

import {
  trimBlock,
  editBlock,
  snapTime,
  zoomWindow,
} from "../src/track-edit.ts";
import { applyPreset, presets } from "../src/presets.ts";

test("output captions cross cuts and clips without changing untouched source captions", () => {
  const changed = trimBlock(doc, text, "end", 5400);
  const updated = projectSchema.parse({ ...doc, ...changed.patch });
  assert.deepEqual(captionRange(doc, doc.layers[0]), { start: 500, end: 1300 });
  assert.deepEqual(captionRange(updated, updated.layers[0]), {
    start: 500,
    end: 5400,
  });
  assert.equal(
    applyPreset(updated, presets[0].style).layers[0].timing,
    "output",
  );
  assert.equal(
    projectSchema.safeParse({
      ...updated,
      layers: [{ ...updated.layers[0], timing: undefined }],
    }).success,
    false,
  );
});
test("each source section trims independently without overlapping removed gaps", () => {
  const [a, b, c] = timelineRows(doc)[0];
  assert.deepEqual([a.start, a.end, b.end, c.start], [0, 1000, 3000, 3000]);
  const edit = trimBlock(doc, b, "start", -9000);
  assert.deepEqual(edit.patch.segments, [
    doc.segments[0],
    { start: 1500, end: 4500 },
  ]);
  assert.equal(trimBlock(doc, a, "end", 9999).patch.segments[0].end, 2500);
  assert.equal(trimBlock(doc, a, "start", 10000).patch.segments[0].start, 1499);
  assert.equal(trimBlock(doc, b, "end", b.end), null);
  assert.equal(
    projectSchema.safeParse({ ...doc, ...edit.patch }).success,
    true,
  );
});
test("video ripple trim respects source limits without shifting overlays", () => {
  const edit = trimBlock(doc, video[1], "start", 3250);
  const updated = projectSchema.parse({ ...doc, ...edit.patch });
  assert.equal(updated.clips[0].start, 250);
  assert.equal(trackRows(updated)[0][2].start, 3750);
  assert.equal(updated.pip[0].offset, 3000);
  assert.equal(trimBlock(doc, video[1], "end", 99999).patch.clips[0].end, 5000);
});
test("music and PiP trims preserve media offsets and allow extending again", () => {
  const patch = trimBlock(doc, music, "start", 3200).patch;
  assert.equal(patch.audio.track.inPoint, 700);
  const changed = { ...doc, ...patch };
  const after = trimBlock(
    changed,
    trackRows(changed).at(-1)[0],
    "end",
    4700,
  ).patch;
  assert.equal(after.audio.track.outPoint, 2200);
  assert.equal(projectSchema.safeParse({ ...changed, ...after }).success, true);
  assert.equal(
    projectSchema.safeParse({
      ...doc,
      audio: {
        source: defaults,
        track: { ...doc.audio.track, inPoint: 300, outPoint: 200 },
      },
    }).success,
    false,
  );
  const cut = trimBlock(doc, pip, "end", 3500).patch;
  assert.equal(cut.pip[0].end, 600);
  const extended = trimBlock(
    { ...doc, ...cut },
    { ...pip, end: 3500 },
    "end",
    9000,
  );
  assert.equal(extended.patch.pip[0].end, 900);
  const moved = trimBlock(doc, pip, "start", 3100);
  assert.deepEqual(
    [moved.patch.pip[0].start, moved.patch.pip[0].offset],
    [200, 3100],
  );
});
test("snap chooses the nearest mark and works on both edges of moving images", () => {
  assert.equal(snapTime(3100, [3000, 3120], 120), 3120);
  assert.equal(snapTime(3100, [3000], 0), 3100);
  assert.equal(editBlock(doc, image, "end", 108, [1000], 20).end, 1000);
  assert.equal(editBlock(doc, image, "move", 105, [1000], 20).start, 300);
  assert.equal(editBlock(doc, image, "move", 105, [1000], 0).start, 305);
});
test("pinch keeps time under fingers and clamps zoom and window", () => {
  const start = { zoom: 1, start: 0 };
  const v = zoomWindow(start, 10000, 4, 0.5, 0.6);
  assert.equal(v.start, 3500);
  assert.equal(zoomWindow(v, 10000, 100, 1).zoom, 16);
  assert.deepEqual(zoomWindow(v, 10000, 0.1, 0.5), start);
  assert.equal(zoomWindow(start, 10000, 2, 0, 1).start, 0);
});
