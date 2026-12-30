import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { migrations } from "../src/database/migrations.ts";
import { initialStyle, projectSchema } from "../src/clip.ts";
import {
  speechPlan,
  phrases,
  timedCues,
  transcriptSchema,
} from "../src/transcript.ts";
import { momentBatches, decodeMoments, rankMoments } from "../src/moments.ts";
import { clipInsert } from "../src/auto-clip.ts";
import { buildSubtitles, currentSubtitles } from "../src/subtitles.ts";
test("simulated transcription through moment ranking, auto clipping, SQLite and captions", () => {
  const base = {
    ...initialStyle,
    uri: "local:senja.mp4",
    duration: 10000,
    start: 0,
    end: 5000,
  };
  const { duration, timeline, parts } = speechPlan(base);
  const cues = timedCues(parts[0], [
    { start: 0, end: 850, text: "Pembuka." },
    { start: 1000, end: 2200, text: "Warna senja." },
    { start: 2500, end: 3700, text: "Langit jingga." },
    { start: 4000, end: 4900, text: "Selesai." },
  ]);
  const transcript = transcriptSchema.parse({
    duration,
    timeline,
    cues,
    provider: "simulasi",
    model: "audio",
    timing: "segment",
  });
  const [batch] = momentBatches(phrases(cues), 15, 1);
  const items = rankMoments(
    decodeMoments(
      batch,
      [{ first: 1, last: 2, hook: "Senja", reason: "Warna langit", score: 95 }],
      duration,
    ),
    1,
  );
  const doc = projectSchema.parse({
    ...base,
    transcript: {
      ...transcript,
      analysis: {
        provider: "simulasi",
        model: "teks",
        target: 15,
        limit: 1,
        items,
      },
    },
    subtitles: buildSubtitles(transcript),
  });
  const { sql, params } = clipInsert(doc, items, 42);
  const db = new DatabaseSync(":memory:");
  try {
    migrations.forEach((m) => db.exec(m));
    db.prepare(sql).run(...params);
    const row = db.prepare("SELECT document FROM projects").get();
    const clip = projectSchema.parse(JSON.parse(row.document));
    assert.deepEqual([clip.start, clip.end], [1000, 3700]);
    assert.deepEqual(currentSubtitles(clip).cues, [
      [0, 1200, "Warna senja."],
      [1500, 2700, "Langit jingga."],
    ]);
    assert.deepEqual(clip.transcript.cues, clip.subtitles.cues);
    assert.equal(clip.transcript.analysis, undefined);
    assert.equal(doc.transcript.analysis.items.length, 1);
  } finally {
    db.close();
  }
});
