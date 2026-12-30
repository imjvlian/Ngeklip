import test from "node:test";
import assert from "node:assert/strict";
import { customId, customProvider, readCustom } from "../src/custom-ai.ts";
const item = { name: "Layanan 1", base: "https://api.example.com/v1" };
test("normalize provider names and endpoints without changing case-sensitive paths", () => {
  assert.deepEqual(
    customProvider.parse({
      name: " Layanan 1 ",
      base: "HTTPS://API.EXAMPLE.COM/v1/",
    }),
    item,
  );
  assert.equal(customId(item), "custom:https://api.example.com/v1");
  assert.notEqual(
    customId(item),
    customId({ ...item, base: item.base + "/Other" }),
  );
  assert.deepEqual(readCustom(JSON.stringify([item])), [item]);
  assert.deepEqual(readCustom(null), []);
});
test("registration metadata excludes secret fields and URL credentials", () => {
  for (const patch of [
    { apiKey: "dummy" },
    { name: " " },
    { base: "http://example.com/v1" },
    { base: item.base + "?key=dummy" },
    { base: item.base + "#part" },
    { base: "https://user:pass@example.com" },
  ]) {
    assert.throws(() => readCustom(JSON.stringify([{ ...item, ...patch }])));
  }
});
