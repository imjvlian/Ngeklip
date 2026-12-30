import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { migrations, saveProject } from "../src/database/migrations.ts";
import {
  createTemplate,
  editTemplate,
  listTemplates,
  getTemplate,
  removeTemplate,
  personalKey,
} from "../src/database/templates.ts";
import { initialStyle, templateSchema } from "../src/clip.ts";
import { captionOnly, applyPreset } from "../src/presets.ts";

const project = {
  ...initialStyle,
  caption: "Edisi pagi",
  uri: "local:rahasia.mp4",
  fileName: "video.mp4",
  start: 0,
  end: 900,
  duration: 1000,
};
const template = { version: 1, title: "Podcast", style: captionOnly(project) };

test("template pribadi hanya menyimpan gaya dan teks contoh", () => {
  assert.deepEqual(templateSchema.parse(template).style, {
    caption: "Edisi pagi",
    position: "Bawah",
    color: "#FFFFFF",
    size: 20,
  });
  for (const patch of [
    { title: " " },
    { version: 2 },
    { style: project },
    { style: { ...template.style, caption: " " } },
    { style: { ...template.style, size: 800 } },
    { uri: project.uri },
  ]) {
    assert.equal(
      templateSchema.safeParse({ ...template, ...patch }).success,
      false,
    );
  }
  const style = { ...template.style, caption: "Contoh", position: "Atas" };
  assert.deepEqual(applyPreset(project, style), {
    ...project,
    position: "Atas",
  });
  assert.equal(
    applyPreset({ ...project, caption: "" }, style).caption,
    "Contoh",
  );
});

test("ID template pribadi terpisah dari katalog bawaan", () => {
  assert.equal(personalKey("mine-42"), 42);
  for (const id of [
    "mine-0",
    "mine-01",
    "mine-1.5",
    "mine-9007199254740992",
    "senja",
    "mine-1x",
  ])
    assert.equal(personalKey(id), null);
});

test("migrasi, edit dan hapus template menjaga proyek lama dan tidak memakai ulang ID favorit", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  migrations.slice(0, 2).forEach((sql) => db.exec(sql));
  db.prepare(saveProject).run(1, JSON.stringify(project), 100);
  migrations.slice(2).forEach((sql) => db.exec(sql));
  const add = db.prepare(createTemplate);
  const first = add.run(JSON.stringify(template), 1).lastInsertRowid;
  const second = add.run(JSON.stringify(template), 2).lastInsertRowid;
  const ids = () =>
    db
      .prepare(listTemplates)
      .all()
      .map((row) => row.id);
  assert.deepEqual(ids(), [second, first]);
  const edited = JSON.stringify({ ...template, title: "Berita" });
  db.prepare(editTemplate).run(edited, 3, first);
  assert.deepEqual(ids(), [first, second]);
  assert.equal(db.prepare(getTemplate).get(first).document, edited);
  db.prepare(removeTemplate).run(second);
  assert.deepEqual(ids(), [first]);
  assert.ok(add.run(edited, 4).lastInsertRowid > second);
  assert.equal(
    db.prepare("SELECT document FROM projects WHERE id=1").get().document,
    JSON.stringify(project),
  );
});
