import test from "node:test";
import assert from "node:assert/strict";
import { pipLayoutTime, previewClock } from "../src/preview-sync.ts";
import { centered, pipAt } from "../src/video-layers.ts";

test("fixed facecam and Discord keep their layout while decoder positions advance", () => {
  for (const offset of [0, 1200]) {
    const clip = { start: 450, end: 10450, offset, transform: centered };
    const times = Array.from({ length: 100 }, (_, i) => offset + i * 100);
    assert.equal(new Set(times.map((t) => pipLayoutTime(clip, t))).size, 1);
    assert.equal(new Set(times.map((t) => pipAt(clip, t))).size, 100);
    assert.equal(pipAt(clip, offset - 1), null);
    assert.equal(pipAt(clip, offset + 10000), null);
  }
});

test("PiP motion, end poses, keyframes and live edits follow the output clock", () => {
  const clip = { offset: 500, transform: centered };
  const end = { ...centered, end: { ...centered, x: 0.8 } };
  const points = { ...centered, points: [{ ...centered, at: 50 }] };
  for (const time of [1500, 3000, 700]) {
    assert.equal(pipLayoutTime({ ...clip, layerMotion: {} }, time), time);
    for (const transform of [end, points]) {
      assert.equal(pipLayoutTime({ ...clip, transform }, time), time);
      assert.equal(pipLayoutTime(clip, time, transform), time);
    }
  }
});

test("two PiPs and one audio track need only ten polls each per second at steady 30 fps", () => {
  const clocks = [previewClock(), previewClock(), previewClock()];
  const reads = [0, 0, 0];
  for (let i = 0; i < 300; i++) {
    const t = Math.round((1000 * i) / 30);
    clocks.forEach((clock, layer) => {
      if (clock.due(layer * 800 + t, 1, t)) reads[layer]++;
    });
  }
  assert.deepEqual(reads, [100, 100, 100]);
});

test("rewind even within a polling interval, seek, rate changes and resume sync immediately", () => {
  const clock = previewClock();
  assert.equal(clock.due(8000, 1, 10), true);
  assert.equal(clock.due(8033, 1, 43), false);
  assert.equal(clock.due(8032, 1, 45), true);
  assert.equal(clock.due(16000, 1, 60), true);
  assert.equal(clock.due(16001, 4, 61), true);
  assert.equal(clock.due(16201, 4, 111), false);
  clock.reset();
  assert.equal(clock.due(16201, 4, 111), true);
  assert.equal(clock.due(16201, 4, 112), false);
  assert.equal(clock.due(16201, 4, 212), true);
});

test("ordinary 100 ms playback ticks and stalled decoders still get checked", () => {
  const clock = previewClock();
  for (let now = 0; now < 10000; now += 100) {
    assert.equal(clock.due(now, 1, now + ((now / 100) % 2) * 8), true);
  }
  assert.equal(clock.due(9900, 1, 10600), true);
});
