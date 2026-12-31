import {
  freeSpeechRoutes,
  groqWhisper,
  runSpeech,
  speechSession,
} from "../src/speech-routing.ts";
import { openCodeId } from "../src/ai-models.ts";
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

const audioModel = (id) => ({
  id,
  input: ["audio", "text"],
  output: ["text"],
  prompt: 0,
  completion: 0,
  audioCharge: "zero",
});
test("free speech requires audio input, confirmed prices and excludes unverified routes", () => {
  const model = audioModel(
    "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
  );
  const catalogs = [
    {
      provider: "openrouter",
      models: [
        model,
        { ...audioModel("text"), input: ["text"] },
        { ...audioModel("paid"), audioCharge: "paid" },
        { ...audioModel("unknown"), audioCharge: "unknown" },
        { ...audioModel("workspace"), route: "custom/conn_1" },
      ],
    },
  ];
  assert.deepEqual(
    freeSpeechRoutes(catalogs).map((r) => r.choice.model),
    [model.id],
  );
});
test("both explicit Groq choices stay on the selected Whisper transcription endpoint", async () => {
  for (const turbo of [false, true]) {
    const choice = groqWhisper(turbo);
    const model = { id: choice.model };
    assert.equal(
      choice.model,
      turbo ? "whisper-large-v3-turbo" : "whisper-large-v3",
    );
    assert.ok(describeModel("groq", model, "transcription").supported);
    const plan = speechPlan(doc);
    const state = speechSession(plan.timeline, plan.parts);
    const sent = [];
    const result = await runSpeech(
      state,
      [{ choice, model }],
      false,
      "test",
      async (raw) => {
        const r = JSON.parse(raw);
        sent.push(r);
        return { status: "limited" };
      },
      () => true,
      () => {},
    );
    assert.equal(result.status, "limited");
    assert.equal(sent.length, 1);
    assert.equal(
      sent[0].destination,
      "https://api.groq.com/openai/v1/audio/transcriptions",
    );
    assert.equal(sent[0].model, choice.model);
    assert.equal(sent[0].timing, "word");
    assert.equal(state.completed, 0);
  }
});
test("free speech retries only failed audio and resumes on the last working route", async () => {
  const routes = freeSpeechRoutes([
    { provider: "openrouter", models: [audioModel("test/free:free")] },
    { provider: openCodeId, models: [audioModel("test-free")] },
  ]);
  const plan = speechPlan(doc, true);
  const session = speechSession(plan.timeline, plan.parts);
  const sent = [];
  const run = () =>
    runSpeech(
      session,
      routes,
      true,
      "id",
      async (raw) => {
        const r = JSON.parse(raw);
        assert.ok(r.audioChat && r.freeOnly);
        sent.push([r.provider, r.start, r.end]);
        if (sent.length === 2) return { status: "speechOverlap" };
        if (sent.length === 4) return { status: "network" };
        return {
          status: "ok",
          timing: "segment",
          rows: [{ start: 0, end: 500, text: "hello" }],
        };
      },
      () => true,
      () => {},
    );
  assert.equal((await run()).status, "network");
  assert.equal(session.completed, 2);
  assert.equal((await run()).status, "ok");
  assert.deepEqual(sent[1].slice(1), sent[2].slice(1));
  assert.deepEqual(sent[3], sent[4]);
  assert.ok(sent.slice(2).every(([p]) => p === openCodeId));
  assert.equal(session.cues.length, plan.parts.length);
});
test("split on truncated output preserves timeline offsets and honors cancellation", async () => {
  const route = freeSpeechRoutes([
    {
      provider: "openrouter",
      models: [
        { ...audioModel("split:free"), methods: ["structured_outputs"] },
      ],
    },
  ]);
  const part = speechPlan(doc, true).parts[0];
  const state = speechSession("split", [part]);
  let count = 0;
  const run = (active) =>
    runSpeech(
      state,
      route,
      true,
      "id",
      async (raw) => {
        assert.equal(JSON.parse(raw).structured, true);
        return ++count === 1
          ? { status: "speechTruncated" }
          : { status: "ok", rows: [{ start: 0, end: 500, text: "hello" }] };
      },
      () => active,
      () => {},
    );
  assert.equal((await run(false)).status, "cancelled");
  assert.equal(count, 0);
  assert.equal((await run(true)).status, "ok");
  assert.equal(state.cues.length, 2);
  assert.deepEqual(
    state.cues[1],
    timedCues(part, [
      {
        start: Math.floor((part.end - part.start) / 2),
        end: Math.floor((part.end - part.start) / 2) + 500,
        text: "hello",
      },
    ])[0],
  );
});
