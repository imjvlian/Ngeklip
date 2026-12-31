import { test } from "node:test";
import assert from "node:assert/strict";
import {
  primaryDuration,
  needsPreviewClock,
  outputDuration,
  primaryToOutput,
  outputToPrimary,
  clipOffset,
  appendedAt,
  pipAt,
  centered,
  poseAt,
  fadeOpacity,
  moveItem,
} from "../src/video-layers.ts";

const doc = {
  start: 500,
  end: 2000,
  segments: [
    { start: 500, end: 1000 },
    { start: 1300, end: 2000 },
  ],
  clips: [
    { start: 100, end: 1100 },
    { start: 0, end: 500 },
  ],
};
test("only time-dependent preview layers need primary video ticks", () => {
  assert.equal(
    needsPreviewClock({
      ...doc,
      transform: centered,
      layers: [{ start: 0, end: 1200 }],
      images: [],
      pip: [],
    }),
    false,
  );
  for (const patch of [
    { transform: { ...centered, end: centered } },
    { transition: "fade" },
    { pip: [{}] },
    { images: [{}] },
    { audio: { source: { fadeIn: 100 } } },
    { audio: { source: { fadeOut: 500 } } },
    { audio: { source: {}, track: {} } },
  ])
    assert.equal(needsPreviewClock({ ...doc, ...patch }), true);
});
test("composition clock skips primary cuts and joins trimmed gallery clips", () => {
  assert.equal(primaryDuration(doc), 1200);
  assert.equal(outputDuration(doc), 2700);
  assert.equal(primaryToOutput(doc, 1200), 500);
  assert.equal(primaryToOutput(doc, 1500), 700);
  assert.equal(outputToPrimary(doc, 500), 1300);
  assert.equal(outputToPrimary(doc, 1199), 1999);
  assert.equal(clipOffset(doc, 1), 2200);
  assert.equal(appendedAt(doc, 1199), undefined);
  assert.equal(appendedAt(doc, 1200).sourceMs, 100);
  assert.equal(appendedAt(doc, 2199).sourceMs, 1099);
  assert.equal(appendedAt(doc, 2200).index, 1);
  assert.equal(appendedAt(doc, 2700).sourceMs, 499);
  assert.equal(appendedAt(doc, 2701), undefined);
});
test("picture-in-picture appears only within its half-open interval", () => {
  const pip = { start: 350, end: 900, offset: 400 };
  assert.equal(pipAt(pip, 399), null);
  assert.equal(pipAt(pip, 400), 350);
  assert.equal(pipAt(pip, 949), 899);
  assert.equal(pipAt(pip, 950), null);
});
test("keyframes interpolate independently and fade duration scales for short clips", () => {
  const end = { x: 1, y: 0, scale: 2, rotation: -90 };
  const transform = { ...centered, end };
  assert.deepEqual(poseAt(transform, 500, 1000), {
    x: 0.75,
    y: 0.25,
    scale: 1.5,
    rotation: -45,
  });
  assert.deepEqual(poseAt(transform, 4000, 1000), end);
  assert.equal(fadeOpacity(0, 1000), 0);
  assert.equal(fadeOpacity(150, 1000), 0.5);
  assert.equal(fadeOpacity(850, 1000), 0.5);
  assert.equal(fadeOpacity(60, 120), 1);
  assert.equal(fadeOpacity(120, 120), 0);
});
test("reordering a clip preserves undo snapshots and recomputes offsets", () => {
  const clips = moveItem(doc.clips, 1, 0);
  assert.equal(doc.clips[0].start, 100);
  assert.equal(clipOffset({ ...doc, clips }, 1), 1700);
  assert.equal(moveItem(clips, 0, -1), clips);
});
import { projectSchema, initialStyle, demo } from "../src/clip.ts";
import { DatabaseSync } from "node:sqlite";
import { migrations, saveProject } from "../src/database/migrations.ts";
import { findSource, durationSql } from "../src/database/projects.ts";
test("montage round trip counts appended clips once and retains shared media", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  migrations.forEach((sql) => db.exec(sql));
  const clip = {
    uri: "local:second.mp4",
    duration: 3000,
    start: 250,
    end: 1250,
    fit: "cover",
    transition: "fade",
  };
  const pip = {
    uri: "local:overlay.mp4",
    start: 0,
    end: 1000,
    offset: 500,
    transform: {
      ...centered,
      end: { x: 0.6, y: 0.4, scale: 0.4, rotation: 30 },
    },
  };
  const project = {
    ...initialStyle,
    uri: demo,
    duration: 3000,
    start: 0,
    end: 2000,
    clips: [clip],
    pip: [pip],
  };
  assert.deepEqual(projectSchema.parse(project), project);
  db.prepare(saveProject).run(1, JSON.stringify(project), 1);
  assert.equal(
    db.prepare("SELECT " + durationSql + " AS ms FROM projects").get().ms,
    3000,
  );
  for (const uri of [clip.uri, pip.uri])
    assert.equal(db.prepare(findSource).get(uri).id, 1);
  assert.equal(
    projectSchema.safeParse({ ...project, clips: [{ ...clip, end: 3500 }] })
      .success,
    false,
  );
});

test("playback maps follow trims, curve replacement and undo", () => {
  const clip = { start: 0, end: 2000, speed: [2, 2, 2] };
  const project = { start: 0, end: 2000, clips: [clip] };
  assert.equal(outputDuration(project), 3000);
  clip.end = 1000;
  assert.equal(outputDuration(project), 2500);
  const before = clip.speed;
  clip.speed = {
    steps: [
      [0, 1],
      [500, 2],
    ],
  };
  assert.equal(appendedAt(project, 2600).sourceMs, 700);
  clip.speed = before;
  assert.equal(outputDuration(project), 2500);
  project.speed = 2;
  assert.equal(outputToPrimary(project, 500), 1000);
  assert.equal(primaryToOutput(project, 1000), 500);
});
