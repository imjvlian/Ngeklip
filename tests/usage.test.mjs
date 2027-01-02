import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { build } from "../infra/aws/metrics/stack.mjs";
import { createCounters, validateCounts } from "../src/usage.ts";
test("Consent is independent, revocation clears counts, data stays bounded", () => {
  const c = createCounters();
  c.record("exportOk");
  c.record("exportFailed");
  assert.deepEqual(c.snapshot(), {});
  c.setConsent({ usageStats: true, errorStats: false });
  for (let i = 0; i < 110; i++) c.record("galleryOk");
  c.record("galleryFailed");
  c.record("unknown");
  assert.deepEqual(c.snapshot(), { galleryOk: 100 });
  c.setConsent({ usageStats: false, errorStats: true });
  c.record("localFailed");
  c.record("speechOk");
  assert.deepEqual(c.snapshot(), { localFailed: 1 });
  c.setConsent({ usageStats: false, errorStats: false });
  assert.deepEqual(c.snapshot(), {});
});
test("No resend on uncertain delivery, opt-out interrupts upload", async () => {
  const c = createCounters();
  c.setConsent({ usageStats: true, errorStats: true });
  c.record("localOk");
  let calls = 0;
  const pending = c.flush(async (counts, signal) => {
    calls++;
    await new Promise((resolve) => signal.addEventListener("abort", resolve));
    throw Error("offline");
  });
  c.record("localFailed");
  await c.flush(async () => {
    calls++;
  });
  c.setConsent({ usageStats: false, errorStats: true });
  await pending;
  assert.equal(calls, 1);
  assert.deepEqual(c.snapshot(), { localFailed: 1 });
});
test("Only bounded integer counters reach the database", async () => {
  const invalid = [
    {},
    null,
    [],
    { promo: true },
    { localOk: 1, url: "private" },
    { exportOk: "name" },
    { localFailed: 1.1 },
    { localOk: 101 },
    { localOk: 0 },
    { constructor: 1 },
  ];
  for (const input of invalid) assert.throws(() => validateCounts(input));
  const { Resources } = build();
  const writes = [];
  const api = {};
  runInNewContext(Resources.Aggregate.Properties.InlineCode, {
    exports: api,
    process: { env: { TABLE: "fixture" } },
    Buffer,
    require: () => ({
      DynamoDBClient: class {
        send(x) {
          writes.push(x.input);
        }
      },
      UpdateItemCommand: class {
        constructor(input) {
          this.input = input;
        }
      },
    }),
  });
  const post = (body) =>
    api.handler({
      body: JSON.stringify(body),
      headers: { "content-type": "application/json", "user-agent": "unused" },
      requestContext: { http: { method: "POST", sourceIp: "sensitive" } },
    });
  for (const input of invalid)
    assert.equal((await post(input)).statusCode, 400);
  assert.equal(
    (await post({ galleryOk: 2, analysisLimit: 1 })).statusCode,
    204,
  );
  assert.equal(writes.length, 1);
  assert.doesNotMatch(JSON.stringify(writes), /sensitive|unused/);
  assert.match(writes[0].UpdateExpression, /ADD #n0 :v0, #n1 :v1/);
  assert.deepEqual(Object.keys(writes[0].Key), ["day"]);
  assert.equal(
    Resources.WriteDaily.Properties.Policies[0].PolicyDocument.Statement[0]
      .Action,
    "dynamodb:UpdateItem",
  );
});

test("Dashboard groups only allowed totals by WIB and drops dates outside the range", async () => {
  const { summary } = await import("../infra/aws/metrics/summary.mjs");
  const now = Date.parse("2027-01-02T17:00:00Z");
  const rows = [
    {
      day: { S: "2027-01-03" },
      galleryOk: { N: "3" },
      analysisLimit: { N: "2" },
      email: { S: "ignore" },
    },
    {
      day: { S: "2027-01-02" },
      galleryOk: { N: "4" },
      analysisLimit: { N: "5" },
    },
    { day: { S: "2026-11-01" }, exportOk: { N: "80" } },
  ];
  const today = summary(rows, 1, now);
  assert.deepEqual(today.series, [
    { day: "2027-01-03", success: 3, errors: 2 },
  ]);
  const week = summary(rows, 7, now);
  assert.equal(week.series.length, 7);
  assert.deepEqual(
    week.totals.map((x) => x.count),
    [7, 7],
  );
  assert.doesNotMatch(JSON.stringify(week), /ignore|email/);
  assert.throws(() => summary(rows, 31, now));
});

test("Statistics remain off on new and existing installations", async () => {
  const { readPreferences } = await import("../src/preferences.ts");
  for (const raw of [
    null,
    '{"promo":true}',
    '{"usageStats":1,"errorStats":"true"}',
  ]) {
    const values = readPreferences(raw);
    assert.equal(values.usageStats, false);
    assert.equal(values.errorStats, false);
  }
});
