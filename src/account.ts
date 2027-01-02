import "react-native-url-polyfill/auto";
import { createClient, processLock } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { selectCreator, loadCreator, useCreator } from "./creator-store";
import { selectAccount } from "./account-keys";
import { AppState } from "react-native";
import { create } from "zustand";
import { adPlan, type AdPlan } from "./ad-policy";
import { novaEnabled, novaRequest, novaSession } from "./nova";
import type { TransferPort } from "./key-transfer";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const account =
  url &&
  /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) &&
  key?.startsWith("sb_publishable_")
    ? createClient(url, key, {
        auth: {
          storage: {
            getItem: SecureStore.getItemAsync,
            setItem: SecureStore.setItemAsync,
            removeItem: SecureStore.deleteItemAsync,
          },
          flowType: "pkce",
          lock: processLock,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
        },
      })
    : null;

export const useAccount = create<{
  plan: AdPlan;
  user: { id: string; email: string } | null;
  ready: boolean;
}>(() => ({ user: null, ready: !account, plan: adPlan(!account, undefined) }));
if (account) {
  account.auth.onAuthStateChange((_, session) => {
    const u = session?.user;
    selectCreator(account, u?.email ? u.id : "");
    selectAccount(account, u?.email ? u.id : "");
    useAccount.setState({
      plan: novaEnabled
        ? u?.email && useAccount.getState().user?.id === u.id
          ? useAccount.getState().plan
          : "clipper"
        : adPlan(true, u?.app_metadata?.plan),
      user: u?.email ? { id: u.id, email: u.email } : null,
      ready: true,
    });
    novaSession(
      u?.email
        ? {
            uid: u.id,
            bearer: async () => {
              const { data } = await account.auth.getSession();
              if (data.session?.user.id !== u.id) throw Error();
              return data.session.access_token;
            },
            apply: (active) =>
              useAccount.setState({ plan: active ? "nova" : "clipper" }),
          }
        : undefined,
    );
  });
  AppState.addEventListener("change", (state) => {
    if (state === "active") void account.auth.startAutoRefresh();
    else void account.auth.stopAutoRefresh();
    if (
      state === "active" &&
      useCreator.getState().owner &&
      !useCreator.getState().loading
    )
      void loadCreator();
    if (state === "active") void novaRequest("restore", true);
  });
}
export function transferPort(uid: string): TransferPort {
  if (!account) throw new Error();
  const db = account;
  return {
    current: () => useAccount.getState().user?.id === uid,
    async verified() {
      const { data, error } = await db.auth.getUser();
      return !error && data.user?.id === uid && !!data.user.email_confirmed_at;
    },
    async send(payload) {
      const { data, error } = await db.rpc("start_key_transfer", { payload });
      if (error || typeof data !== "string") throw new Error();
      return data;
    },
    async read() {
      const { data, error } = await db
        .from("key_transfers")
        .select("transfer_id,envelope")
        .eq("owner_id", uid)
        .maybeSingle();
      if (error) throw new Error();
      return data;
    },
    async erase(ticket) {
      const { error } = await db
        .from("key_transfers")
        .delete()
        .eq("owner_id", uid)
        .eq("transfer_id", ticket);
      return !error;
    },
  };
}
