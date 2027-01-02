import type { SupabaseClient } from "@supabase/supabase-js";
import { create } from "zustand";
import {
  creatorSchema,
  profileError,
  type CreatorProfile,
} from "./creator-profile";
import { usePreferences } from "./preferences-store";

type State = {
  owner: string;
  data: CreatorProfile | null;
  loading: boolean;
  error: string;
};
const initial: State = { owner: "", data: null, loading: false, error: "" };
export const useCreator = create<State>(() => initial);
let current: SupabaseClient | null = null;
let revision = 0;
const columns = "display_name,username,bio,category";
export function selectCreator(client: SupabaseClient, owner: string) {
  if (owner === useCreator.getState().owner) return;
  current = client;
  revision++;

  useCreator.setState({ ...initial, owner, loading: !!owner });
  // Auth listeners must return before making authenticated queries.
  if (owner)
    setTimeout(() => {
      if (useCreator.getState().owner === owner) void loadCreator();
    }, 0);
}
export async function loadCreator() {
  const { owner } = useCreator.getState();
  if (!current || !owner) return;
  const client = current;
  const ticket = ++revision;
  useCreator.setState({ loading: true, error: "" });
  const read = () =>
    client
      .from("creator_profiles")
      .select(columns)
      .eq("owner_id", owner)
      .maybeSingle();
  try {
    const row = await read();
    if (ticket !== revision) return;
    if (row.error) throw row.error;
    const data = row.data ? creatorSchema.parse(row.data) : null;
    useCreator.setState({ loading: false, data, error: "" });
  } catch {
    if (ticket === revision)
      useCreator.setState({
        loading: false,
        error: "Profil belum bisa dimuat. Periksa koneksi dan coba lagi.",
      });
  }
}
export async function saveCreator(owner: string, profile: CreatorProfile) {
  const state = useCreator.getState();
  if (!current || !owner || state.owner !== owner || state.loading)
    return "Sesi berubah. Buka kembali profil.";
  const ticket = ++revision;
  useCreator.setState({ loading: true });
  try {
    const data = creatorSchema.parse(profile);
    const table = current.from("creator_profiles");
    const query = state.data
      ? table.update(data).eq("owner_id", owner)
      : table.insert({ owner_id: owner, ...data });
    const result = await query.select(columns).single();
    if (ticket !== revision) return "Sesi telah berubah.";
    if (result.error) return profileError(result.error);
    useCreator.setState({
      data: creatorSchema.parse(result.data),
      error: "",
      loading: false,
    });
    return "";
  } catch {
    return profileError(null);
  } finally {
    if (ticket === revision) useCreator.setState({ loading: false });
  }
}
export function useIdentity() {
  const local = usePreferences((s) => s.values);
  const { owner, data } = useCreator();
  return owner
    ? {
        displayName: data?.display_name ?? "Kreator Ngeklip",
        username: data?.username ?? "",
        bio: data?.bio ?? "",
        category: data?.category ?? "",
      }
    : {
        displayName: local.displayName,
        username: "",
        bio: local.bio,
        category: "",
      };
}
