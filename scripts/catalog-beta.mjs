import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { hash, wavDuration } from "./catalog.mjs";

// Short single cues for UI and editing, longer tails for transitions and game highlights.
export const selection = {
  Antarmuka: ["snap-3", "press-2", "scroll-6", "focus-7", "press-12", "snap-9"],
  Transisi: ["swipe-3", "lift-6", "drop-5", "wind-7", "swipe-9", "lift-12"],
  Impact: ["slam-5", "metal-2", "crack-3", "bounce-6", "slam-12", "metal-9"],
  Gaming: ["laser-3", "glitch-6", "portal-5", "warp-7", "laser-9", "glitch-12"],
};
export const tracks = [
  ["langkah-iseng", "Langkah Iseng", "Komedi"],
  ["detik-sunyi", "Detik Sunyi", "Tegang"],
  ["naik-podium", "Naik Podium", "Kemenangan"],
  ["sore-teduh", "Sore Teduh", "Santai"],
  ["lintas-neon", "Lintas Neon", "Aksi"],
  ["titik-mulai", "Titik Mulai", "Pembuka"],
];

export function beta(root) {
  const drafts = JSON.parse(
    readFileSync(join(root, "candidates.json"), "utf8"),
  ).items;
  const items = Object.entries(selection).flatMap(([category, ids]) =>
    ids.map((id) => {
      const d = drafts.find(
        (a) => a.id === id && a.category === category && a.type === "sound",
      );
      if (!d) throw Error("Missing effect " + id);
      return d;
    }),
  );
  for (const [id, name, category] of tracks) {
    const path = join(root, id + ".wav");
    if (!existsSync(path)) continue;
    items.push({
      id,
      name,
      category,
      type: "music",
      version: 1,
      creator: "Ngeklip",
      license: "",
      source: "Sound · " + id,
      sha256: hash(readFileSync(path)),
    });
  }
  const hashes = new Set();
  const metrics = [];
  const candidates = items.map(
    ({
      id,
      name,
      category,
      type,
      version,
      creator,
      license,
      source,
      sha256,
    }) => {
      const bytes = readFileSync(join(root, id + ".wav"));
      const duration = wavDuration(bytes);
      if (
        hash(bytes) !== sha256 ||
        hashes.has(sha256) ||
        duration <= 0 ||
        duration > 600000 ||
        bytes.length > 24 * 1024 * 1024
      )
        throw Error("Invalid candidate " + id);
      hashes.add(sha256);
      let peak = 0,
        sum = 0;
      for (let i = 44; i < bytes.length; i += 2) {
        const v = bytes.readInt16LE(i) / 32768;
        sum += v * v;
        peak = Math.max(peak, Math.abs(v));
      }
      const rms = Math.sqrt(sum / ((bytes.length - 44) / 2));
      if (peak >= 32767 / 32768 || rms < 0.001)
        throw Error("Check signal " + id);
      metrics.push({
        id,
        duration,
        bytes: bytes.length,
        peakDb: Number((20 * Math.log10(peak)).toFixed(2)),
        rmsDb: Number((20 * Math.log10(rms)).toFixed(2)),
      });
      return {
        id,
        name,
        category,
        type,
        version,
        creator,
        license,
        source,
        sha256,
        reviewer: "",
        reviewedOn: "",
        evidence: "",
        hosting: false,
        offline: false,
        editing: false,
        commercialExport: false,
        worldwide: false,
        perpetual: false,
        noCreditRequired: false,
        claimsCleared: false,
      };
    },
  );
  const page = readFileSync(
    new URL("./catalog-review.html", import.meta.url),
    "utf8",
  )
    .replace("/*REVISION*/1", "2")
    .replace("Kurasi efek suara", "Paket beta")
    .replace("Dengarkan efek", "Dengarkan audio")
    .replace("/*CANDIDATES*/[]", () =>
      JSON.stringify(candidates).replaceAll("<", "\\u003c"),
    );
  writeFileSync(join(root, "beta.html"), page);
  writeFileSync(
    join(root, "beta-metrics.json"),
    JSON.stringify(metrics, null, 2),
  );
  writeFileSync(
    join(root, "beta.json"),
    JSON.stringify({ revision: 2, items: candidates }, null, 2),
  );
  return candidates;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const candidates = beta(resolve(process.argv[2] ?? "dist/catalog-review"));
  console.log(candidates.length + " beta candidates, pending review");
}
