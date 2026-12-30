import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { projectSchema, initialStyle, clock, source } from "../src/clip.ts";
import { migrations, saveProject } from "../src/database/migrations.ts";

const clip = {
  ...initialStyle,
  uri: "https://example.org/clip.mp4",
  start: 1500,
  end: 3100,
  duration: 4000,
};

test("accepts signed HTTPS URLs and rejects malformed URLs and credentials", () => {
  assert.equal(source.parse(" " + clip.uri + "?id=123 "), clip.uri + "?id=123");
  for (const url of [
    "file:///tmp/movie.mp4",
    "http://example.org",
    "https://user:pw@example.org",
    "abc",
  ]) {
    assert.equal(source.safeParse(url).success, false);
  }
});
test("requires nonempty range inside the video", () => {
  for (const change of [
    { start: -1 },
    { start: 3100 },
    { end: 4001 },
    { end: 0 },
    { start: 1.5 },
  ])
    assert.equal(
      projectSchema.safeParse({ ...clip, ...change }).success,
      false,
    );
  assert.ok(projectSchema.safeParse({ ...clip, start: 0, end: 4000 }).success);
});
test("gallery projects survive SQLite reload and keep the original display name", () => {
  const db = new DatabaseSync(":memory:");
  migrations.forEach((sql) => db.exec(sql));
  const video = {
    ...clip,
    uri: "local:aa19-4f15.mp4",
    fileName: "Pantai Bali.mov",
  };
  db.prepare(saveProject).run(
    null,
    JSON.stringify(projectSchema.parse(video)),
    1,
  );
  const row = db.prepare("SELECT document FROM projects").get();
  assert.deepEqual(projectSchema.parse(JSON.parse(row.document)), video);
  db.close();
});
test("gallery references cannot point to arbitrary paths or enter the URL field", () => {
  for (const uri of [
    "local:../video.mp4",
    "local:%2fvideo.mp4",
    "local:a/b.mp4",
    "file:///tmp/v.mp4",
    "local:a.mp4?x",
  ]) {
    assert.equal(projectSchema.safeParse({ ...clip, uri }).success, false);
  }
  assert.equal(source.safeParse("local:abc.mp4").success, false);
});
test("formats millisecond timestamps", () =>
  assert.equal(clock(61003), "01:01.003"));
test("validates caption and crop controls", () => {
  for (const change of [
    { caption: "a".repeat(81) },
    { size: 55 },
    { fit: "fill" },
    { position: "left" },
  ])
    assert.equal(
      projectSchema.safeParse({ ...clip, ...change }).success,
      false,
    );
});
test("SQLite saves two projects and reopens caption edits independently", () => {
  const db = new DatabaseSync(":memory:");
  migrations.forEach((sql) => db.exec(sql));
  const save = db.prepare(saveProject);
  const first = save.run(null, JSON.stringify(clip), 100);
  save.run(null, JSON.stringify(clip), 101);
  const edit = {
    ...clip,
    caption: "Halo 👋",
    position: "Atas",
    fit: "contain",
    size: 24,
  };
  save.run(first.lastInsertRowid, JSON.stringify(edit), 102);
  const rows = db
    .prepare("SELECT document FROM projects ORDER BY updated_at DESC")
    .all();
  assert.deepEqual(
    rows.map((r) => projectSchema.parse(JSON.parse(r.document))),
    [edit, clip],
  );
  db.close();
});
