import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { migrations, saveProject } from "../src/database/migrations.ts";
import {
  listProjects,
  renameProject,
  duplicateProject,
  deleteProject,
  findSource,
} from "../src/database/projects.ts";
import { initialStyle, projectSchema } from "../src/clip.ts";

const clip = {
  ...initialStyle,
  uri: "local:senja.mp4",
  start: 0,
  end: 5000,
  duration: 7000,
  caption: "Senja",
};
function setup(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(migrations[0]);
  db.prepare(saveProject).run(null, JSON.stringify(clip), 1);
  migrations.slice(1).forEach((sql) => db.exec(sql));
  return db;
}

test("upgrading a project keeps its content and renaming does not change captions", (t) => {
  const db = setup(t);
  const query = db.prepare(listProjects("recent"));
  assert.equal(query.get("", 3).name, "Senja");
  db.prepare(renameProject).run("Liburan", 2, 1);
  const row = query.get("", 3);
  assert.equal(row.name, "Liburan");
  assert.deepEqual(projectSchema.parse(JSON.parse(row.document)), clip);
  db.prepare(saveProject).run(
    1,
    JSON.stringify({ ...clip, caption: "Baru" }),
    3,
  );
  assert.equal(query.get("", 3).name, "Liburan");
});

test("duplicates share a video but edits and deletion are independent", (t) => {
  const db = setup(t);
  const id = db.prepare(duplicateProject).run(2, 1).lastInsertRowid;
  const query = db.prepare(listProjects("recent"));
  assert.equal(query.get("", 3).name, "Salinan Senja");
  db.prepare(saveProject).run(id, JSON.stringify({ ...clip, start: 1000 }), 3);
  assert.equal(JSON.parse(query.all("", 3)[1].document).start, 0);
  db.prepare(deleteProject).run(1);
  assert.equal(db.prepare(findSource).get(clip.uri).id, id);
  assert.equal(
    projectSchema.parse(JSON.parse(query.get("", 3).document)).start,
    1000,
  );
  db.prepare(deleteProject).run(id);
  assert.equal(db.prepare(findSource).get(clip.uri), undefined);
});

test("library sorts, filters before pagination, and treats wildcards literally", (t) => {
  const db = setup(t);
  const save = db.prepare(saveProject);
  for (let i = 0; i < 25; i++)
    save.run(
      null,
      JSON.stringify({ ...clip, caption: "Alam " + i, end: 2000 }),
      i + 2,
    );
  const recent = db.prepare(listProjects("recent"));
  assert.equal(recent.all("", 20).length, 20);
  assert.equal(recent.get("SENJA", 1).id, 1);
  assert.equal(recent.get("", 1).name, "Alam 24");
  assert.equal(db.prepare(listProjects("oldest")).get("", 1).name, "Senja");
  assert.equal(db.prepare(listProjects("duration")).get("", 1).name, "Senja");
  assert.equal(db.prepare(listProjects("name")).get("", 1).name, "Alam 0");
  db.prepare(renameProject).run("100%_real", 40, 1);
  assert.equal(recent.all("%_", 20).length, 1);
  assert.equal(recent.all("' OR 1=1 --", 20).length, 0);
});

test("duration sorting uses retained segments before pagination", (t) => {
  const db = setup(t);
  const save = db.prepare(saveProject);
  save.run(
    null,
    JSON.stringify({
      ...clip,
      end: 7000,
      segments: [
        { start: 0, end: 1300 },
        { start: 6000, end: 7000 },
      ],
    }),
    2,
  );
  save.run(
    null,
    JSON.stringify({
      ...clip,
      end: 6000,
      segments: [
        { start: 0, end: 3000 },
        { start: 3200, end: 6000 },
      ],
    }),
    3,
  );
  const ordered = db.prepare(listProjects("duration"));
  assert.deepEqual(
    ordered.all("", 3).map((row) => row.id),
    [3, 1, 2],
  );
  assert.equal(ordered.get("", 1).id, 3);
});

test("image references survive autosave and duplicates until the last deletion", (t) => {
  const db = setup(t);
  const image = {
    uri: "image:layer.png",
    start: 0,
    end: 3000,
    width: 0.5,
    x: 0.5,
    y: 0.5,
    rotation: 0,
    aspect: 1,
  };
  const save = db.prepare(saveProject);
  save.run(1, JSON.stringify({ ...clip, images: [image] }), 2);
  const moved = { ...image, start: 2025, end: 5025 };
  save.run(1, JSON.stringify({ ...clip, images: [moved] }), 3);
  const document = db.prepare(listProjects("recent")).get("", 1).document;
  assert.deepEqual(projectSchema.parse(JSON.parse(document)).images, [moved]);
  const id = db.prepare(duplicateProject).run(4, 1).lastInsertRowid;
  db.prepare(deleteProject).run(1);
  assert.equal(db.prepare(findSource).get(image.uri).id, id);
  db.prepare(deleteProject).run(id);
  assert.equal(db.prepare(findSource).get(image.uri), undefined);
});

test("duration filters include both 30s and 60s in the middle range", (t) => {
  const db = setup(t);
  const save = db.prepare(saveProject);
  for (const ms of [29999, 30000, 60000, 60001]) {
    save.run(
      null,
      JSON.stringify({ ...clip, caption: "Batas " + ms, outputMs: ms }),
      ms,
    );
  }
  const names = (filter) =>
    db
      .prepare(listProjects("duration", filter))
      .all("batas", 20)
      .map((row) => row.name);
  assert.deepEqual(names("short"), ["Batas 29999"]);
  assert.deepEqual(names("medium"), ["Batas 60000", "Batas 30000"]);
  assert.deepEqual(names("long"), ["Batas 60001"]);
  assert.equal(names("all").length, 4);
});

test("duration filters use retained footage before search pagination", (t) => {
  const db = setup(t);
  const save = db.prepare(saveProject);
  save.run(
    null,
    JSON.stringify({
      ...clip,
      caption: "Senja panjang",
      segments: [
        { start: 0, end: 24000 },
        { start: 40000, end: 49000 },
      ],
    }),
    2,
  );
  for (let i = 0; i < 24; i++) save.run(null, JSON.stringify(clip), 3 + i);
  const results = db.prepare(listProjects("recent", "medium")).all("SENJA", 1);
  assert.equal(results.length, 1);
  assert.equal(results[0].name, "Senja panjang");
});
