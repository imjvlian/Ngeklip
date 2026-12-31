import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { hash, wavDuration } from "./catalog.mjs";

// Non-musical one-shots. 16 synthesis patches with four registers and three
// articulations each. The eight built-in effects stay available offline.
const families = [
  ["swipe", "Sapuan", "Transisi", 480],
  ["lift", "Tarikan", "Transisi", 810],
  ["drop", "Jatuhan", "Transisi", 650],
  ["wind", "Pusaran", "Transisi", 1120],
  ["slam", "Benturan", "Impact", 420],
  ["metal", "Logam", "Impact", 710],
  ["crack", "Retak", "Impact", 235],
  ["bounce", "Pantulan", "Impact", 670],
  ["snap", "Sakelar", "Antarmuka", 108],
  ["press", "Tombol", "Antarmuka", 176],
  ["scroll", "Guliran", "Antarmuka", 320],
  ["focus", "Fokus", "Antarmuka", 360],
  ["laser", "Laser", "Gaming", 420],
  ["glitch", "Gangguan", "Gaming", 460],
  ["portal", "Portal", "Gaming", 900],
  ["warp", "Lompatan", "Gaming", 590],
];
const rate = 24000,
  tau = Math.PI * 2;
function pcm(samples) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write("RIFF");
  b.write("WAVEfmt ", 8);
  b.write("data", 36);
  for (const [at, v] of [
    [4, b.length - 8],
    [16, 16],
    [24, rate],
    [28, rate * 2],
    [40, b.length - 44],
  ])
    b.writeUInt32LE(v, at);
  for (const [at, v] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    b.writeUInt16LE(v, at);
  let peak = 0;
  for (const n of samples) peak = Math.max(peak, Math.abs(n));
  if (!Number.isFinite(peak) || peak < 0.01) throw Error("Invalid level");
  for (let i = 0; i < samples.length; i++)
    b.writeInt16LE(Math.round((25200 * samples[i]) / peak), 44 + 2 * i);
  return b;
}
export function* drafts() {
  for (const [index, [id, title, category, ms]] of families.entries()) {
    for (let v = 0; v < 12; v++) {
      const pitch = [0.62, 0.88, 1.21, 1.58][v % 4],
        art = Math.floor(v / 4);
      const length = Math.round(ms * 24 * [0.73, 1, 1.27][art]);
      const echo = art === 2 ? Math.round(0.32 * length) : 0;
      const samples = new Float64Array(length + echo);
      let seed = 101 + index * 593 + v * 3301,
        low = 0,
        band = 0,
        step = 0;
      for (let i = 0; i < length; i++) {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        const noise = seed / 2147483648 - 1,
          x = i / length,
          t = (tau * i * pitch) / rate,
          env = Math.sin(Math.PI * x);
        low += (noise - low) * (0.05 + 0.26 * x) * pitch;
        band += (low - band) * 0.045 * pitch;
        if (i % Math.round(118 / pitch) === 0) step = noise;
        const air = low - band,
          high = noise - low,
          ring = Math.sin,
          decay = Math.exp;
        let y;
        switch (id) {
          case "swipe":
            y = (air + 0.08 * high) * env ** 4;
            break;
          case "lift":
            y = x * x * (air + 0.14 * ring(t * (90 + 480 * x * x)));
            break;
          case "drop":
            y = (0.26 * ring(t * (610 - 300 * x)) + low) * decay(-4 * x);
            break;
          case "wind":
            y = band * env * (1 + 0.55 * ring(t * 6));
            break;
          case "slam":
            y =
              0.72 * ring(t * (50 + 110 * decay(-9 * x))) * decay(-5 * x) +
              high * decay(-28 * x);
            break;
          case "metal":
            y =
              (ring(t * 820) + ring(t * 1287) + 0.4 * ring(t * 2778)) *
                decay(-6 * x) +
              noise * decay(-50 * x);
            break;
          case "crack":
            y =
              high *
              (decay(-33 * x) +
                0.43 * decay(-80 * Math.abs(x - 0.22)) +
                0.17 * decay(-56 * Math.abs(x - 0.42)));
            break;
          case "bounce":
            y =
              ring(t * 154) *
              [0, 0.36, 0.61, 0.78, 0.9].reduce(
                (s, p, j) => s + (x >= p ? decay(-35 * (x - p) - 0.45 * j) : 0),
                0,
              );
            break;
          case "snap":
            y =
              (noise + ring(t * 1690)) *
              (decay(-26 * x) + 0.65 * decay(-45 * Math.abs(x - 0.48)));
            break;
          case "press":
            y = (ring(t * (370 - 110 * x)) + 0.3 * air) * decay(-8 * x);
            break;
          case "scroll":
            y =
              (high + ring(t * 1100)) *
              decay(-12 * ((x * (5 + (v % 4))) % 1)) *
              env;
            break;
          case "focus":
            y = (step * 0.26 + ring(t * (840 + 180 * x))) * env ** 5;
            break;
          case "laser":
            y = ring(t * (1120 - 535 * x) + ring(t * 15) * 5) * decay(-4 * x);
            break;
          case "glitch":
            y =
              step > 0.12
                ? (high * 0.21 + Math.sign(ring(t * step * 630)) * 0.5) * env
                : 0;
            break;
          case "portal":
            y = (air + ring(t * 145 + 16 * ring(t * 22)) * 0.28) * env ** 2;
            break;
          case "warp":
            y = (ring(t * (95 + 490 * x * x)) * 0.36 + low) * env ** 3;
            break;
        }
        y *= Math.min(1, i / 16, (length - 1 - i) / (length * 0.07));
        samples[i] += y;
        if (echo) samples[i + echo] += 0.42 * y;
      }
      const name =
        title +
        " " +
        ["Dalam", "Hangat", "Terang", "Tinggi"][v % 4] +
        " · " +
        ["Singkat", "Normal", "Ganda"][art];
      yield { id: id + "-" + (v + 1), name, category, bytes: pcm(samples) };
    }
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const dir = resolve("dist/catalog-review");
  mkdirSync(dir, { recursive: true });
  const items = [];
  for (const { id, name, category, bytes } of drafts()) {
    wavDuration(bytes);
    const path = join(dir, id + ".wav");
    if (!existsSync(path)) writeFileSync(path, bytes, { flag: "wx" });
    if (hash(readFileSync(path)) !== hash(bytes))
      throw Error("Existing draft changed: " + id);
    items.push({
      id,
      version: 1,
      name,
      type: "sound",
      category,
      creator: "Ngeklip",
      license: "Ngeklip Originals",
      sha256: hash(bytes),
      source: "scripts/catalog-drafts.mjs",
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
    });
  }
  writeFileSync(
    join(dir, "candidates.json"),
    JSON.stringify({ revision: 1, items }, null, 2),
  );
  const page = readFileSync(
    new URL("./catalog-review.html", import.meta.url),
    "utf8",
  );
  writeFileSync(
    join(dir, "review.html"),
    page.replace(
      "/*CANDIDATES*/[]",
      JSON.stringify(items).replaceAll("<", "\\u003c"),
    ),
  );
  console.log(items.length + " candidates in " + dir);
}
