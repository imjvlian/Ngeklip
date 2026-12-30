import { Platform } from "react-native";
import { hasVideoHeader } from "./mp4";
import { Directory, File, FileMode, Paths } from "expo-file-system";
import { launchImageLibraryAsync } from "expo-image-picker";
import { localSource } from "./clip";

export function imports() {
  return new Directory(Paths.document, "ngeklip-imports");
}

export function localFile(uri: string) {
  const key = localSource.parse(uri);
  return new File(imports(), key.slice("local:".length));
}

// Android thumbnail extraction treats encoded file URLs as literal paths.
export function playbackSource(uri: string) {
  const file = localFile(uri);
  return Platform.OS === "android" ? file.contentUri : file.uri;
}

export class GalleryError extends Error {}
export async function pickVideo(requiredEndMs?: number) {
  const result = await launchImageLibraryAsync({
    mediaTypes: ["videos"],
    allowsEditing: false,
    allowsMultipleSelection: false,
  });
  if (result.canceled) return;

  const asset = result.assets[0];
  const temporary = new File(asset.uri);
  const cache = Paths.cache.uri.replace(/\/+$/, "") + "/";

  if (!temporary.uri.startsWith(cache) || !temporary.exists)
    throw new GalleryError(
      "Salinan video tidak tersedia. Pilih ulang dari galeri.",
    );
  if (
    requiredEndMs !== undefined &&
    asset.duration &&
    asset.duration > 0 &&
    requiredEndMs > Math.ceil(asset.duration)
  ) {
    temporary.delete();
    throw new GalleryError(
      "Rentang melebihi durasi MP4 yang dipilih. Perpendek waktu akhir atau pilih file lengkap.",
    );
  }
  const size = temporary.size;
  if (size < 16)
    throw new GalleryError("Video kosong atau rusak. Pilih video lain.");
  const handle = temporary.open(FileMode.ReadOnly);
  try {
    if (!hasVideoHeader(await handle.readBytes(12), size))
      throw new GalleryError("Format video belum dikenali. Pilih video MP4.");
  } finally {
    handle.close();
  }
  const uri = localSource.parse(
    "local:" + Date.now() + "-" + Math.random().toString(36).slice(2) + ".mp4",
  );
  imports().create({ idempotent: true, intermediates: true });
  const file = localFile(uri);
  if (file.exists) throw new Error("Duplicate import");
  await temporary.move(file);
  return { uri, fileName: asset.fileName?.slice(0, 255) || "Video galeri" };
}
