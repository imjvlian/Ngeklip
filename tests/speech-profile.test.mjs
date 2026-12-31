import test from "node:test";
import assert from "node:assert/strict";
import {
  speechProfile,
  withSpeechSlot,
  localModels,
} from "../src/speech-profile.ts";
import { speechPlan, timedCues } from "../src/transcript.ts";

test("local profiles use physical memory and lower the recommendation under pressure", () => {
  const phone = (totalMiB, availableMiB = 3200, low = false) =>
    speechProfile({ totalMiB, availableMiB, low });
  for (const profile of [
    speechProfile(),
    phone(3787),
    phone(4096),
    phone(8192, 750),
    phone(12288, 3000, true),
  ]) {
    assert.equal(profile.recommended.name, "Tiny");
    assert.deepEqual(profile.options, {
      maxThreads: 2,
      nProcessors: 1,
      bestOf: 1,
    });
  }
  for (const p of [phone(5750), phone(6144), phone(8192, 1600)]) {
    assert.equal(p.recommended.name, "Small");
    assert.deepEqual(p.options, { maxThreads: 2, nProcessors: 1, bestOf: 2 });
  }
  assert.equal(phone(7600).recommended.name, "Large V3");
  assert.deepEqual(
    localModels.map((m) => m.name),
    ["Large V3", "Small", "Tiny"],
  );
});

test("a cancelled run retains its slot through asynchronous release, even after failure", async () => {
  const release = Promise.withResolvers();
  const started = Promise.withResolvers();
  const first = withSpeechSlot(async () => {
    try {
      throw Error("cancelled");
    } finally {
      started.resolve();
      await release.promise;
    }
  });
  await started.promise;
  let overlap = false;
  await assert.rejects(
    withSpeechSlot(async () => {
      overlap = true;
    }),
    /localBusy/,
  );
  assert.equal(overlap, false);
  release.resolve();
  await assert.rejects(first, /cancelled/);
  assert.equal(await withSpeechSlot(async () => 42), 42);
});

test("local audio windows reduce calls and preserve source cuts and edited timing", () => {
  const doc = {
    uri: "local:one.mp4",
    start: 0,
    end: 55000,
    speed: 2,
    segments: [
      { start: 0, end: 49839 },
      { start: 50000, end: 55000 },
    ],
    clips: [{ uri: "local:two.mp4", start: 200, end: 28201 }],
  };
  const local = speechPlan(doc, "local");
  const chat = speechPlan(doc, true);
  const standard = speechPlan(doc);
  assert.equal(local.timeline, chat.timeline);
  assert.equal(local.duration, standard.duration);
  assert.equal(local.parts.length, 5);
  assert.equal(chat.parts.length, 6);
  assert.equal(standard.parts.length, 3);
  assert.ok(local.parts.every((p) => p.end - p.start <= 28000));
  assert.deepEqual(
    local.parts.map((p) => [p.start, p.end]),
    [
      [0, 24919],
      [24919, 49839],
      [50000, 55000],
      [200, 14200],
      [14200, 28201],
    ],
  );
  assert.equal(
    timedCues(local.parts.at(-1), [
      { start: 1, end: 14001, text: "akhir" },
    ])[0][1],
    local.duration,
  );
  const long = { uri: "local:one.mp4", start: 0, end: 300000 };
  assert.equal(speechPlan(long, "local").parts.length, 11);
  assert.equal(speechPlan(long, true).parts.length, 15);
});
