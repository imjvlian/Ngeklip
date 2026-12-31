import test from "node:test";
import assert from "node:assert/strict";
import {
  audioSchema,
  dry,
  soundPresets,
  defaults,
  processesSound,
  withTracks,
  audioTracks,
  trackGain,
} from "../src/audio.ts";
import { initialStyle, demo, projectSchema } from "../src/clip.ts";
import { needsPreviewClock } from "../src/video-layers.ts";
import { soundClock } from "../src/sound-clock.ts";
import { editorHistory, initialHistory } from "../src/history.ts";
const doc = {
  ...initialStyle,
  uri: demo,
  start: 1000,
  end: 8000,
  duration: 8000,
};
const sound = { ...dry, preset: "echo", noise: "soft" };
const track = {
  ...defaults,
  sound,
  uri: "audio:test.wav",
  name: "Test",
  start: 200,
  duration: 3000,
  peaks: [0.2],
};
test("Legacy audio bypasses processing and gate-only and wet settings activate separately", () => {
  assert.deepEqual(audioSchema.parse({ source: defaults }), {
    source: defaults,
  });
  assert.equal(processesSound(defaults), false);
  assert.equal(processesSound({ sound: dry }), false);
  assert.equal(
    processesSound({ sound: { ...dry, preset: "echo", mix: 0 } }),
    false,
  );
  assert.equal(processesSound({ sound: { ...dry, noise: "strong" } }), true);
  for (const preset of Object.keys(soundPresets)) {
    const { source } = audioSchema.parse({
      source: { ...defaults, sound: { ...dry, preset } },
    });
    assert.equal(processesSound(source), preset !== "clean");
  }
  for (const patch of [
    { mix: 1.01 },
    { mix: -0.1 },
    { preset: "invalid" },
    { noise: true },
  ])
    assert.equal(
      audioSchema.safeParse({
        source: { ...defaults, sound: { ...dry, ...patch } },
      }).success,
      false,
    );
});
test("Separate track presets survive editing, save, undo and redo independently of the level envelope", () => {
  const audio = withTracks(
    { source: { ...defaults, sound: { ...dry, preset: "bass" } } },
    [track, { ...track, uri: "audio:b.wav", sound: dry }],
  );
  const edited = editorHistory(initialHistory(doc), {
    type: "edit",
    patch: { audio },
  });
  const saved = projectSchema.parse(JSON.parse(JSON.stringify(edited.doc)));
  assert.equal(
    needsPreviewClock({ ...doc, audio: { source: audio.source } }),
    true,
  );
  assert.equal(audioTracks(saved.audio)[0].sound.noise, "soft");
  assert.equal(audioTracks(saved.audio)[1].sound.preset, "clean");
  assert.equal(saved.audio.source.sound.preset, "bass");
  assert.equal(trackGain(audio, track, 300, 3200), 1);
  const undo = editorHistory(edited, { type: "undo" });
  assert.equal(undo.doc.audio, undefined);
  assert.deepEqual(editorHistory(undo, { type: "redo" }).doc.audio, audio);
});
test("Preview sound follows cuts, source speed, and appended video", () => {
  const montage = {
    ...doc,
    speed: 2,
    segments: [
      { start: 1000, end: 3000 },
      { start: 5000, end: 8000 },
    ],
    clips: [
      {
        uri: "local:b.mp4",
        start: 1200,
        end: 3200,
        duration: 3500,
        speed: 0.5,
      },
    ],
  };
  assert.deepEqual(soundClock(montage, 500), {
    uri: demo,
    position: 2000,
    rate: 2,
  });
  assert.deepEqual(soundClock(montage, 1000), {
    uri: demo,
    position: 5000,
    rate: 2,
  });
  assert.deepEqual(soundClock(montage, 2500), {
    uri: "local:b.mp4",
    position: 1200,
    rate: 0.5,
  });
  assert.deepEqual(soundClock(montage, 3300), {
    uri: "local:b.mp4",
    position: 1600,
    rate: 0.5,
  });
});
