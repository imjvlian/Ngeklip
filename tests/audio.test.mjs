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
