import Storage from "expo-sqlite/kv-store";
import { fetch } from "expo/fetch";
import { create } from "zustand";
import { defaults, readConfig, type ContentConfig } from "./content-config";

export const contentRoot = "https://dpd2xkfqsdzq0.cloudfront.net/public/";
const key = "content-v1-" + contentRoot;
function cached() {
  try {
    return readConfig(Storage.getItemSync(key) ?? "");
  } catch {
    return undefined;
  }
}
let current = cached();
export const useContent = create<ContentConfig>(() => current ?? defaults);
let checkedAt = 0;
export async function refreshContent() {
  if (Date.now() - checkedAt < 300000) return;
  checkedAt = Date.now();
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 5000);
  try {
    const response = await fetch(contentRoot + "config.json", {
      signal: abort.signal,
      redirect: "error",
    });
    if (
      response.status !== 200 ||
      response.redirected ||
      Number(response.headers.get("content-length")) > 4096
    )
      return;
    const reader = response.body?.getReader();
    if (!reader) return;
    const bytes = new Uint8Array(4096);
    let offset = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value.length + offset > bytes.length) return;
        bytes.set(value, offset);
        offset += value.length;
      }
    } finally {
      await reader.cancel().catch(() => {});
    }
    const raw = new TextDecoder().decode(bytes.subarray(0, offset));
    const config = readConfig(raw, current);
    if (config.revision === current?.revision) return;
    current = config;
    useContent.setState(config);
    Storage.setItemSync(key, raw);
  } catch {
    /* Offline: keep last known settings. */
  } finally {
    clearTimeout(timer);
  }
}
