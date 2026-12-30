import test from "node:test";
import assert from "node:assert/strict";
import {
  searchModels,
  modelKey,
  usesAudioChat,
  accessLabel,
  firstFilter,
  preferredProvider,
  matchesFilter,
  describeModel,
  estimateCost,
  rankedModels,
  nvidiaId,
  openCodeId,
} from "../src/ai-models.ts";

const custom = "custom:https://api.example.org/v1";
const text = { id: "demo", input: ["text"], output: ["text"] };
const whisper = { id: "whisper-large-v3-turbo" };

test("Groq transcription uses documented minimum and provider-specific rates", () => {
  const choice = describeModel("groq", whisper, "transcription");
  assert.equal(choice.supported, true);
  assert.equal(choice.recommended, true);
  assert.equal(choice.price, "Berbayar");
  assert.equal(
    estimateCost("groq", whisper, "transcription", 4, 0, 0),
    (0.04 / 3600) * 10,
  );
  assert.equal(
    estimateCost("groq", whisper, "transcription", 3600, 0, 0),
    0.04,
  );
  assert.equal(estimateCost("groq", whisper, "transcription", -1, 0, 0), null);
  assert.equal(
    estimateCost("groq", whisper, "transcription", Infinity, 0, 0),
    null,
  );
  assert.equal(describeModel("groq", whisper, "analysis").supported, false);
  assert.equal(
    describeModel(custom, whisper, "transcription").price,
    "Belum diketahui",
  );
  assert.equal(
    estimateCost(
      custom,
      { ...whisper, audioSecond: 0.1 },
      "transcription",
      2,
      0,
      0,
    ),
    0.2,
  );
});

test("speech and general audio are distinct from documented timestamp support", () => {
  const speech = {
    id: "audio-1",
    input: ["audio"],
    output: ["transcription"],
    prompt: 0,
    completion: 0,
  };
  assert.equal(
    describeModel("openrouter", speech, "transcription").supported,
    false,
  );
  for (const methods of [
    ["word"],
    ["segment"],
    ["word", "segment"],
    ["timestamp_granularities"],
  ]) {
    const result = describeModel(
      "openrouter",
      { ...speech, methods },
      "transcription",
    );
    assert.equal(result.supported, true);
    assert.equal(result.price, "Belum diketahui");
  }
  assert.equal(
    describeModel("openai", { id: "gpt-transcribe" }, "transcription")
      .supported,
    false,
  );
  assert.equal(
    describeModel("openai", { id: "whisper-1" }, "transcription").supported,
    true,
  );
  assert.equal(
    describeModel(
      "gemini",
      { id: "models/gemini-transcribe-1" },
      "transcription",
    ).supported,
    true,
  );
  assert.equal(
    describeModel(
      "gemini",
      { id: "gemini-3-flash", methods: ["generateContent"] },
      "transcription",
    ).supported,
    false,
  );
});

test("analysis prefers structured outputs with explicit text capabilities", () => {
  const m = {
    ...text,
    methods: ["structured_outputs"],
    prompt: 0.000001,
    completion: 0.000002,
  };
  const free = { ...m, prompt: 0, completion: 0 };
  assert.equal(describeModel("openrouter", m, "analysis").recommended, false);
  assert.equal(describeModel("openrouter", free, "analysis").recommended, true);
  const fixed = { ...free, request: 0.02 };
  assert.equal(
    describeModel("openrouter", fixed, "analysis").price,
    "Berbayar",
  );
  assert.equal(
    describeModel("openrouter", fixed, "analysis").recommended,
    false,
  );
  assert.equal(estimateCost("openrouter", fixed, "analysis", 0, 20, 30), 0.02);
  assert.equal(
    describeModel("openrouter", text, "analysis").recommended,
    false,
  );
  assert.equal(estimateCost("openrouter", m, "analysis", 0, 1000, 500), 0.002);
  assert.equal(estimateCost("openrouter", m, "analysis", 0, 2.5, 100), null);
  assert.equal(estimateCost("openrouter", m, "analysis", 0, -1, 100), null);
  for (const patch of [
    { output: ["image"] },
    { input: ["audio"] },
    { id: "text-embedding-3-small" },
  ]) {
    const result = describeModel("openrouter", { ...m, ...patch }, "analysis");
    assert.equal(result.supported, false);
    assert.equal(result.recommended, false);
  }
});

test("missing or invalid prices never suggest free usage", () => {
  for (const rates of [
    { prompt: 0 },
    { completion: 0 },
    { prompt: -1, completion: 0 },
    { prompt: NaN, completion: 0 },
    { completion: Infinity, prompt: 1 },
  ]) {
    const model = { ...text, ...rates };
    assert.equal(
      describeModel(custom, model, "analysis").price,
      "Belum diketahui",
    );
    assert.equal(estimateCost(custom, model, "analysis", 1, 1, 1), null);
  }
  assert.equal(
    describeModel(custom, { ...text, prompt: 0, completion: 0 }, "analysis")
      .price,
    "Gratis",
  );
  assert.equal(
    describeModel(custom, { ...text, prompt: 0, completion: 1 }, "analysis")
      .price,
    "Berbayar",
  );
  assert.equal(
    estimateCost("groq", { id: "openai/gpt-oss-20b" }, "analysis", 0, 1e6, 0),
    0.17,
  );
});

test("provider-specific model ID fallbacks yield to explicit capabilities", () => {
  assert.equal(
    describeModel(
      "gemini",
      { id: "gemini-3-flash", methods: ["generateContent"] },
      "analysis",
    ).supported,
    true,
  );
  assert.equal(
    describeModel(
      "gemini",
      { id: "gemini-3-flash", methods: ["embedContent"] },
      "analysis",
    ).supported,
    false,
  );
  assert.equal(
    describeModel("openai", { id: "gpt-4o-mini" }, "analysis").supported,
    true,
  );
  assert.equal(
    describeModel(custom, { id: "gpt-4o-mini", output: ["audio"] }, "analysis")
      .supported,
    false,
  );
  assert.equal(
    describeModel(custom, { id: "opaque" }, "analysis").supported,
    false,
  );
  assert.equal(
    describeModel(custom, { id: "qwen/qwen3-32b" }, "analysis").supported,
    true,
  );
  assert.equal(
    describeModel(custom, whisper, "transcription").recommended,
    false,
  );
});

test("OpenCode recommendation is limited to its timed Whisper endpoint", () => {
  const id = "custom:https://opencode.ai/inference/openai/v1";
  assert.equal(describeModel(id, whisper, "transcription").recommended, true);
  assert.equal(
    describeModel(id, { ...whisper, input: ["text"] }, "transcription")
      .supported,
    false,
  );
  assert.equal(
    describeModel(id + "/other", whisper, "transcription").recommended,
    false,
  );
});

test("free compatible chat models precede unknown and paid rates without relying on the model name", () => {
  const zero = { ...text, prompt: 0, completion: 0 };
  const choices = rankedModels(
    openCodeId,
    [
      { ...text, id: "fake-free" },
      { ...zero, id: "other" },
      { ...zero, id: "deepseek-v4.1-flash-free" },
      { ...zero, id: "whisper-large-v3-turbo" },
    ],
    "analysis",
  );
  assert.deepEqual(
    choices.map((c) => c.price),
    ["Gratis", "Gratis", "Belum diketahui", "Belum diketahui"],
  );
  assert.equal(choices[0].recommended, true);
  assert.equal(choices[0].model.id, "deepseek-v4.1-flash-free");
  assert.equal(choices[3].supported, false);
  assert.equal(
    describeModel(
      openCodeId,
      { ...zero, id: "hy4-flash-free", request: 0.01 },
      "analysis",
    ).recommended,
    false,
  );
  assert.equal(
    describeModel(
      openCodeId,
      { ...whisper, audioSecond: 0.0002 / 60 },
      "transcription",
    ).price,
    "Berbayar",
  );
});
test("NVIDIA direct model without pricing is distinct from OpenRouter's zero-rate listing", () => {
  const direct = describeModel(
    nvidiaId,
    { id: "nvidia/nemotron-3.5-super-vl-120b-a12b" },
    "analysis",
  );
  assert.equal(direct.supported, true);
  assert.equal(direct.price, "Belum diketahui");
  assert.equal(
    describeModel(nvidiaId, { id: "nvidia/nemotron-3.5-embed-8b" }, "analysis")
      .supported,
    false,
  );
  const router = describeModel(
    "openrouter",
    {
      ...text,
      id: "nvidia/nemotron-3.5-super-vl:free",
      prompt: 0,
      completion: 0,
      methods: ["structured_outputs"],
    },
    "analysis",
  );
  assert.equal(router.price, "Gratis");
  assert.equal(router.recommended, true);
});

test("connected OpenCode wins over an unconnected public catalog, saved provider still wins", () => {
  const router = { id: "openrouter", connected: false };
  const oc = { id: openCodeId, connected: true };
  const providers = [router, oc, { id: "groq", connected: true }];
  for (const task of ["analysis", "transcription"]) {
    assert.equal(preferredProvider(providers, task).id, openCodeId);
    assert.equal(preferredProvider(providers, task, "groq").id, "groq");
    assert.equal(
      preferredProvider([{ ...router, connected: true }, oc], task, openCodeId)
        .id,
      openCodeId,
    );
  }
  assert.equal(firstFilter("groq"), "fit");
});
test("the initial tab only shows compatible zero-rate models, even when all offers are paid", () => {
  for (const id of ["openrouter", openCodeId]) {
    const rows = rankedModels(
      id,
      [
        { ...text, id: "zero", prompt: 0, completion: 0 },
        {
          ...text,
          id: "premium",
          ...(id === openCodeId
            ? { paidText: true }
            : { prompt: 0, completion: 0, request: 1 }),
        },
        { ...text, id: "unknown-free" },
        { ...text, id: "image", prompt: 0, completion: 0, output: ["image"] },
      ],
      "analysis",
    );
    const list = (filter) =>
      rows
        .filter((row) => matchesFilter(row, filter))
        .map((row) => row.model.id);
    assert.equal(firstFilter(id), "free");
    assert.deepEqual(list(firstFilter(id)), ["zero"]);
    assert.deepEqual(list("paid"), ["premium"]);
    assert.deepEqual(list("unknown"), ["unknown-free"]);
    assert.equal(list("all").length, 4);
    assert.deepEqual(
      rankedModels(
        id,
        [{ ...whisper, audioSecond: 0.001, methods: ["word"] }],
        "transcription",
      ).filter((row) => matchesFilter(row, firstFilter(id))),
      [],
    );
  }
});

test("workspace search reaches Fusion across prices and separates connection IDs", () => {
  const rows = rankedModels(
    "openrouter",
    [
      { ...text, id: "openrouter/free", prompt: 0, completion: 0 },
      { ...text, id: "openrouter/fusion", prompt: 0, completion: 0 },
      { ...text, id: "vendor/audio-chat", input: ["text", "audio"] },
      { ...text, id: "not-chat", unsupportedApi: true },
    ],
    "analysis",
  );
  assert.deepEqual(
    searchModels(rows, "", "free").map((x) => x.model.id),
    ["openrouter/free"],
  );
  assert.equal(
    searchModels(rows, "fussion", "free")[0].price,
    "Belum diketahui",
  );
  assert.equal(searchModels(rows, "", "router").length, 2);
  assert.equal(searchModels(rows, "", "fit").length, 3);
  assert.notEqual(
    modelKey(text),
    modelKey({ ...text, route: "custom/conn_a" }),
  );
  assert.equal(
    describeModel(
      openCodeId,
      { ...text, route: "go/openai/v1", prompt: 0, completion: 0 },
      "analysis",
    ).price,
    "Belum diketahui",
  );
});

test("free audio chats precede paid specialists and account for audio separately", () => {
  const audio = {
    id: "lab/omni",
    input: ["text", "audio"],
    output: ["text"],
    prompt: 0,
    completion: 0,
    audioCharge: "zero",
  };
  const models = rankedModels(
    openCodeId,
    [
      { ...whisper, audioSecond: 0.01 },
      audio,
      { ...audio, id: "better", methods: ["structured_outputs"] },
    ],
    "transcription",
  );
  assert.deepEqual(
    models.map((row) => row.model.id),
    ["better", audio.id, whisper.id],
  );
  assert.equal(models[0].recommended, true);
  assert.equal(models[0].price, "Gratis");
  assert.equal(estimateCost(openCodeId, audio, "transcription", 10, 0, 0), 0);
  for (const [audioCharge, price] of [
    ["paid", "Berbayar"],
    ["unknown", "Belum diketahui"],
    [undefined, "Belum diketahui"],
  ]) {
    assert.equal(
      describeModel(openCodeId, { ...audio, audioCharge }, "transcription")
        .price,
      price,
    );
  }
  assert.equal(
    usesAudioChat(openCodeId, { ...audio, protocol: "messages" }),
    false,
  );
  assert.equal(
    usesAudioChat(openCodeId, { ...audio, output: ["transcription"] }),
    false,
  );
  assert.equal(usesAudioChat(openCodeId, { ...audio, input: ["text"] }), false);
  assert.equal(accessLabel("groq", whisper, "transcription"), "Kuota Gratis");
  assert.equal(
    accessLabel(
      openCodeId,
      { ...audio, route: "go/openai/v1" },
      "transcription",
    ),
    "Langganan",
  );
});
test("NIM and routed Nemotron Omni support audio without confusing other Nemotron IDs", () => {
  const id = "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning";
  assert.equal(usesAudioChat(nvidiaId, { id }), true);
  assert.equal(
    usesAudioChat(nvidiaId, { id: "nvidia/nemotron-3-nano" }),
    false,
  );
  const candidate = {
    id: id + ":free",
    input: ["text", "audio"],
    output: ["text"],
    prompt: 0,
    completion: 0,
  };
  const desc = describeModel("openrouter", candidate, "transcription");
  assert.equal(desc.price, "Gratis");
  assert.equal(desc.recommended, true);
  assert.equal(
    describeModel(
      "openrouter",
      { ...candidate, audioCharge: "paid" },
      "transcription",
    ).price,
    "Berbayar",
  );
});

test("specialized text endpoints aren't suggested for moment selection", () => {
  for (const id of [
    "nvidia/ising-calibration-1.5-31b",
    "nvidia/riva-translate-4b-instruct-v2",
    "nvidia/llama-3.1-nemotron-safety-guard-8b-v3",
    "scaledown/toolcall:free",
  ]) {
    assert.equal(
      describeModel(
        openCodeId,
        { ...text, id, prompt: 0, completion: 0 },
        "analysis",
      ).supported,
      false,
    );
  }
});
