import { describeModel } from "../src/ai-models.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {
  speechPlan,
  speechDestination,
  nimAudio,
  timedCues,
  phrases,
  destination,
  speechEstimate,
} from "../src/transcript.ts";
import { projectSchema, initialStyle } from "../src/clip.ts";
import { outputDuration } from "../src/video-layers.ts";

const doc = projectSchema.parse({
  ...initialStyle,
  uri: "local:video.mp4",
  start: 500,
  end: 70200,
  duration: 72000,
  segments: [
    { start: 500, end: 60501 },
    { start: 67000, end: 70200 },
  ],
  speed: 2,
  clips: [
    {
      uri: "local:clip.mp4",
      start: 50,
      end: 2050,
      duration: 3000,
      speed: 0.5,
      fit: "cover",
    },
  ],
});
test("balanced audio chunks exclude removed ranges and match the edited clock", () => {
  const { parts, duration, ms } = speechPlan(doc);
  assert.deepEqual(
    parts.map((p) => [p.start, p.end]),
    [
      [500, 30500],
      [30500, 60501],
      [67000, 70200],
      [50, 2050],
    ],
  );
  assert.equal(ms, 65201);
  assert.equal(duration, outputDuration(doc));
  assert.deepEqual(timedCues(parts[1], [{ start: 40, end: 400, text: "A" }]), [
    [15020, 15200, "A"],
  ]);
  assert.deepEqual(
    timedCues(parts[3], [{ start: 100, end: 2000, text: "B" }]),
    [[duration - 3800, duration, "B"]],
  );
  assert.equal(
    speechEstimate("groq", { id: "whisper-large-v3-turbo" }, parts).toFixed(8),
    ((0.04 * 80.001) / 3600).toFixed(8),
  );
});
test("timeline signature ignores color and tracks speed edits, project persists original cues", () => {
  const plan = speechPlan(doc);
  const transcript = {
    provider: "openai",
    model: "whisper-1",
    timeline: plan.timeline,
    duration: plan.duration,
    cues: [
      [1, 350, "Apa"],
      [360, 600, "kabar?"],
      [1800, 2200, "Hai"],
    ],
  };
  const stored = projectSchema.parse(
    JSON.parse(JSON.stringify({ ...doc, transcript })),
  );
  assert.deepEqual(stored.transcript, transcript);
  assert.deepEqual(phrases(stored.transcript.cues), [
    [1, 600, "Apa kabar?"],
    [1800, 2200, "Hai"],
  ]);
  assert.equal(
    speechPlan({ ...doc, color: "#000000" }).timeline,
    plan.timeline,
  );
  assert.notEqual(
    speechPlan({ ...doc, speed: [1, 2, 1] }).timeline,
    plan.timeline,
  );
  assert.equal(
    projectSchema.safeParse({
      ...doc,
      transcript: { ...transcript, cues: [[900, 100, "x"]] },
    }).success,
    false,
  );
});
test("reject fabricated times, out-of-range timestamps and invalid providers", () => {
  const part = speechPlan(doc).parts.at(-1);
  for (const [start, end] of [
    [-1, 20],
    [0, 9000],
    [20, 20],
    [2000, 2200],
    [NaN, 50],
  ])
    assert.throws(() => timedCues(part, [{ start, end, text: "x" }]));
  assert.throws(() => destination("http://example.org"));
  assert.equal(
    destination("custom:https://example.org/v1"),
    "https://example.org/v1/audio/transcriptions",
  );
});

test("OpenCode Console custom base routes Whisper without using Groq pricing", () => {
  const provider = "custom:https://opencode.ai/inference/openai/v1";
  const model = { id: "whisper-large-v3-turbo" };
  assert.equal(describeModel(provider, model, "transcription").supported, true);
  assert.equal(
    destination(provider),
    "https://opencode.ai/inference/openai/v1/audio/transcriptions",
  );
  assert.equal(speechEstimate(provider, model, speechPlan(doc).parts), null);
});

test("chat audio chunks retain the source timeline and use the selected workspace connection", () => {
  const direct = speechPlan(doc),
    chat = speechPlan(doc, true);
  assert.equal(direct.timeline, chat.timeline);
  assert.equal(chat.ms, direct.ms);
  assert.ok(chat.parts.every((p) => p.end - p.start <= 20000));
  assert.equal(
    chat.parts.reduce((n, p) => n + p.end - p.start, 0),
    chat.ms,
  );
  const choice = {
    audioChat: true,
    provider: "custom:https://opencode.ai/inference/openai/v1",
    model: "omni",
    route: "custom/conn_test",
  };
  assert.equal(
    speechDestination(choice),
    "https://opencode.ai/inference/custom/conn_test/chat/completions",
  );
  assert.equal(nimAudio(choice, { source: "nvidia-nim" }), true);
  assert.equal(
    speechDestination({ provider: "openrouter", model: "a", audioChat: true }),
    "https://openrouter.ai/api/v1/responses",
  );
});
