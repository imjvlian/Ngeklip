import { restoreProjectEdit } from "../src/edit-template.ts";
import { sampleVideo, projectPresets } from "../src/project-presets.ts";
import { timelineRows } from "../src/tracks.ts";
import { editBlock } from "../src/track-edit.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { gestureFrame } from "../src/gesture-frame.ts";

function clock() {
  const pending = new Map();
  let id = 0;
  const frame = gestureFrame(
    (draw) => {
      pending.set(id, draw);
      return id++;
    },
    (key) => pending.delete(key),
  );
  function tick() {
    for (const [key, draw] of [...pending]) {
      pending.delete(key);
      draw();
    }
  }
  return { frame, tick, pending };
}

test("240 touch samples on a 60 Hz display publish the latest coordinate once per frame", () => {
  const { frame, tick, pending } = clock();
  const seen = [];
  for (let i = 0; i < 240; i++) {
    frame.queue(() => seen.push(i));
    assert.equal(pending.size, 1);
    if (i % 4 === 3) tick();
  }
  assert.deepEqual(
    seen,
    Array.from({ length: 60 }, (_, i) => 4 * i + 3),
  );
});
test("release flushes the final pinch once and cancellation drops stale layer previews", () => {
  const { frame, tick, pending } = clock();
  const seen = [];
  frame.queue(() => seen.push(1));
  frame.queue(() => seen.push(2));
  frame.flush();
  frame.flush();
  frame.queue(() => seen.push(3));
  frame.cancel();
  assert.equal(pending.size, 0);
  tick();
  frame.queue(() => seen.push(4));
  tick();
  assert.deepEqual(seen, [2, 4]);
});
test("updates during a draw are deferred to the following frame", () => {
  const { frame, tick } = clock();
  const seen = [];
  frame.queue(() => {
    seen.push(1);
    frame.queue(() => seen.push(2));
  });
  tick();
  assert.deepEqual(seen, [1]);
  tick();
  assert.deepEqual(seen, [1, 2]);
});

test("coalescing preserves facecam trim with snapping and a release between frames", () => {
  const doc = restoreProjectEdit(
    projectPresets.find((p) => p.id === "gaming-cam").edit,
    {
      videos: [{ ...sampleVideo, duration: 4000 }],
      pip: [],
      images: [],
      tracks: [],
    },
    { left: 0, top: 0, right: 0.18, bottom: 0.24 },
  );
  const pip = timelineRows(doc)
    .flat()
    .find((b) => b.group === "pip");
  const { frame, tick } = clock();
  const trim = (delta) => editBlock(doc, pip, "end", delta, [3000], 20);
  const results = [];
  for (let i = 1; i <= 240; i++) {
    frame.queue(() => results.push(trim(-i * 4)));
    if (i % 4 === 0) tick();
  }
  assert.equal(results.length, 60);
  assert.deepEqual(results.at(-1), trim(-960));
  frame.queue(() => results.push(trim(-970)));
  frame.cancel();
  const final = trim(-995);
  tick();
  assert.equal(results.length, 60);
  assert.equal(final.end, 3000);
  assert.equal(final.patch.pip[0].end, 3000);
  assert.equal(doc.pip[0].end, 4000);
});
