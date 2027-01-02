import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";
import {
  speechProfile,
  needsSpeechWarning,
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
  for (const p of [
    phone(5750),
    phone(6144),
    phone(8192, 1600),
    phone(8192, 6000),
    phone(11500, 4095),
  ]) {
    assert.equal(p.recommended.name, "Small");
    assert.deepEqual(p.options, { maxThreads: 2, nProcessors: 1, bestOf: 2 });
  }
  assert.equal(phone(11500, 4096).recommended.name, "Large V3");
  assert.deepEqual(
    localModels.map((m) => m.name),
    ["Large V3", "Small", "Tiny"],
  );
});

test("a fresh RAM check only repeats a warning when pressure increases", () => {
  const [large, small, tiny] = localModels;
  const balanced = speechProfile({
    totalMiB: 7268,
    availableMiB: 2078,
    low: false,
  });
  const constrained = speechProfile({
    totalMiB: 3787,
    availableMiB: 1048,
    low: false,
  });
  assert.equal(needsSpeechWarning(large, balanced), true);
  assert.equal(needsSpeechWarning(small, balanced), false);
  assert.equal(needsSpeechWarning(large, balanced, small), false);
  assert.equal(needsSpeechWarning(large, constrained, small), true);
  assert.equal(needsSpeechWarning(small, constrained), true);
  assert.equal(needsSpeechWarning(tiny, constrained), false);
  assert.equal(needsSpeechWarning(large, speechProfile()), true);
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

test("declining local speech prevents download or initialization when RAM drops", async () => {
  const mocks = new Map([
    ["expo-file-system", "export class File {}"],
    ["expo", "export const requireOptionalNativeModule = () => null"],
    ["./transcript", "export const timedCues = null, transcriptSchema = null"],
    [
      "./ai-client",
      `export const calls = [];
      let availableMiB = 2200;
      export const api = {
        speechMemory: () => ({totalMiB: 7500, availableMiB, low: false}),
        localWav() { throw Error('unexpected extraction') },
        async prepareSpeechModel(id, download) {
          calls.push(download);
          if (download) { availableMiB = 500; return 'dummy.bin'; }
          return '';
        },
      };`,
    ],
  ]);
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (["./speech-profile", "./media-queue", "./work-queue"].includes(name))
        return next(name + ".ts", context);
      if (!mocks.has(name)) return next(name, context);
      return {
        shortCircuit: true,
        url: "data:text/javascript," + encodeURIComponent(mocks.get(name)),
      };
    },
  });
  try {
    const { localSpeech } = await import("../src/local-speech.ts");
    const { calls } = await import("./ai-client");
    const run = (check) =>
      localSpeech(
        localModels[0],
        {},
        "id",
        () => true,
        () => {},
        check,
      );
    await run(async () => false);
    assert.deepEqual(calls, []);
    const advised = [];
    await run(async (profile, warning) => {
      assert.equal(warning, true);
      advised.push(profile.recommended.name);
      return advised.length === 1;
    });
    assert.deepEqual(advised, ["Small", "Tiny"]);
    assert.deepEqual(calls, [false, true]);
  } finally {
    hooks.deregister();
  }
});
