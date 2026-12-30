import {
  audioTracks,
  withTracks,
  trackGain,
  duckGain,
  MAX_TRACKS,
} from "../src/audio.ts";
import { trackRows, shiftBlock } from "../src/tracks.ts";
import { trimBlock } from "../src/track-edit.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { defaults, gain, sourceGain, audioSchema } from "../src/audio.ts";
import { initialStyle, demo, projectSchema } from "../src/clip.ts";
import { DatabaseSync } from "node:sqlite";
import { migrations, saveProject } from "../src/database/migrations.ts";
import { findSource } from "../src/database/projects.ts";
const track = {
  ...defaults,
  volume: 0.8,
  fadeIn: 1000,
  fadeOut: 500,
  uri: "audio:test.wav",
  name: "Test",
  start: 200,
  duration: 3000,
  peaks: [0.2, 0.5, 1],
};
test("mix clamps gain at source boundaries and applies fades", () => {
  assert.equal(gain(track, 500, 3000), 0.4);
  assert.equal(gain(track, 2750, 3000), 0.4);
  assert.equal(gain(track, 3000, 3000), 0);
  assert.equal(gain(track, -1, 3000), 0);
  assert.equal(
    sourceGain({ source: { ...track, muted: true } }, 1000, 3000),
    0,
  );
  assert.equal(sourceGain(undefined, 0, 3000), 1);
});
test("project audio is local, validated, and retained when shared", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  migrations.forEach((sql) => db.exec(sql));
  const audio = { source: defaults, track };
  for (const patch of [
    { uri: "audio:../a.wav" },
    { volume: 2 },
    { fadeOut: -1 },
    { peaks: [2] },
    { duration: 0 },
  ])
    assert.equal(
      audioSchema.safeParse({ ...audio, track: { ...track, ...patch } })
        .success,
      false,
    );
  const doc = projectSchema.parse({
    ...initialStyle,
    uri: demo,
    start: 0,
    end: 5000,
    duration: 5000,
    audio,
  });
  db.prepare(saveProject).run(1, JSON.stringify(doc), 1);
  assert.equal(db.prepare(findSource).get(track.uri).id, 1);
  assert.deepEqual(doc.audio, audio);
});

const voice = {
  ...track,
  ...defaults,
  kind: "voice",
  uri: "audio:voice.m4a",
  start: 1000,
  inPoint: 400,
  outPoint: 1400,
};
const mix = withTracks({ source: defaults, ducking: true }, [track, voice]);
test("legacy track can expand and return to a single track without losing settings", () => {
  const legacy = { source: defaults, ducking: true, track };
  assert.deepEqual(audioTracks(legacy), [track]);
  assert.deepEqual(withTracks(mix, [track]), legacy);
  assert.deepEqual(audioTracks(withTracks(mix, [])), []);
  assert.deepEqual(audioSchema.parse(mix), mix);
  for (const tracks of [
    [track, track],
    [{ ...voice, kind: "video" }],
    Array.from({ length: MAX_TRACKS + 1 }, (_, i) => ({
      ...track,
      uri: "audio:t" + i + ".wav",
    })),
  ]) {
    assert.equal(audioSchema.safeParse({ ...mix, tracks }).success, false);
  }
  assert.equal(audioSchema.safeParse({ ...mix, track }).success, false);
});
test("voice windows duck source and music without stacking or ducking voice", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6);
  for (const [ms, f] of [
    [850, 1],
    [925, 0.65],
    [1000, 0.3],
    [1700, 0.3],
    [2000, 0.3],
    [2150, 0.65],
    [2300, 1],
  ]) {
    near(sourceGain(mix, ms, 3000), f);
    near(
      trackGain(mix, track, ms, 3000),
      gain(track, ms - track.start, 2800) * f,
    );
    near(trackGain(mix, voice, ms, 3000), ms >= 1000 && ms < 2000 ? 1 : 0);
  }
  near(
    duckGain(
      withTracks(mix, [voice, { ...voice, uri: "audio:v2.wav", start: 1100 }]),
      1150,
      3000,
    ),
    0.3,
  );
  for (const patch of [
    { volume: 0 },
    { muted: true },
    { start: 3000 },
    { kind: "music" },
  ])
    assert.equal(
      duckGain(
        withTracks(mix, [{ ...voice, ...patch }]),
        patch.start ? 2950 : 1100,
        3000,
      ),
      1,
    );
  assert.equal(duckGain({ ...mix, ducking: false }, 1100, 3000), 1);
});
test("timeline move and trim affect only the targeted track; both assets stay referenced", (t) => {
  const doc = projectSchema.parse({
    ...initialStyle,
    uri: demo,
    start: 0,
    end: 5000,
    duration: 5000,
    audio: mix,
  });
  const block = trackRows(doc).at(-1)[0];
  assert.equal(block.index, 1);
  assert.deepEqual(shiftBlock(doc, block, 250).patch.audio.tracks, [
    track,
    { ...voice, start: 1250 },
  ]);
  assert.deepEqual(trimBlock(doc, block, "start", 1200).patch.audio.tracks, [
    track,
    { ...voice, start: 1200, inPoint: 600 },
  ]);
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  migrations.forEach((sql) => db.exec(sql));
  db.prepare(saveProject).run(7, JSON.stringify(doc), 1);
  for (const t of mix.tracks)
    assert.equal(db.prepare(findSource).get(t.uri).id, 7);
});
