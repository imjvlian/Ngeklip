import { test } from "node:test";
import assert from "node:assert/strict";
import {
  coverTimes,
  createCoverQueue,
  orphanCover,
} from "../src/cover-queue.ts";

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

test("skip stale jobs after rapid scrolling but retain work for visible duplicates", async () => {
  const queue = createCoverQueue(),
    seen = [];
  let visible = true;
  const tasks = Array.from({ length: 300 }, (_, n) =>
    queue(
      String(n),
      async () => {
        seen.push(n);
      },
      () => visible || n >= 296,
    ),
  );
  const duplicate = queue(
    "20",
    async () => assert.fail(),
    () => true,
  );
  visible = false;
  await Promise.all([...tasks, duplicate]);
  assert.deepEqual(seen, [20, 296, 297, 298, 299]);
  await queue("0", async () => {
    seen.push(0);
  });
  assert.equal(seen.at(-1), 0);
});
test("sweep only removes generated JPEGs missing their exact source", () => {
  const files = new Set(["mine.mp4", "my_logo.png", "other.mp4.jpg"]);
  assert.ok(orphanCover("yt-1_2.mp4.jpg", files));
  for (const name of [
    "mine.mp4.jpg",
    "mine.mp4",
    "my_logo.png",
    "photo.jpg",
    "../other.mp4.jpg",
    "two.mp4.jpg.tmp",
  ])
    assert.equal(orphanCover(name, files), false);
});
