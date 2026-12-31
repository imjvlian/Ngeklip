import test from "node:test";
import assert from "node:assert/strict";
import {
  addEffect,
  categories,
  effectNames,
  effectsSchema,
  renderEffects,
} from "../src/effects.ts";
import { projectSchema, initialStyle, demo } from "../src/clip.ts";
import { initialHistory, editorHistory } from "../src/history.ts";
import { speechPlan } from "../src/transcript.ts";

const block = { kind: "grain", start: 0, end: 1000, intensity: 0.5 };
test("Every preset is available once and survives validation", () => {
  const kinds = categories.flatMap((c) => c.kinds);
  assert.equal(kinds.length, 17);
  assert.deepEqual([...kinds].sort(), Object.keys(effectNames).sort());
  for (const kind of kinds)
    assert.equal(
      effectsSchema.parse(addEffect([], kind, 0, 5000))[0].kind,
      kind,
    );
  for (const patch of [
    { kind: "invalid" },
    { start: -1 },
    { start: 1000 },
    { end: 1.5 },
    { intensity: 1.1 },
    { intensity: -1 },
  ])
    assert.equal(
      effectsSchema.safeParse([{ ...block, ...patch }]).success,
      false,
    );
});
test("Effect limits allow touching blocks and reject a fifth concurrent pass", () => {
  const four = Array(4).fill(block);
  assert.equal(addEffect(four, "shake", 999, 4000), null);
  assert.equal(addEffect(four, "shake", 1000, 4000).length, 5);
  const full = Array.from({ length: 32 }, (_, i) => ({
    ...block,
    start: i * 1000,
    end: (i + 1) * 1000,
  }));
  assert.equal(effectsSchema.parse(full).length, 32);
  assert.equal(addEffect(full, "shake", 33000, 40000), null);
});
test("Effects at playback end stay visible and trimming preserves original timing", () => {
  assert.equal(addEffect([], "flash", 5000, 5000)[0].start, 4650);
  assert.equal(addEffect([], "blur", 100, 100)[0].start, 0);
  assert.equal(addEffect([], "blur", 0, 0), null);
  const list = [block, { ...block, intensity: 0 }, { ...block, start: 500 }];
  assert.deepEqual(renderEffects(list, 500), [block]);
  assert.deepEqual(renderEffects(list, 1000), [block, list[2]]);
});
test("Legacy projects can undo, redo and reopen effects without invalidating speech", () => {
  const doc = projectSchema.parse({
    ...initialStyle,
    uri: demo,
    start: 0,
    end: 5000,
    duration: 5000,
  });
  const edit = editorHistory(initialHistory(doc), {
    type: "edit",
    patch: { effects: [block] },
  });
  const undo = editorHistory(edit, { type: "undo" });
  assert.deepEqual(undo.doc, doc);
  const redo = editorHistory(undo, { type: "redo" });
  const saved = projectSchema.parse(JSON.parse(JSON.stringify(redo.doc)));
  assert.deepEqual(saved.effects, [block]);
  assert.equal(speechPlan(doc).timeline, speechPlan(saved).timeline);
});
