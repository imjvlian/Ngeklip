import { fetch } from "expo/fetch";
import Storage from "expo-sqlite/kv-store";
import { File } from "expo-file-system";
import { requireOptionalNativeModule } from "expo";
import {
  parseCatalog,
  stillListed,
  nextCatalog,
  catalogRoot,
  assetInfo,
  type CatalogItem,
} from "./audio-catalog";
import { defaults, type Track } from "./audio";
import { audioFile } from "./audio-files";
import { imports } from "./gallery";

const native = requireOptionalNativeModule<{
  catalogAudio?: (root: string, sha: string, size: number) => Promise<string>;
}>("NativeVideo");
export const root = catalogRoot(process.env.EXPO_PUBLIC_NGEKLIP_CATALOG);
const key = "audio-catalog-v1-" + root;
export function cachedCatalog() {
  try {
    return parseCatalog(Storage.getItemSync(key) ?? "");
  } catch {
    return undefined;
  }
}
export async function refreshCatalog(signal: AbortSignal) {
  if (!root) throw Error("Katalog belum dihubungkan.");
  const response = await fetch(root + "catalog.json?check=" + Date.now(), {
    signal,
    redirect: "error",
    headers: { "Cache-Control": "no-cache" },
  });
  if (
    response.status !== 200 ||
    response.redirected ||
    Number(response.headers.get("content-length")) > 262144
  )
    throw Error("Katalog tidak tersedia.");
  const reader = response.body?.getReader();
  if (!reader) throw Error("Data kosong.");
  const bytes = new Uint8Array(262144);
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (size + value.byteLength > bytes.length)
        throw Error("Katalog terlalu besar.");
      bytes.set(value, size);
      size += value.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const raw = new TextDecoder().decode(bytes.subarray(0, size));
  const result = nextCatalog(raw, cachedCatalog());
  if (signal.aborted) throw Error("Dibatalkan");
  Storage.setItemSync(key, raw);
  return result;
}
export async function previewAudio(item: CatalogItem) {
  if (!stillListed(item, cachedCatalog()))
    throw Error("Audio sudah ditarik dari katalog.");
  if (!root || !native?.catalogAudio) throw Error("Katalog tidak tersedia.");
  return native.catalogAudio(root, item.sha256, item.bytes);
}
export async function insertAudio(
  item: CatalogItem,
  signal: AbortSignal,
): Promise<Track> {
  const file = new File(await previewAudio(item));
  if (signal.aborted) throw Error("Dibatalkan");
  const uri =
    "audio:" + Date.now() + "-" + Math.random().toString(36).slice(2) + ".wav";
  imports().create({ intermediates: true, idempotent: true });
  const target = audioFile(uri);
  if (target.exists) throw Error("Nama berkas sama.");
  try {
    await file.copy(target);
    if (
      signal.aborted ||
      target.size !== item.bytes ||
      !stillListed(item, cachedCatalog())
    )
      throw Error("Unduhan belum lengkap.");
    return {
      ...defaults,
      volume: 0.7,
      name: item.name,
      uri,
      origin: "Ngeklip",
      catalog: { ...assetInfo.strip().parse(item), sha256: item.sha256 },
      duration: item.duration,
      start: 0,
      peaks: [],
    };
  } catch (e) {
    if (target.exists) target.delete();
    throw e;
  }
}
