import assert from "node:assert/strict";
import test from "node:test";
import { previewLimit, previewLayout } from "../src/preview-resolution.ts";
import { readPreferences } from "../src/preferences.ts";

const high = { totalMiB: 8192, availableMiB: 3500, low: false };
test("automatic preview handles constrained memory, missing readings and multiple layers", () => {
  for (const memory of [
    undefined,
    { ...high, totalMiB: 4096 },
    { ...high, low: true },
    { ...high, availableMiB: 1023 },
  ]) {
    assert.equal(previewLimit("Otomatis", memory, false), 360);
    assert.equal(previewLimit("Otomatis", memory, true), 360);
  }
  for (const memory of [
    { ...high, totalMiB: 6144 },
    { ...high, availableMiB: 1500 },
  ]) {
    assert.equal(previewLimit("Otomatis", memory, false), 540);
    assert.equal(previewLimit("Otomatis", memory, true), 360);
  }
  assert.equal(previewLimit("Otomatis", high, false), 720);
  assert.equal(previewLimit("Otomatis", high, true), 540);
});
test("manual preview survives reload independently of export resolution and buffer preferences", () => {
  for (const pixels of [360, 540, 720]) {
    const p = readPreferences(
      JSON.stringify({
        previewQuality: pixels + "p",
        resolution: "1080p",
        preview: "Lancar",
      }),
    );
    assert.equal(previewLimit(p.previewQuality, undefined, true), pixels);
    assert.equal(p.resolution, "1080p");
    assert.equal(p.preview, "Lancar");
  }
  for (const previewQuality of [undefined, "invalid"]) {
    const p = readPreferences(
      JSON.stringify({ previewQuality, resolution: "720p" }),
    );
    assert.equal(p.previewQuality, "Otomatis");
    assert.equal(p.resolution, "720p");
  }
});
test("physical pixel ceiling never upscales a smaller canvas and preserves normalized handles", () => {
  for (const height of [72, 334.5, 640, 820])
    for (const density of [1, 2.125, 3])
      for (const cap of [360, 540, 720]) {
        const {
          width,
          height: h,
          left,
          top,
          scale,
        } = previewLayout(height, density, cap);
        const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6);
        close(width * density, Math.min(cap, ((height * 9) / 16) * density));
        close(width / h, 9 / 16);
        for (const f of [0, 0.24, 0.5, 0.83, 1]) {
          close(
            left + width / 2 + (f - 0.5) * scale * width,
            (f * height * 9) / 16,
          );
          close(top + h / 2 + (f - 0.5) * scale * h, f * height);
        }
      }
});
