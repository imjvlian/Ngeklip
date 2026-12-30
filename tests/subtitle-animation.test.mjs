import { test } from "node:test";
import assert from "node:assert/strict";
import {
  animationPlan,
  subtitleFrame,
  effects,
  initialAnimation,
} from "../src/subtitle-animation.ts";
import { projectSchema, initialStyle, demo } from "../src/clip.ts";
import { buildSubtitles } from "../src/subtitles.ts";
import { speechPlan } from "../src/transcript.ts";

const doc = { ...initialStyle, uri: demo, start: 0, end: 5000, duration: 5000 };
const transcript = {
  ...speechPlan(doc),
  provider: "groq",
  model: "whisper-large-v3",
  timing: "word",
  cues: [
    [0, 600, "Pagi"],
    [700, 1000, "ini"],
  ],
};
const subtitles = buildSubtitles(transcript);
function project(effect, patch = {}, audio) {
  return {
    ...doc,
    transcript,
    subtitles: {
      ...subtitles,
      animation: { ...initialAnimation, effect, easing: "linear" },
      ...patch,
    },
    audio,
  };
}
function frame(d, ms) {
  return subtitleFrame(animationPlan(d), d.subtitles.cues[0], 0, ms);
}
test("static projects stay static, all presets persist and invalid data fails", () => {
  const old = projectSchema.parse({ ...doc, subtitles });
  assert.equal(animationPlan(old), undefined);
  for (const effect of effects) {
    const parsed = projectSchema.parse(
      JSON.parse(JSON.stringify(project(effect))),
    );
    const plan = animationPlan(parsed);
    assert.equal(plan.samples.length, 61);
    assert.equal(plan.effect, effect);
    for (const f of plan.samples)
      assert.ok(
        f.alpha >= 0 &&
          f.alpha <= 1 &&
          f.scale > 0 &&
          Number.isFinite(f.y) &&
          f.glow >= 0,
      );
  }
  assert.equal(projectSchema.safeParse(project("other")).success, false);
  assert.equal(
    projectSchema.safeParse(
      project("pop", { animation: { ...initialAnimation, duration: -1 } }),
    ).success,
    false,
  );
});
test("source timestamps, karaoke accumulation and adjusted text fallback", () => {
  const h = project("highlight");
  assert.equal(frame(h, 699).to, 4);
  assert.equal(frame(h, 700).from, 5);
  assert.equal(frame(h, 700).to, 8);
  assert.equal(frame(project("karaoke"), 700).from, 0);
  assert.equal(
    frame(project("highlight", { cues: [[0, 1000, "Hari baru"]] }), 500).from,
    5,
  );
});
test("short cues and reverse seek follow the same output clock as Android", () => {
  const d = project("fade", { cues: [[50, 250, "Halo"]] });
  assert.deepEqual(
    [50, 150, 200, 100].map((ms) => frame(d, ms).alpha),
    [0, 1, 0.5, 0.5],
  );
  assert.ok(frame(project("up"), 50).y > 0);
  assert.ok(frame(project("down"), 50).y < 0);
  assert.ok(frame(project("pop"), 200).scale > 1);
});
test("typing respects surrogate pairs, reaches the end and can rewind", () => {
  const d = project("type", { cues: [[0, 600, "🌇ab"]] });
  assert.deepEqual(
    [0, 400, 0].map((ms) => frame(d, ms).caption),
    ["🌇", "🌇ab", "🌇"],
  );
});
test("beat pulse follows trim and offset and ignores hidden beats", () => {
  const track = {
    muted: false,
    volume: 1,
    beats: [100, 300, 900],
    inPoint: 200,
    start: 100,
    duration: 1200,
  };
  const d = project("beat", {}, { track });
  assert.deepEqual(animationPlan(d).beats, [200, 800]);
  assert.deepEqual(
    [0, 200, 400, 800].map((ms) => frame(d, ms).p),
    [1, 0, 0.5, 0],
  );
  track.beatsHidden = true;
  assert.equal(frame(d, 200).scale, 1);
});
