import { test } from "node:test";
import assert from "node:assert/strict";
import { coverTimes, createCoverQueue } from "../src/cover-queue.ts";

test("Android thumbnail timestamps are lists in seconds within the source duration", () => {
  assert.deepEqual(coverTimes(10000), [1]);
  assert.deepEqual(coverTimes(500), [0.25]);
  assert.deepEqual(coverTimes(1), [0.0005]);
});
test("duplicate gallery cards share one thumbnail and other videos wait", async () => {
  const queue = createCoverQueue();
  const events = [];
  const first = queue("a", async () => {
    events.push("start");
    await Promise.resolve();
    events.push("finish");
  });
  const duplicate = queue("a", async () => events.push("duplicate"));
  const next = queue("b", async () => events.push("next"));
  assert.equal(first, duplicate);
  await Promise.all([first, duplicate, next]);
  assert.deepEqual(events, ["start", "finish", "next"]);
});
test("failure releases the thumbnail queue and permits a later retry", async () => {
  const queue = createCoverQueue();
  const bad = queue("a", async () => {
    throw new Error("unavailable");
  });
  const next = queue("b", async () => {});
  await assert.rejects(bad, /unavailable/);
  await next;
  let restored = false;
  await queue("a", async () => {
    restored = true;
  });
  assert.ok(restored);
});
