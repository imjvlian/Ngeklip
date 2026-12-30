import test from "node:test";
import assert from "node:assert/strict";
import { initialHistory, editorHistory } from "../src/history.ts";
import { projectSchema, demo, initialStyle } from "../src/clip.ts";
import { DatabaseSync } from "node:sqlite";
import { migrations, saveProject } from "../src/database/migrations.ts";
const doc = {
  version: 1,
  ...initialStyle,
  uri: demo,
  start: 0,
  end: 5000,
  duration: 5000,
};
test("undo redo bounded to 40 changes and new edits clear future", () => {
  let state = initialHistory(doc);
  for (let i = 0; i < 50; i++)
    state = editorHistory(state, {
      type: "edit",
      patch: { caption: String(i) },
    });
  assert.equal(state.past.length, 40);
  const undone = editorHistory(state, { type: "undo" });
  assert.equal(undone.doc.caption, "48");
  assert.equal(editorHistory(undone, { type: "redo" }).doc.caption, "49");
  assert.equal(
    editorHistory(undone, { type: "edit", patch: { caption: "baru" } }).future
      .length,
    0,
  );
});
test("segment edits survive repeated SQLite saves in one project row", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  for (const sql of migrations) db.exec(sql);
  const save = db.prepare(saveProject);
  const id = save.run(null, JSON.stringify(doc), 1).lastInsertRowid;
  const edited = {
    ...doc,
    segments: [
      { start: 0, end: 1000 },
      { start: 3000, end: 5000 },
    ],
  };
  save.run(id, JSON.stringify(projectSchema.parse(edited)), 2);
  const rows = db.prepare("SELECT document FROM projects").all();
  assert.equal(rows.length, 1);
  assert.deepEqual(JSON.parse(rows[0].document), edited);
  for (const end of [0, 3001, 5001])
    assert.equal(
      projectSchema.safeParse({
        ...doc,
        segments: [
          { start: 0, end },
          { start: 3000, end: 5000 },
        ],
      }).success,
      false,
    );
});
