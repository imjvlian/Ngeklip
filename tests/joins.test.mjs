import test from "node:test";
import assert from "node:assert/strict";
import {
  joinMarkers,
  joinNames,
  junctions,
  transitionPlan,
  editJoin,
} from "../src/joins.ts";
import { projectSchema, initialStyle } from "../src/clip.ts";
import { initialHistory, editorHistory } from "../src/history.ts";
import { normalizeTrim, splitAt } from "../src/timeline.ts";
import { outputDuration, needsPreviewClock } from "../src/video-layers.ts";
import { speechPlan } from "../src/transcript.ts";
import { timelineRows } from "../src/tracks.ts";
import { editBlock } from "../src/track-edit.ts";

const extra = {
  uri: "local:two.mp4",
  start: 200,
  end: 1200,
  duration: 2000,
  fit: "cover",
  speed: 2,
};
const doc = projectSchema.parse({
  ...initialStyle,
  uri: "local:first.mp4",
  start: 0,
  end: 6000,
  duration: 6100,
  segments: [
    { start: 0, end: 2000 },
    { start: 4000, end: 6000 },
  ],
  clips: [extra, { ...extra, speed: 0.5 }],
});
const entry = { effect: "zoom", ms: 800 };

test("all eight presets round trip without changing duration, audio or transcript timeline", () => {
  assert.equal(Object.keys(joinNames).length, 8);
  for (const effect of Object.keys(joinNames)) {
    const next = projectSchema.parse(
      JSON.parse(
        JSON.stringify({ ...doc, ...editJoin(doc, 1, { ...entry, effect }) }),
      ),
    );
    assert.deepEqual(transitionPlan(next), [{ cut: 4000, half: 250, effect }]);
    assert.equal(outputDuration(next), outputDuration(doc));
    assert.equal(speechPlan(next).timeline, speechPlan(doc).timeline);
    assert.equal(needsPreviewClock(next), true);
  }
});
test("legacy fade has no implicit joins, one edit is one undo/redo", () => {
  const old = { ...doc, transition: "fade" };
  const s = editorHistory(initialHistory(old), {
    type: "edit",
    patch: editJoin(old, 0, entry),
  });
  assert.equal(s.doc.transition, "fade");
  const undo = editorHistory(s, { type: "undo" });
  assert.deepEqual(transitionPlan(undo.doc), []);
  assert.deepEqual(transitionPlan(editorHistory(undo, { type: "redo" }).doc), [
    { cut: 2000, half: 400, effect: "zoom" },
  ]);
});
test("apply all limits both neighbours and one removal leaves other joins untouched", () => {
  const all = { ...doc, ...editJoin(doc, 0, { ...entry, ms: 2000 }, true) };
  const plan = transitionPlan(all);
  assert.deepEqual(
    plan.map((p) => [p.cut, p.half]),
    [
      [2000, 1000],
      [4000, 250],
      [4500, 250],
    ],
  );
  assert.deepEqual(transitionPlan({ ...all, ...editJoin(all, 1, undefined) }), [
    plan[0],
    plan[2],
  ]);
  assert.deepEqual(
    transitionPlan({ ...all, ...editJoin(all, 0, undefined, true) }),
    [],
  );
});
test("entry follows the incoming piece after split, trim and reordering", () => {
  const next = { ...doc, ...editJoin(doc, 0, entry, true) };
  const split = { ...next, segments: splitAt(next, 5000) };
  assert.deepEqual(transitionPlan(split), transitionPlan(next));
  const normalized = { ...next, ...normalizeTrim(next, { start: 200 }) };
  assert.equal(transitionPlan(normalized)[0].cut, 1800);
  const block = timelineRows(next)[0][1];
  const trimmed = editBlock(next, block, "end", -300, [], 0);
  assert.equal(trimmed.patch.segments[1].entry.effect, "zoom");
  const one = { ...doc, ...editJoin(doc, 1, entry) };
  assert.deepEqual(
    transitionPlan({ ...one, clips: [...one.clips].reverse() }),
    [{ cut: 6000, half: 250, effect: "zoom" }],
  );
});
test("speed curves align cuts to output blocks, skip zero windows and reject invalid edits", () => {
  const curved = { ...doc, speed: [0.5, 1, 2] };
  assert.deepEqual(
    junctions(curved).map((p) => p.cut),
    timelineRows(curved)[0]
      .slice(1)
      .map((p) => p.start),
  );
  const short = { ...doc, clips: [{ ...extra, end: 201, entry }] };
  assert.deepEqual(transitionPlan(short), []);
  assert.throws(() => editJoin(doc, 3, entry));
  for (const invalid of [
    { effect: "other", ms: 200 },
    { ...entry, ms: 0 },
    { ...entry, ms: 2001 },
  ]) {
    assert.equal(
      projectSchema.safeParse({ ...doc, clips: [{ ...extra, entry: invalid }] })
        .success,
      false,
    );
  }
});

test("dense cuts share a marker and separate again on zoom", () => {
  const cuts = junctions(doc);
  const dense = joinMarkers(cuts, 0, 0.015, 110);
  assert.deepEqual(
    dense.map((m) => m.count),
    [3],
  );
  assert.deepEqual(
    joinMarkers(cuts, 3800, 0.1, 110).map((m) => m.count),
    [1, 1],
  );
});
