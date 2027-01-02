import test from "node:test";
import assert from "node:assert/strict";
import { createWorkQueue } from "../src/work-queue.ts";
const yes = () => true;

test("heavy jobs start in order and a repeated release never releases the next owner", async () => {
  const q = createWorkQueue(async () => false, 5);
  const changes = [];
  const unsub = q.subscribe(() => changes.push(q.busy()));
  const a = await q.acquire(yes);
  let waits = 0;
  const b = q.acquire(yes, () => waits++);
  let started = false;
  const c = q.acquire(yes).then((release) => {
    started = true;
    return release;
  });
  assert.ok(q.busy());
  a();
  const finish = await b;
  a();
  await Promise.resolve();
  assert.equal(started, false);
  assert.equal(waits, 1);
  finish();
  (await c)();
  assert.equal(q.busy(), false);
  unsub();
  assert.equal(changes[0], true);
  assert.equal(changes.at(-1), false);
});

test("cancelled waiting work resolves even if active work is still running", async () => {
  const q = createWorkQueue(async () => false, 2);
  const release = await q.acquire(yes);
  let active = true;
  const cancelled = q.acquire(() => active);
  active = false;
  assert.equal(await cancelled, undefined);
  assert.equal(q.busy(), true);
  release();
  assert.equal(q.busy(), false);
});

test("a native render surviving restart blocks the queue and reports waiting only once", async () => {
  let polls = 0,
    waits = 0;
  const q = createWorkQueue(async () => ++polls < 4, 2);
  const release = await q.acquire(yes, () => waits++);
  assert.equal(polls, 4);
  assert.equal(waits, 1);
  release();
});

test("an unavailable status fails closed and later tasks can still acquire", async () => {
  let first = true;
  const q = createWorkQueue(async () => {
    if (first) {
      first = false;
      throw Error("unavailable");
    }
    return false;
  }, 2);
  const failed = q.acquire(yes);
  const next = q.acquire(yes);
  await assert.rejects(failed, /unavailable/);
  (await next)();
  assert.equal(q.busy(), false);
});

test("cancellation while checking native status does not start work", async () => {
  let active = true;
  const q = createWorkQueue(async () => false);
  const task = q.acquire(() => active);
  active = false;
  assert.equal(await task, undefined);
  assert.equal(q.busy(), false);
});
