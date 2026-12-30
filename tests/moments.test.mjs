import {
  highlightWindows,
  shortlistBatches,
} from "../src/highlight-windows.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analysisSchema,
  decodeMoments,
  momentBatches,
  momentCost,
  momentDestination,
  rankMoments,
} from "../src/moments.ts";
import { transcriptSchema } from "../src/transcript.ts";
const rows = [
  [0, 1100, "Senja."],
  [2200, 4000, "Sampai jumpa!"],
];
const [batch] = momentBatches(rows, 30, 3);
const raw = {
  first: 1,
  last: 1,
  score: 92,
  hook: "Senja",
  reason: "Penutup kuat.",
};
const item = decodeMoments(batch, [raw], 4000)[0];
test("routes model choices to the reviewed text endpoint", () => {
  const url = (provider, model = "text") =>
    momentDestination({ provider, model });
  assert.equal(url("gemini", "../other"), "");
  assert.equal(
    url("openrouter"),
    "https://openrouter.ai/api/v1/chat/completions",
  );
  assert.equal(
    url("custom:https://opencode.ai/inference/openai/v1"),
    "https://opencode.ai/inference/openai/v1/chat/completions",
  );
  assert.equal(url("unknown"), "");
});
test("times come from transcript, never the model", () => {
  assert.deepEqual([item.start, item.end], [2200, 4000]);
  assert.deepEqual(
    decodeMoments(batch, [{ ...raw, start: -50, end: 9999 }], 4000),
    [item],
  );
  for (const patch of [
    { first: 0.5 },
    { first: -1 },
    { last: 2 },
    { last: 0 },
    { hook: " " },
    { score: 101 },
    { reason: "x".repeat(241) },
  ]) {
    assert.throws(() => decodeMoments(batch, [{ ...raw, ...patch }], 4000));
  }
  assert.throws(() => decodeMoments(batch, [raw], 3999));
});
test("chunking covers original phrases and keeps absolute output times", () => {
  const data = Array.from({ length: 900 }, (_, i) => [
    i * 200,
    i * 200 + 199,
    "🌇".repeat(42),
  ]);
  const batches = momentBatches(data, 15, 1);
  assert.ok(batches.length > 1);
  assert.deepEqual(
    batches.flatMap((b) => b.rows),
    data,
  );
  for (const b of batches) {
    assert.ok(b.prompt.length <= 7550);
    assert.equal(
      decodeMoments(b, [{ ...raw, first: 0, last: 0 }], 180000)[0].start,
      b.rows[0][0],
    );
  }
  const model = { id: "text", input: ["text"], output: ["text"] };
  assert.equal(momentCost("openrouter", model, batches), null);
  assert.equal(
    momentCost(
      "openrouter",
      { ...model, prompt: 0, completion: 0, request: 1 },
      batches,
    ),
    batches.length,
  );
});
test("rank unique recommendations across batches before applying limit", () => {
  const lower = { ...item, score: 88, start: 2000 };
  const first = { ...item, start: 0, end: 1100, score: 80 };
  assert.deepEqual(rankMoments([lower, first, item], 3), [item, first]);
  assert.deepEqual(rankMoments([lower, first, item], 1), [item]);
});
test("persist review state with model and validate source boundaries", () => {
  const source = {
    provider: "groq",
    model: "whisper",
    duration: 4000,
    cues: rows,
    timeline: "timeline",
  };
  const analysis = analysisSchema.parse({
    provider: "openrouter",
    model: "text",
    target: 30,
    limit: 1,
    items: [{ ...item, saved: true }],
  });
  assert.equal(
    transcriptSchema.parse({ ...source, analysis }).analysis.items[0].saved,
    true,
  );
  assert.equal(
    transcriptSchema.safeParse({
      ...source,
      analysis: { ...analysis, items: [{ ...item, start: 1600 }] },
    }).success,
    false,
  );
  assert.equal(transcriptSchema.safeParse(source).success, true);
});

test("workspace routes stay on their provider and support Fusion", () => {
  const provider = "custom:https://opencode.ai/inference/openai/v1";
  assert.equal(
    momentDestination({ provider: "openrouter", model: "openrouter/fusion" }),
    "https://openrouter.ai/api/v1/responses",
  );
  assert.equal(
    momentDestination({
      provider,
      model: "c",
      protocol: "messages",
      route: "custom/conn_x",
    }),
    "https://opencode.ai/inference/custom/conn_x/messages",
  );
  assert.equal(
    momentDestination({ provider, model: "g", protocol: "generate-content" }),
    "https://opencode.ai/inference/google/v1beta/models/g:generateContent",
  );
  assert.equal(
    momentDestination({ provider, model: "m", route: "custom/conn_a/../b" }),
    "",
  );
});

test("auto prompts bound local IDs and encode the optional topic as data", () => {
  const [group] = momentBatches(rows, 0, 0, [], 'kartu "langka"\nbaru');
  assert.match(group.prompt, /natural duration/);
  assert.match(group.prompt, /up to 3 per batch/);
  assert.ok(group.prompt.includes(JSON.stringify('kartu "langka"\nbaru')));
  assert.match(group.prompt, /Valid IDs: 0 through 1/);
});
test("valid moments survive an invalid sibling without accepting arbitrary timestamps", () => {
  assert.deepEqual(
    decodeMoments(
      batch,
      [{ ...raw, last: 200 }, { ...raw, score: 104 }, raw],
      4000,
    ),
    [item],
  );
  assert.deepEqual(decodeMoments(batch, [], 4000), []);
  assert.throws(() => decodeMoments(batch, Array(11).fill(raw), 4000));
});

test("shortlist keeps the requested topic, excludes gaps and never joins separate clips", () => {
  const cues = Array.from({ length: 1800 }, (_, i) => [
    i * 3000,
    i * 3000 + 2999,
    i === 723 ? "kejutan" : "Percakapan.",
  ]);
  const rows = highlightWindows(cues, 30, [], "kejutan");
  assert.ok(rows.some((x) => x[2].includes("kejutan")));
  assert.ok(rows.at(-1)[0] > 3600000);
  assert.ok(rows.every((x, i) => !i || x[0] >= rows[i - 1][1]));
  const [b] = shortlistBatches(cues, 30, 0, [], "kejutan");
  assert.throws(() =>
    decodeMoments(b, [{ ...raw, first: 0, last: 1 }], 5400000),
  );
  assert.equal(
    decodeMoments(b, [{ ...raw, first: 0, last: 0 }], 5400000)[0].start,
    b.rows[0][0],
  );
  const sparse = [
    [0, 17000, "A."],
    [40000, 60000, "B."],
  ];
  assert.deepEqual(highlightWindows(sparse, 30, [], ""), sparse);
});
