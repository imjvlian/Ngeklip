import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { migrations } from "../src/database/migrations.ts";
import {
  prepareRemaining,
  readRemaining,
  recoverImport,
  commitImport,
  cleanupImports,
  saveImport,
  findImport,
  expiryMs,
} from "../src/database/import-recovery.ts";
import { importYoutubeProjects } from "../src/youtube-ai.ts";
const video = "abcdefghijk";
const ref = {
  provider: "youtube",
  providerVideoId: video,
  canonicalUrl: "https://www.youtube.com/watch?v=" + video,
};
const example = {
  transcript: { provider: "youtube", cues: [[0, 100, "PRIVATE"]] },
  plan: {
    ref,
    analysis: { model: "abc", provider: "openrouter" },
    focus: "PRIVATE",
  },
  items: [0, 20000, 40000].map((start, i) => ({
    start,
    end: start + 15000,
    hook: "Klip " + i,
    reason: "Alasan",
    score: 70,
    analyzedVia: "openrouter",
    analyzedBy: "abc",
    extra: "PRIVATE",
  })),
};
test("only selected, valid caption-based moments survive serialization", () => {
  const saved = prepareRemaining(example, [2, 0], true);
  assert.deepEqual(
    saved.items.map((m) => m.start),
    [40000, 0],
  );
  assert.ok(!JSON.stringify(saved).includes("PRIVATE"));
  assert.equal(prepareRemaining(example, [1, 1], false), null);
  assert.equal(
    prepareRemaining(
      { ...example, transcript: { provider: "groq" } },
      [0],
      true,
    ),
    null,
  );
  assert.equal(readRemaining("not json"), null);
  assert.equal(
    readRemaining(
      JSON.stringify({ ...saved, items: [{ ...saved.items[0], end: 900000 }] }),
    ),
    null,
  );
});

test("SQLite restart resumes only missing clips and rolls back failed or stale commits", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "ngeklip-queue-"));
  const path = join(dir, "test.db");
  let db = new DatabaseSync(path);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  migrations.forEach((sql) => db.exec(sql));
  const initial = prepareRemaining(example, [0, 1, 2], true);
  const read = () =>
    readRemaining(db.prepare(findImport).get("guest", video, 2)?.remaining);
  db.prepare(saveImport).run("guest", video, expiryMs, JSON.stringify(initial));
  const run = async (sql, p) => db.prepare(sql).run(...p);
  async function save(current, sql, p) {
    db.exec("BEGIN EXCLUSIVE");
    try {
      const next = await commitImport(run, "guest", video, current, sql, p);
      db.exec("COMMIT");
      return next;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  await assert.rejects(
    save(initial, "INSERT INTO projects VALUES (NULL,NULL,NULL,NULL)", []),
  );
  assert.deepEqual(read(), initial);
  const fetched = [];
  async function resume(stopAfter) {
    let pending = read();
    assert.ok(pending.squad);
    const source = recoverImport(ref, pending);
    await importYoutubeProjects(
      source,
      source.items.map((_, i) => i),
      {
        get: async (m) => {
          fetched.push(m.start);
          return {
            status: "ok",
            duration: 15000,
            uri: "local:yt-" + String(m.start).padStart(36, "0") + ".mp4",
          };
        },
        stopped: () =>
          fetched.length >= stopAfter && read()?.items.length === 2,
        remove: () => {},
        save: async (sql, p) => {
          pending = await save(pending, sql, p);
        },
      },
      () => {},
    );
  }
  await assert.rejects(resume(1), /cancelled/);
  db.close();
  db = new DatabaseSync(path);
  assert.equal(read().items.length, 2);
  await assert.rejects(
    save(initial, "DELETE FROM projects", []),
    /Import changed/,
  );
  await resume(Infinity);
  assert.equal(read(), null);
  assert.deepEqual(fetched, [0, 20000, 40000]);
  const rows = db.prepare("SELECT document FROM projects ORDER BY id").all();
  assert.equal(rows.length, 3);
  assert.ok(rows.every((r) => !JSON.parse(r.document).subtitles));
});
test("pending imports are isolated by account and video and expire after 24 hours", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  migrations.forEach((sql) => db.exec(sql));
  db.prepare(saveImport).run("user", video, expiryMs, "{}");
  const read = db.prepare(findImport);
  assert.ok(read.get("user", video, expiryMs - 1));
  assert.equal(read.get("guest", video, 0), undefined);
  assert.equal(read.get("user", "other", 0), undefined);
  assert.equal(read.get("user", video, expiryMs), undefined);
  assert.equal(db.prepare(cleanupImports).run(expiryMs).changes, 1);
});
