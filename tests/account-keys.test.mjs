import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const mock = (code) => ({
  shortCircuit: true,
  url: "data:text/javascript," + encodeURIComponent(code),
});
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "expo")
      return mock(
        "export const requireOptionalNativeModule=()=>globalThis.fakeVault",
      );
    if (specifier === "expo-sqlite/kv-store")
      return mock("export default {getItemSync:()=>null}");
    if (specifier === "./ai-models" || specifier === "./custom-ai")
      return next(specifier + ".ts", context);
    return next(specifier, context);
  },
});
const rows = new Map();
const packet = (id) => ({ slot: id, envelope: "sealed-" + id });
let prompts = 0;
globalThis.fakeVault = {
  async selectKeyAccount(uid) {
    return uid === "saved-session";
  },
  async restoreAccountKeys(uid, password, list) {
    if (password === "wrong") throw Error("locked");
    return list.map((row) => row.slot);
  },
  async promptAccountKey(uid, id) {
    prompts++;
    return packet(id);
  },
  async statuses() {
    return { openrouter: "saved", groq: "saved" };
  },
  async sealLocalKey(uid, id) {
    return ["groq", "openrouter"].includes(id) ? packet(id) : null;
  },
};
const api = await import("../src/account-keys.ts");
hooks.deregister();
delete globalThis.fakeVault;
const db = {
  from() {
    return {
      select: () => ({ eq: async () => ({ data: [...rows.values()] }) }),
    };
  },
  async rpc(name, params) {
    assert.equal(name, "save_account_key");
    assert.equal(params.account_id, "user");
    assert.equal(params.payload, "sealed-" + params.key_slot);
    const old = rows.get(params.key_slot);
    assert.equal(params.previous, old?.revision ?? null);
    const revision = "version-" + rows.size;
    rows.set(params.key_slot, { ...packet(params.key_slot), revision });
    return { data: revision };
  },
};

test("restore, add and bulk import preserve existing provider and never auto-upload local keys", async () => {
  rows.set("groq", { ...packet("groq"), revision: "existing" });
  api.selectAccount(db, "user");
  assert.equal(await api.restoreKeys("user", "password"), true);
  assert.deepEqual(api.useAccountKeys.getState().ids, ["groq"]);
  assert.equal(await api.editAccountKeys("user", "import"), 1);
  assert.equal(await api.editAccountKeys("user", "import"), 0);
  assert.equal(rows.get("groq").revision, "existing");
  assert.equal(await api.editAccountKeys("user", "save", "openai"), 1);
  assert.equal(prompts, 1);
  api.selectAccount(db, "");
  assert.deepEqual(api.useAccountKeys.getState().ids, []);
  await assert.rejects(api.editAccountKeys("user", "save", "groq"));
  assert.equal(prompts, 1);
  api.selectAccount(db, "user");
  assert.equal(await api.restoreKeys("user", "password"), true);
  assert.deepEqual(api.useAccountKeys.getState().ids, [
    "groq",
    "openrouter",
    "openai",
  ]);
  assert.equal(await api.restoreKeys("user", "wrong"), false);
  assert.equal(api.useAccountKeys.getState().phase, "locked");
  await assert.rejects(api.editAccountKeys("user", "import"));
});
test("queued restore cannot repopulate account after logout", async () => {
  api.selectAccount(db, "user");
  const pending = api.restoreKeys("user", "password");
  api.selectAccount(db, "");
  assert.equal(await pending, false);
  assert.equal(api.useAccountKeys.getState().phase, "local");
  assert.deepEqual(api.useAccountKeys.getState().ids, []);
});

test("cold-start session without a device key reaches verification instead of waiting for another auth event", async () => {
  api.selectAccount(db, "old-session");
  api.selectAccount(db, "old-session");
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(api.useAccountKeys.getState().phase, "locked");
  assert.equal(await api.restoreKeys("old-session", "password"), true);
  assert.equal(api.useAccountKeys.getState().phase, "ready");
  api.selectAccount(db, "");
});

test("returning sessions restore automatically and do not re-fetch on token refresh", async () => {
  let reads = 0;
  const sessionDb = {
    from: () => ({
      select: () => ({
        eq: async (field, uid) => {
          assert.equal(uid, "saved-session");
          ++reads;
          return { data: [{ ...packet("groq"), revision: "test" }] };
        },
      }),
    }),
  };
  api.selectAccount(sessionDb, "saved-session");
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(api.useAccountKeys.getState().phase, "ready");
  assert.deepEqual(api.useAccountKeys.getState().ids, ["groq"]);
  api.selectAccount(sessionDb, "saved-session");
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(reads, 1);
  api.selectAccount(sessionDb, "");
});
