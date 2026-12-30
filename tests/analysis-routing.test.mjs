import test from "node:test";
import assert from "node:assert/strict";
import {
  alternatives,
  analysisRunner,
  modelHealth,
  recordResult,
} from "../src/analysis-routing.ts";
import { openCodeId } from "../src/ai-models.ts";
const free = (id) => ({
  id,
  input: ["text"],
  output: ["text"],
  prompt: 0,
  completion: 0,
});
const choice = (model, provider = "openrouter") => ({
  provider,
  model: model.id,
  freeOnly: true,
});
const busy = { status: "limited", limitKind: "upstream", retrySeconds: 60 };
test("fallback is restricted to the consented route, protocol, family and known zero price", () => {
  const a = free("meta-llama/llama-3:free"),
    b = free("meta-llama/llama-4:free"),
    c = free("google/gemma-3:free");
  const models = [
    a,
    b,
    c,
    free("openrouter/free"),
    { ...free("llama-7"), request: 1 },
    { ...free("llama-8"), prompt: undefined },
    { ...free("llama-9"), route: "custom/other" },
    { ...free("llama-10"), protocol: "messages" },
    { ...free("llama-11"), unverified: true },
    { ...free("llama-12"), output: ["image"] },
  ];
  assert.deepEqual(alternatives(choice(a), models, "family"), [b]);
  assert.deepEqual(alternatives(choice(a), models, "free"), [b, c]);
  assert.deepEqual(alternatives(choice(a), models, "off"), []);
  assert.deepEqual(
    alternatives({ ...choice(a), freeOnly: false }, models, "free"),
    [],
  );
  assert.deepEqual(alternatives(choice(a, "groq"), models, "free"), []);
  assert.deepEqual(
    alternatives(
      choice(a, openCodeId),
      [a, b, { ...c, paidText: true }],
      "free",
    ),
    [b],
  );
});
test("no retries on account limits, unknown errors or cancellation", async () => {
  const a = free("test/a"),
    b = free("test/b");
  for (const reply of [
    { status: "credit" },
    { status: "network" },
    { status: "limited" },
    ...["daily", "minute", "account"].map((limitKind) => ({
      status: "limited",
      limitKind,
    })),
  ]) {
    let n = 0;
    const run = analysisRunner(choice(a), a, [a, b], "free");
    await run(
      "id",
      "prompt",
      async () => {
        n++;
        return reply;
      },
      () => true,
      () => {},
    );
    assert.equal(n, 1);
  }
  let active = true,
    n = 0;
  const run = analysisRunner(choice(a), a, [a, b], "free");
  const { result } = await run(
    "id",
    "prompt",
    async () => {
      n++;
      active = false;
      return busy;
    },
    () => active,
    () => {},
  );
  assert.equal(n, 1);
  assert.equal(result.status, "cancelled");
});
test("cooldown skips a busy primary, prioritizes verified models and caps backups at two", async () => {
  const [a, ...others] = ["aa", "bb", "cc", "dd"].map((id) =>
    free("test/" + id),
  );
  recordResult("openrouter", a, busy);
  recordResult("openrouter", others[2], { status: "ok", byok: true });
  assert.equal(modelHealth("openrouter", others[2]).byok, true);
  assert.equal(modelHealth(openCodeId, a).cooling, false);
  const run = analysisRunner(choice(a), a, [a, ...others], "free");
  const calls = [];
  await run(
    "id",
    "text",
    async (spec) => {
      calls.push(JSON.parse(spec).model);
      return busy;
    },
    () => true,
    () => {},
  );
  assert.equal(calls.length, 2);
  assert.equal(calls[0], others[2].id);
  assert.ok(!calls.includes(a.id));
});
