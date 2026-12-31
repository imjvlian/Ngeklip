import { test } from "node:test";
import assert from "node:assert/strict";
import { transfer } from "../src/key-transfer.ts";

function fixture(overrides = {}) {
  const events = [];
  const port = {
    verified: async () => true,
    current: () => true,
    send: async (payload) => {
      events.push(payload);
      return "ticket";
    },
    read: async () => {
      events.push("read");
      return { transfer_id: "ticket", envelope: "sealed" };
    },
    erase: async (id) => {
      events.push("erase:" + id);
      return true;
    },
    ...overrides,
  };
  const native = {
    sealTransfer: async () => "sealed",
    displayTransfer: async () => {
      events.push("display");
      return true;
    },
    enterTransfer: async () => {
      events.push("code");
      return "ready";
    },
    receiveTransfer: async (...args) => {
      events.push(args);
      return true;
    },
    clearTransferCode: async () => events.push("clear"),
    ...overrides,
  };
  return {
    events,
    run: (send = false) =>
      transfer(native, port, "account", "provider", true, send),
  };
}
test("upload succeeds before code display", async () => {
  const { run, events } = fixture();
  await run(true);
  assert.deepEqual(events, ["sealed", "display", "clear"]);
});
test("interrupted sender revokes its own ticket", async () => {
  const { run, events } = fixture({ displayTransfer: async () => false });
  await run(true);
  assert.deepEqual(events, ["sealed", "erase:ticket", "clear"]);
});
test("read after code then remove exact ticket after local save", async () => {
  const { run, events } = fixture();
  await run();
  assert.deepEqual(events, [
    "code",
    "read",
    ["provider", "account", "sealed"],
    "erase:ticket",
    "clear",
  ]);
});
test("wrong code and expired transfers never delete", async () => {
  for (const overrides of [
    { receiveTransfer: async () => false },
    { read: async () => null },
  ]) {
    const { run, events } = fixture(overrides);
    assert.ok(await run());
    assert.equal(
      events.some((e) => String(e).startsWith("erase")),
      false,
    );
    assert.equal(events.at(-1), "clear");
  }
});
test("session switch after read blocks decryption", async () => {
  let valid = true;
  const { run, events } = fixture({
    current: () => valid,
    read: async () => {
      valid = false;
      return { transfer_id: "ticket", envelope: "sealed" };
    },
  });
  assert.match(await run(), /Sesi/);
  assert.deepEqual(events, ["code", "clear"]);
});
test("failed upload never displays code or raw errors", async () => {
  const { run, events } = fixture({
    send: async () => {
      throw Error("private");
    },
  });
  assert.doesNotMatch(await run(true), /private/);
  assert.deepEqual(events, ["clear"]);
});
test("cleanup failure still reports successful local save", async () => {
  const { run } = fixture({ erase: async () => false });
  assert.match(await run(), /tersimpan.*belum terkonfirmasi/);
});
