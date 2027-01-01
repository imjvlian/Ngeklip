// Run from the repo root. No network, microphone, gallery or stored transcripts.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { localSegmentOptions } from "../src/speech-profile.ts";
import { scoreWords, summarize } from "./word-error.mjs";

const models = process.argv.slice(2);
const legacyWrap = models[0] === "--legacy-wrap";
if (legacyWrap) models.shift();
if (!models.length)
  throw Error(
    "Usage: node scripts/whisper-id.mjs [--legacy-wrap] model.bin [...]",
  );
const dir = resolve(".expo/whisper-eval/node_modules/espeak-ng/dist");
const { default: synth } = await import(
  pathToFileURL(join(dir, "espeak-ng.js"))
);
const wasmBinary = readFileSync(join(dir, "espeak-ng.wasm"));
const samples = [
  [
    "narasi",
    145,
    "Pagi ini saya pergi ke pasar untuk membeli sayur dan buah. Setelah itu saya pulang naik sepeda.",
  ],
  [
    "percakapan",
    165,
    "Nah teman-teman, kalau kalian suka video ini jangan lupa kasih komentar di bawah ya.",
  ],
  [
    "gim",
    175,
    "Tunggu dulu, musuhnya ada di sebelah kanan. Kita harus kembali ke rumah sebelum waktunya habis.",
  ],
  [
    "angka",
    150,
    "Hari ini ada tiga pertandingan. Pertandingan pertama dimulai pukul tujuh malam dan berlangsung selama dua puluh menit.",
  ],
];
const work = mkdtempSync(join(tmpdir(), "ngeklip-id-"));
try {
  const files = [];
  for (const [name, rate, reference] of samples) {
    const speech = await synth({
      wasmBinary,
      arguments: [
        "-v",
        "id",
        "-s",
        String(rate),
        "-w",
        "speech.wav",
        reference,
      ],
    });
    const file = join(work, name + ".wav");
    execFileSync(
      process.env.FFMPEG || "ffmpeg",
      [
        "-v",
        "error",
        "-i",
        "pipe:0",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-c:a",
        "pcm_s16le",
        file,
      ],
      { input: speech.FS.readFile("speech.wav") },
    );
    files.push({ file, name, reference });
  }
  for (const model of models) {
    for (const beam of [-1, 3]) {
      const start = performance.now();
      const scores = [];
      for (const { file, name, reference } of files) {
        const result = execFileSync(
          process.env.WHISPER_CLI || "whisper-cli",
          [
            "-m",
            model,
            "-f",
            file,
            "-l",
            "id",
            "-t",
            "2",
            "-bs",
            String(beam),
            "-bo",
            "1",
            "-ml",
            String(legacyWrap ? 48 : localSegmentOptions.maxLen),
            "-nt",
            "-np",
            "-ng",
          ],
          { encoding: "utf8" },
        );
        const score = scoreWords(reference, result);
        scores.push(score);
        console.log(name, score.errors, "/", score.count);
      }
      console.log(
        model,
        beam < 0 ? "greedy" : "beam 3",
        summarize(scores),
        Math.round(performance.now() - start),
        "ms",
      );
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
