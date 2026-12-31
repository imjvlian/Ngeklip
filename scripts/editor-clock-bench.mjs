// Run the same deterministic timeline workload on both revisions with the same Node runtime.
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import {
  appendedAt,
  outputDuration,
  primaryToOutput,
  outputToPrimary,
  clipOffset,
} from "../src/video-layers.ts";
import { demo, initialStyle, projectSchema } from "../src/clip.ts";
const speed = {
  steps: Array.from({ length: 16 }, (_, i) => [i * 600, 0.75 + (i % 5) * 0.25]),
};
const clip = {
  uri: demo,
  start: 0,
  end: 10000,
  duration: 10000,
  fit: "cover",
  speed,
};
const plain = projectSchema.parse({
  ...initialStyle,
  ...clip,
  speed: undefined,
});
const complex = projectSchema.parse({
  ...initialStyle,
  ...clip,
  segments: Array.from({ length: 32 }, (_, i) => ({
    start: i * 312,
    end: i * 312 + 300,
  })),
  clips: Array.from({ length: 12 }, () => ({ ...clip })),
});
function simulate(doc, n) {
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const now = (i * 33) % outputDuration(doc);
    const part = appendedAt(doc, now);
    const source = part?.sourceMs ?? outputToPrimary(doc, now);
    sum += source + primaryToOutput(doc, source) + outputDuration(doc);
    if (part) sum += clipOffset(doc, part.index);
  }
  return sum;
}
for (const [name, doc] of Object.entries({ plain, complex })) {
  simulate(doc, 3000);
  const times = [];
  let checksum;
  for (let i = 0; i < 7; i++) {
    const t = performance.now();
    checksum = simulate(doc, 20000);
    times.push(performance.now() - t);
  }
  assert.equal(
    checksum,
    name === "plain" ? 399980000 : 3615791622,
    name + " clock changed",
  );
  console.log(name, checksum, times.sort((a, b) => a - b)[3].toFixed(2), "ms");
}
