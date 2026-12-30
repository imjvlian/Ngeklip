import test from "node:test";
import assert from "node:assert/strict";
import {
  alternatives,
  freeBackup,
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

test("consented cross-provider fallback revalidates prices and carries the selected model into later batches", async () => {
  const main = free("test/cross"),
    alt = free("test-free");
  const backup = freeBackup(openCodeId, [alt]);
  let loads = 0;
  const run = analysisRunner(choice(main), main, [main], "free", {
    choice: backup,
    load: async (p) => {
      loads++;
      assert.equal(p, openCodeId);
      return { status: "ok", models: [alt] };
    },
  });
  const calls = [];
  const call = async (raw) => {
    calls.push(JSON.parse(raw));
    return calls.length === 1 ? busy : { status: "ok" };
  };
  for (const p of ["p1", "p2"]) {
    const r = await run(
      "id",
      p,
      call,
      () => true,
      () => {},
    );
    assert.equal(r.provider, openCodeId);
  }
  assert.equal(loads, 1);
  assert.deepEqual(
    calls.map((c) => [c.provider, c.prompt]),
    [
      ["openrouter", "p1"],
      [openCodeId, "p1"],
      [openCodeId, "p2"],
    ],
  );
  assert.equal(
    calls[1].destination,
    "https://opencode.ai/inference/openai/v1/chat/completions",
  );
  assert.ok(calls.every((c) => c.freeOnly));
});
test("cross-provider permission is scoped to the chosen zero-price model and protocol", async () => {
  const primary = free("test/guard"),
    alt = free("backup-free");
  for (const [mode, models] of [
    ["free", [{ ...alt, prompt: 1 }]],
    ["free", [{ ...alt, protocol: "messages" }]],
    ["free", [free("different-free")]],
    ["family", [alt]],
    ["off", [alt]],
  ]) {
    let sent = 0,
      loads = 0;
    const run = analysisRunner(choice(primary), primary, [primary], mode, {
      choice: choice(alt, openCodeId),
      load: async () => {
        loads++;
        return { status: "ok", models };
      },
    });
    await run(
      "id",
      "text",
      async () => {
        sent++;
        return { status: "response" };
      },
      () => true,
      () => {},
    );
    assert.equal(sent, 1);
    assert.equal(loads, mode === "free" ? 1 : 0);
  }
});

test("unreadable reply switches to approved backup but cancellation during verification prevents disclosure", async () => {
  for (const abort of [true, false]) {
    const main = free("test/json"),
      other = free("format-free");
    let active = true;
    const run = analysisRunner(choice(main), main, [main], "free", {
      choice: choice(other, openCodeId),
      load: async () => {
        active = !abort;
        return { status: "ok", models: [other] };
      },
    });
    const providers = [];
    const result = await run(
      "id",
      "p",
      async (raw) => {
        const { provider } = JSON.parse(raw);
        providers.push(provider);
        return { status: provider === "openrouter" ? "response" : "ok" };
      },
      () => active,
      () => {},
    );
    assert.deepEqual(
      providers,
      abort ? ["openrouter"] : ["openrouter", openCodeId],
    );
    assert.equal(result.result.status, abort ? "cancelled" : "ok");
  }
});

test("invalid local indices retry on a free sibling before recording a success", async () => {
  const models = [
    free("nvidia/nemotron-3:free"),
    free("nvidia/nemotron-4:free"),
    free("other/gemma-3:free"),
  ];
  const run = analysisRunner(choice(models[0]), models[0], models, "family");
  const sent = [];
  const batch = { rows: [[0, 1000, "test"]], prompt: "sample" };
  const result = await run(
    "id",
    batch.prompt,
    async (raw) => {
      sent.push(JSON.parse(raw).model);
      return {
        status: "ok",
        rows: [
          {
            first: 0,
            last: sent.length === 1 ? 999 : 0,
            score: 89,
            hook: "A",
            reason: "B",
          },
        ],
      };
    },
    () => true,
    () => {},
    { batch, duration: 1000 },
  );
  assert.deepEqual(
    sent,
    models.slice(0, 2).map((m) => m.id),
  );
  assert.equal(result.items[0].end, 1000);
  assert.equal(modelHealth("openrouter", models[0]).verified, false);
});

test("a previously successful sibling stays selected across a resumed job and unreadable replies", async () => {
  const main = free("sticky/qwen-0"),
    alt = free("sticky/qwen-9"),
    other = free("sticky/qwen-1");
  const run = analysisRunner(
    choice(main),
    main,
    [main, other, alt],
    "family",
    undefined,
    choice(alt),
  );
  const calls = [];
  const send = async (raw) => {
    calls.push(JSON.parse(raw).model);
    return { status: calls.length === 2 ? "response" : "ok" };
  };
  for (const p of ["second", "third", "retry"])
    await run(
      "id",
      p,
      send,
      () => true,
      () => {},
    );
  assert.deepEqual(calls, [alt.id, alt.id, alt.id]);
});
test("resume checks the approved external tariff before using a successful backup", async () => {
  const primary = free("test/stick-external"),
    other = free("sticky-free");
  const pick = choice(other, openCodeId);
  for (const prompt of [0, 1]) {
    const run = analysisRunner(
      choice(primary),
      primary,
      [primary],
      "free",
      {
        choice: pick,
        load: async () => ({ status: "ok", models: [{ ...other, prompt }] }),
      },
      pick,
    );
    const out = await run(
      "id",
      "text",
      async () => ({ status: "ok" }),
      () => true,
      () => {},
    );
    assert.equal(out.provider, prompt === 0 ? openCodeId : "openrouter");
  }
});
