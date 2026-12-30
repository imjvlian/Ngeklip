import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  creatorLevel,
  durationLabel,
  initials,
  statsQuery,
} from "../src/profile.ts";
import { readPreferences } from "../src/preferences.ts";
import { migrations, saveProject } from "../src/database/migrations.ts";

test("level thresholds and progress follow the current project count", () => {
  for (const [count, number, left] of [
    [0, 1, 3],
    [2, 1, 1],
    [3, 2, 7],
    [9, 2, 1],
    [10, 3, 15],
    [24, 3, 1],
    [25, 4, 25],
    [49, 4, 1],
    [50, 5, 0],
    [100, 5, 0],
  ]) {
    const result = creatorLevel(count);
    assert.equal(result.number, number);
    assert.equal(result.remaining, left);
    assert.ok(result.progress >= 0 && result.progress <= 1);
  }
  assert.equal(creatorLevel(10).progress, 0);
  assert.equal(creatorLevel(50).next, null);
  assert.equal(creatorLevel(100).progress, 1);
});
test("profile preserves names from older installs and stores a short bio", () => {
  const prior = readPreferences(
    '{"displayName":"Nara Putri","preview":"Hemat"}',
  );
  assert.equal(prior.bio, "");
  assert.equal(initials(prior.displayName), "NP");
  assert.equal(initials("  rio   putra arya  "), "RA");
  assert.equal(initials("Sela"), "S");
  assert.deepEqual(
    readPreferences(JSON.stringify({ ...prior, bio: "  Halo  " })),
    { ...prior, bio: "Halo" },
  );
});
test("statistics reflect saved ranges, edits and deletion", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  migrations.forEach((sql) => db.exec(sql));
  const stats = () => ({ ...db.prepare(statsQuery).get() });
  assert.deepEqual(stats(), { total: 0, duration: 0, lastEdited: null });
  const save = db.prepare(saveProject);
  save.run(null, JSON.stringify({ start: 1500, end: 8500 }), 100);
  save.run(null, JSON.stringify({ start: 500, end: 1200 }), 120);
  assert.deepEqual(stats(), { total: 2, duration: 7700, lastEdited: 120 });
  save.run(1, JSON.stringify({ start: 1000, end: 1500 }), 200);
  assert.deepEqual(stats(), { total: 2, duration: 1200, lastEdited: 200 });
  db.exec("DELETE FROM projects WHERE id=1");
  assert.deepEqual(stats(), { total: 1, duration: 700, lastEdited: 120 });
  assert.equal(durationLabel(stats().duration), "< 1 dtk");
  assert.equal(durationLabel(0), "0 dtk");
  assert.equal(durationLabel(3662000), "1 jam 1 mnt 2 dtk");
});

test("profile sums retained segments across legacy and split projects", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  migrations.forEach((sql) => db.exec(sql));
  const save = db.prepare(saveProject);
  save.run(null, JSON.stringify({ start: 1000, end: 2000 }), 1);
  save.run(
    null,
    JSON.stringify({
      start: 0,
      end: 9000,
      segments: [
        { start: 500, end: 2500 },
        { start: 3000, end: 4500 },
      ],
    }),
    2,
  );
  save.run(
    null,
    JSON.stringify({
      start: 100,
      end: 4000,
      segments: [{ start: 250, end: 600 }],
    }),
    3,
  );
  assert.deepEqual(
    { ...db.prepare(statsQuery).get() },
    { total: 3, duration: 4850, lastEdited: 3 },
  );
});
