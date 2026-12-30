import test from "node:test";
import assert from "node:assert/strict";
import { orderedMoments } from "../src/moment-order.ts";
test("search and sort retain the original indices for preview and import", () => {
  const items = [
    { hook: "Kartu", reason: "Reaksi lucu", start: 4000, end: 6000, score: 85 },
    {
      hook: "Koleksi",
      reason: "Kartu langka",
      start: 1000,
      end: 2000,
      score: 91,
    },
    { hook: "Bonus", reason: "Cerita", start: 2000, end: 5500, score: 75 },
  ];
  const ids = (order, q = "") =>
    orderedMoments(items, [2], order, q).map((r) => r.i);
  assert.deepEqual(ids("score"), [1, 0, 2]);
  assert.deepEqual(ids("time"), [1, 2, 0]);
  assert.deepEqual(ids("duration"), [2, 0, 1]);
  assert.deepEqual(ids("selected"), [2, 1, 0]);
  assert.deepEqual(ids("time", "KARTU lucu"), [0]);
  assert.deepEqual(ids("time", "belum ada"), []);
});
