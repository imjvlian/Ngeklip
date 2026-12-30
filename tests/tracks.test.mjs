import { test } from "node:test";
import assert from "node:assert/strict";
import { initialStyle, projectSchema, demo } from "../src/clip.ts";
import { shiftBlock, trackRows } from "../src/tracks.ts";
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
  assert.deepEqual([caption.start, caption.end], [2500, 3300]);
  assert.equal(shiftBlock(doc, text, 9999).patch.layers[0].end, 4500);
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
