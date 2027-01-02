// Synthetic SQLite and validation cost on the host. This does not measure Android frame times.
import { DatabaseSync } from "node:sqlite";
import { migrations, saveProject } from "../src/database/migrations.ts";
import { listProjects } from "../src/database/projects.ts";
import { initialStyle, projectSchema } from "../src/clip.ts";
const db = new DatabaseSync(":memory:");
migrations.forEach((m) => db.exec(m));
const duration = 300000;
const doc = projectSchema.parse({
  ...initialStyle,
  uri: "local:senja.mp4",
  start: 0,
  end: duration,
  duration,
  caption: "Senja",
  subtitles: {
    timeline: "demo",
    duration,
    style: initialStyle,
    cues: Array.from({ length: 300 }, (_, i) => [
      i * 1000,
      i * 1000 + 900,
      "Kalimat simulasi untuk pengukuran",
    ]),
  },
});
for (let i = 0; i < 21; i++)
  db.prepare(saveProject).run(
    null,
    JSON.stringify({ ...doc, outputMs: duration }),
    i,
  );
for (const summary of [false, true]) {
  const q = db.prepare(listProjects("recent", "all", summary));
  const times = [];
  for (let i = 0; i < 35; i++) {
    const t = performance.now();
    const rows = q.all("", 21);
    if (!summary)
      rows.forEach((r) => projectSchema.parse(JSON.parse(r.document)));
    if (i >= 4) times.push(performance.now() - t);
  }
  console.log({
    summary,
    bytes: Buffer.byteLength(JSON.stringify(q.all("", 21))),
    medianMs: times.sort((a, b) => a - b)[15],
  });
}
db.close();
