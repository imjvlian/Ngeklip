import test from "node:test";
import assert from "node:assert/strict";
import { objectKey } from "../infra/aws/content/storage.mjs";
import {
  audit,
  cachedAudit,
  roleSafe,
  bucketSafe,
  alertsSafe,
} from "../infra/aws/content/audit.mjs";
test("Public and private prefixes only allow their expected objects", () => {
  const hash = "a".repeat(64);
  for (const scope of ["public", "private"]) {
    for (const key of [
      "catalog.json",
      "visual/" + hash + ".gif",
      "audio/" + hash + ".wav",
    ])
      assert.equal(objectKey(scope, key), scope + "/" + key);
    for (const key of [
      "../catalog.json",
      "public/config.json",
      "foo",
      "audio/../private/catalog.json",
    ])
      assert.throws(() => objectKey(scope, key));
  }
  const ticket = "tickets/" + hash.slice(0, 32) + ".json";
  assert.equal(objectKey("private", ticket), "private/" + ticket);
  assert.throws(() => objectKey("public", ticket));
  assert.throws(() => objectKey("private", "config.json"));
});
test("Only one distribution can read the public prefix, with HTTPS required", () => {
  const arn = "arn:aws:s3:::bucket";
  const allow = {
    Effect: "Allow",
    Action: "s3:GetObject",
    Principal: { Service: "cloudfront.amazonaws.com" },
    Resource: arn + "/public/*",
    Condition: { StringEquals: { "AWS:SourceArn": "cdn" } },
  };
  const deny = {
    Effect: "Deny",
    Action: "s3:*",
    Principal: "*",
    Resource: [arn, arn + "/*"],
    Condition: { Bool: { "aws:SecureTransport": "false" } },
  };
  const safe = (...Statement) =>
    bucketSafe(JSON.stringify({ Statement }), "bucket", "cdn");
  assert.ok(safe(allow, deny));
  assert.ok(!safe(allow));
  assert.ok(!safe(allow, deny, allow));
  assert.ok(!safe({ ...allow, Resource: arn + "/*" }, deny));
  assert.ok(!safe({ ...allow, Principal: "*" }, deny));
});
test("Metrics cannot have additional actions or other tables", () => {
  const rule = {
    Effect: "Allow",
    Action: ["dynamodb:UpdateItem"],
    Resource: "daily",
  };
  assert.ok(roleSafe({ Statement: rule }, "daily"));
  assert.ok(!roleSafe({ Statement: rule }, "other"));
  assert.ok(!roleSafe({ Statement: [rule, rule] }, "daily"));
  rule.Action.push("dynamodb:Scan");
  assert.ok(!roleSafe({ Statement: rule }, "daily"));
});
test("Both actual cost alerts are required", () => {
  const alerts = [1, 5].map((Threshold) => ({
    Threshold,
    NotificationType: "ACTUAL",
    ThresholdType: "ABSOLUTE_VALUE",
    ComparisonOperator: "GREATER_THAN",
  }));
  assert.ok(alertsSafe(alerts));
  alerts[1].NotificationType = "FORECASTED";
  assert.ok(!alertsSafe(alerts));
});
test("Incomplete AWS reads never pass or expose errors", async () => {
  const call = async (service, op) => {
    if (service === "sts") return { Account: "123456789012" };
    if (service === "cloudformation")
      return {
        StackResourceSummaries: [
          "Origin",
          "Access",
          "Delivery",
          "Daily",
          "WriteDaily",
          "MetricsApi",
          "Aggregate",
        ].map((id) => ({ LogicalResourceId: id, PhysicalResourceId: id })),
      };
    if (service === "budgets") return {};
    throw Error("Sensitive");
  };
  const rows = await audit(call);
  assert.equal(rows.length, 12);
  assert.ok(rows.every((r) => r.result === "unknown"));
  assert.doesNotMatch(JSON.stringify(rows), /Sensitive|123456789012/);
});
test("Share in-flight checks and retry failures without caching them", async () => {
  let count = 0,
    now = 1000;
  const get = cachedAudit(
    async () => {
      if (++count === 1) throw Error();
      return [];
    },
    () => now,
  );
  await assert.rejects(get());
  await Promise.all([get(), get()]);
  await get();
  assert.equal(count, 2);
  now += 60000;
  await get();
  assert.equal(count, 3);
});
