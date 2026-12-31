import { requireOptionalNativeModule } from "expo";
import type { SupabaseClient } from "@supabase/supabase-js";
import Storage from "expo-sqlite/kv-store";
import { create } from "zustand";
import { readCustom, customId, customProvider } from "./custom-ai";
import { nvidiaId, openCodeId } from "./ai-models";

type Packet = { slot: string; envelope: string };
type Row = Packet & { revision: string };
const native = requireOptionalNativeModule<{
  selectKeyAccount: (uid: string) => Promise<boolean>;
  restoreAccountKeys: (
    uid: string,
    password: string,
    rows: Row[],
  ) => Promise<string[]>;
  promptAccountKey: (
    uid: string,
    id: string,
    dark: boolean,
  ) => Promise<Packet | "cancelled" | "failed">;
  sealLocalKey: (uid: string, id: string) => Promise<Packet | null>;
  statuses: () => Promise<Record<string, string>>;
}>("AiCredentials");
const customStore = "ai-custom-providers-v1";
type State = {
  uid: string;
  phase: "local" | "loading" | "locked" | "offline" | "ready";
  ids: string[];
  saving: boolean;
};
export const useAccountKeys = create<State>(() => ({
  uid: "",
  phase: "local",
  ids: [],
  saving: false,
}));
let client: SupabaseClient | null = null;
let generation = 0;
let requested = 0;
let records = new Map<string, Row>();
let chain = Promise.resolve();
function serial<T>(fn: () => Promise<T>) {
  const result = chain.then(fn);
  chain = result.then(
    () => {},
    () => {},
  );
  return result;
}
function ensure(uid: string, epoch: number) {
  if (
    !uid ||
    epoch !== generation ||
    useAccountKeys.getState().uid !== uid ||
    !client ||
    !native?.restoreAccountKeys
  )
    throw new Error();
  return { db: client, vault: native };
}

function registerCustom(ids: string[]) {
  const list = readCustom(Storage.getItemSync(customStore));
  let added = false;
  for (const id of ids) {
    if (
      !id.startsWith("custom:") ||
      id === openCodeId ||
      id === nvidiaId ||
      list.some((item) => customId(item) === id)
    )
      continue;
    const base = id.slice(7);
    const host = new URL(base).hostname.slice(0, 32);
    let name = host;
    let index = 1;
    while (list.some((item) => item.name.toLowerCase() === name.toLowerCase()))
      name = host + " " + ++index;
    const item = customProvider.safeParse({ name, base });
    if (item.success) {
      list.push(item.data);
      added = true;
    }
  }
  if (added) Storage.setItemSync(customStore, JSON.stringify(list));
}

async function apply(uid: string, epoch: number, rows: Row[], password = "") {
  const { vault } = ensure(uid, epoch);
  const ids = await vault.restoreAccountKeys(uid, password, rows);
  ensure(uid, epoch);
  records = new Map(ids.map((id, i) => [id, rows[i]]));
  registerCustom(ids);
  useAccountKeys.setState({ ids, phase: "ready" });
}

// Only initial session, account changes and explicit sign-in unlock the vault.
// Token refreshes must not discard a usable session or start duplicate requests.
export function selectAccount(db: SupabaseClient, uid: string) {
  client = db;
  if (useAccountKeys.getState().uid === uid && generation) return;
  const epoch = ++generation;
  records.clear();
  useAccountKeys.setState({
    uid,
    ids: [],
    phase: uid ? "loading" : "local",
    saving: false,
  });
  // Change the native account before any queued network operation can resume.
  const selection = native?.selectKeyAccount?.(uid).catch(() => false);
  void serial(async () => {
    const hasKey = await selection;
    if (!uid || epoch !== generation) return;
    // Supabase can emit SIGNED_IN before INITIAL_SESSION during cold start.
    // Leave the auth callback before querying and let password login take priority.
    setTimeout(() => {
      if (epoch !== generation || requested === epoch) return;
      if (hasKey) void restoreKeys(uid);
      else useAccountKeys.setState({ phase: "locked" });
    }, 0);
  });
}

export function restoreKeys(uid: string, password = "") {
  const epoch = generation;
  if (uid === useAccountKeys.getState().uid) requested = epoch;
  return serial(async () => {
    if (epoch !== generation || !uid || uid !== useAccountKeys.getState().uid)
      return false;
    useAccountKeys.setState({ phase: "loading" });
    let phase: State["phase"] = "offline";
    try {
      const { db } = ensure(uid, epoch);
      const { data, error } = await db
        .from("account_keys")
        .select("slot,envelope,revision")
        .eq("owner_id", uid);
      if (error || !data) throw new Error();
      phase = "locked";
      await apply(uid, epoch, data, password);
      return true;
    } catch {
      if (epoch === generation) useAccountKeys.setState({ phase });
      return false;
    }
  });
}

export function editAccountKeys(
  uid: string,
  action: "import" | "remove" | "save",
  id = "",
  dark = false,
) {
  const epoch = generation;
  return serial(async () => {
    const { db, vault } = ensure(uid, epoch);
    if (useAccountKeys.getState().phase !== "ready") throw new Error();
    useAccountKeys.setState({ saving: true });
    const next = new Map(records);
    let count = 0;
    async function save(provider: string, packet: Packet) {
      ensure(uid, epoch);
      const previous = next.get(provider);
      if (previous && previous.slot !== packet.slot) throw new Error();
      const { data, error } = await db.rpc("save_account_key", {
        account_id: uid,
        key_slot: packet.slot,
        payload: packet.envelope,
        previous: previous?.revision ?? null,
      });
      if (error || typeof data !== "string") throw new Error();
      next.set(provider, { ...packet, revision: data });
      count++;
    }
    try {
      if (action === "remove") {
        const row = next.get(id);
        if (!row) throw new Error();
        const { error, data } = await db
          .from("account_keys")
          .delete()
          .eq("owner_id", uid)
          .eq("slot", row.slot)
          .eq("revision", row.revision)
          .select("slot");
        if (error || data?.length !== 1) throw new Error();
        next.delete(id);
        count++;
      } else if (action === "save") {
        const packet = await vault.promptAccountKey(uid, id, dark);
        if (packet === "cancelled") return 0;
        if (packet === "failed") throw new Error();
        await save(id, packet);
      } else {
        const ids = new Set([
          ...Object.keys(await vault.statuses()),
          openCodeId,
          nvidiaId,
          ...readCustom(Storage.getItemSync(customStore)).map(customId),
        ]);
        for (const provider of ids) {
          if (next.has(provider)) continue;
          ensure(uid, epoch);
          const packet = await vault.sealLocalKey(uid, provider);
          if (packet) await save(provider, packet);
        }
      }
      return count;
    } finally {
      try {
        if (count) await apply(uid, epoch, [...next.values()]);
      } finally {
        if (epoch === generation) useAccountKeys.setState({ saving: false });
      }
    }
  });
}
