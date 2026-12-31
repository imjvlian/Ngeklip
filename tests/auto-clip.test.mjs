import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { projectFromMoment, clipInsert } from "../src/auto-clip.ts";
import { projectSchema, initialStyle, demo } from "../src/clip.ts";
import { speechPlan } from "../src/transcript.ts";
import { migrations } from "../src/database/migrations.ts";
import { findSource } from "../src/database/projects.ts";
import { outputDuration, centered } from "../src/video-layers.ts";
import { speedMap } from "../src/speed.ts";
import { defaults } from "../src/audio.ts";
const base = {
  ...initialStyle,
  uri: "local:a.mp4",
  start: 1000,
  end: 8000,
  duration: 9000,
  segments: [
    { start: 1000, end: 3000 },
    { start: 5000, end: 8000 },
  ],
  clips: [
    {
      uri: "local:b.mp4",
      start: 1000,
      end: 5000,
      duration: 6000,
      speed: 2,
      fit: "contain",
    },
  ],
};
test("Generated clips shift and trim effects across a speed-adjusted join", () => {
  const item = moment(1200, 5800);
  const effect = { kind: "grain", start: 0, end: 1800, intensity: 0.4 };
  const doc = source(
    {
      ...base,
      effects: [
        effect,
        { ...effect, start: 4800, end: 6200 },
        { ...effect, start: 5800, end: 6100 },
      ],
    },
    [item],
  );
  assert.deepEqual(projectFromMoment(doc, item).effects, [
    { ...effect, end: 600 },
    { ...effect, start: 3600, end: 4600 },
  ]);
});
const moment = (start, end) => ({
  start,
  end,
  score: 90,
  hook: "Matahari",
  reason: "Cerah",
  saved: true,
});
function source(doc, items) {
  const { duration, timeline } = speechPlan(doc);
  const cues = items.map(({ start, end }) => [start, end, "Kalimat"]);
  return projectSchema.parse({
    ...doc,
    transcript: {
      duration,
      timeline,
      cues,
      provider: "groq",
      model: "whisper",
      analysis: {
        provider: "openrouter",
        model: "text",
        items,
        target: 30,
        limit: 3,
      },
    },
    subtitles: { duration, timeline, cues, style: initialStyle },
  });
}
test("preserve source gaps and continue into a sped-up second video", () => {
  const item = moment(1200, 5800);
  const doc = source(base, [item]);
  const json = JSON.stringify(doc);
  const clip = projectFromMoment(doc, item);
  assert.equal(JSON.stringify(doc), json);
  assert.deepEqual(clip.segments, [
    { start: 2200, end: 3000 },
    { start: 5000, end: 8000 },
  ]);
  assert.equal(clip.clips[0].end, 2600);
  assert.equal(outputDuration(clip), 4600);
  assert.equal(clip.transcript.timeline, speechPlan(clip).timeline);
  assert.equal(clip.transcript.analysis, undefined);
  assert.deepEqual(clip.subtitles.cues, [[0, 4600, "Kalimat"]]);
});
test("promote extra video, discard primary captions and shift output layers", () => {
  const item = moment(5500, 6500);
  const doc = source(
    {
      ...base,
      layers: [
        { ...initialStyle, id: "old", start: 1000, end: 8000 },
        {
          ...initialStyle,
          id: "out",
          caption: "Halo",
          start: 5200,
          end: 5900,
          timing: "output",
        },
      ],
    },
    [item],
  );
  const c = projectFromMoment(doc, item);
  assert.equal(c.uri, "local:b.mp4");
  assert.deepEqual(
    [c.start, c.end, c.fit, c.speed],
    [2000, 4000, "contain", 2],
  );
  assert.equal(c.segments, undefined);
  assert.equal(c.layers.length, 1);
  assert.deepEqual(
    [c.layers[0].start, c.layers[0].end, c.caption],
    [0, 400, "Halo"],
  );
});
test("trim voice, PiP, transforms and images without touching input", () => {
  const item = moment(1500, 3500);
  const doc = source(
    {
      ...base,
      transform: { ...centered, end: { ...centered, x: 1 } },
      audio: {
        source: defaults,
        track: {
          ...defaults,
          uri: "audio:voice.wav",
          name: "Voice",
          kind: "voice",
          duration: 6000,
          start: 500,
          inPoint: 200,
          peaks: [],
        },
      },
      pip: [
        { uri: demo, start: 100, end: 3000, offset: 1000, transform: centered },
      ],
      images: [
        {
          uri: "image:a.png",
          start: 2000,
          end: 5000,
          aspect: 1,
          width: 0.5,
          x: 0.5,
          y: 0.5,
          rotation: 0,
        },
      ],
    },
    [item],
  );
  const c = projectFromMoment(doc, item);
  assert.deepEqual(
    [c.audio.track.start, c.audio.track.inPoint, c.audio.track.outPoint],
    [0, 1200, 3200],
  );
  assert.deepEqual(
    [c.pip[0].start, c.pip[0].end, c.pip[0].offset],
    [600, 2600, 0],
  );
  assert.deepEqual([c.images[0].start, c.images[0].end], [500, 2000]);
  assert.equal(c.transform.x, 0.65);
  assert.equal(c.transform.end.x, 0.85);
});
test("partial speed curve retains the sampled rates", () => {
  const item = moment(432, 3157);
  const doc = source({ ...base, speed: [0.5, 1.25, 2] }, [item]);
  const c = projectFromMoment(doc, item);
  assert.ok(Math.abs(outputDuration(c) - 2725) <= 2);
  const map = speedMap(5000, doc.speed);
  const cut = speedMap(
    c.segments.reduce((n, p) => n + p.end - p.start, 0),
    c.speed,
  );
  for (let i = 0; i < cut.duration; i += 55)
    assert.equal(
      cut.stepAt(cut.toSource(i)).rate,
      map.stepAt(map.toSource(item.start) + cut.toSource(i)).rate,
    );
});
test("reject stale analysis, unrelated ranges and stale subtitles", () => {
  const item = moment(0, 1500),
    doc = source(base, [item]);
  assert.throws(() => projectFromMoment({ ...doc, speed: 2 }, item));
  assert.throws(() => projectFromMoment(doc, moment(50, 1300)));
  assert.throws(() =>
    projectFromMoment(
      { ...doc, subtitles: { ...doc.subtitles, timeline: "old" } },
      item,
    ),
  );
});
test("one atomic insert, no mutation, independent edits and shared media references", () => {
  const items = [moment(0, 2000), moment(5000, 7000)],
    doc = source(base, items);
  const db = new DatabaseSync(":memory:");
  migrations.forEach((sql) => db.exec(sql));
  const original = JSON.stringify(doc);
  db.prepare("INSERT INTO projects(document,updated_at) VALUES(?,1)").run(
    original,
  );
  const { sql, params } = clipInsert(doc, items, 5);
  db.exec(
    "CREATE TRIGGER fail_second BEFORE INSERT ON projects WHEN NEW.title LIKE 'Klip 2%' BEGIN SELECT RAISE(ABORT,'stop'); END;",
  );
  assert.throws(() => db.prepare(sql).run(...params));
  assert.equal(db.prepare("SELECT count(*) AS n FROM projects").get().n, 1);
  db.exec("DROP TRIGGER fail_second");
  assert.equal(db.prepare(sql).run(...params).changes, 2);
  assert.equal(
    db.prepare("SELECT document FROM projects WHERE id=1").get().document,
    original,
  );
  db.exec("DELETE FROM projects WHERE id=1");
  for (const key of ["local:a.mp4", "local:b.mp4"])
    assert.ok(db.prepare(findSource).get({ 1: key }));
  for (const { document } of db
    .prepare("SELECT document FROM projects")
    .all()) {
    const json = JSON.parse(document);
    assert.equal(json.outputMs, 2000);
    projectSchema.parse(json);
  }
  db.close();
});
