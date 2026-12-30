import { Directory, File, Paths } from "expo-file-system";
import { launchImageLibraryAsync } from "expo-image-picker";
import { localSource } from "./clip";

export function imports() {
  return new Directory(Paths.document, "ngeklip-imports");
}

export function localFile(uri: string) {
  const key = localSource.parse(uri);
  return new File(imports(), key.slice("local:".length));
}

export async function pickVideo() {
  const result = await launchImageLibraryAsync({
    mediaTypes: ["videos"],
    allowsEditing: false,
    allowsMultipleSelection: false,
  });
  if (result.canceled) return;

  const asset = result.assets[0];
  const temporary = new File(asset.uri);
  const cache = Paths.cache.uri.replace(/\/+$/, "") + "/";
  if (!temporary.uri.startsWith(cache) || !temporary.exists || !temporary.size)
    throw new Error("Invalid picker cache file");

  const uri = localSource.parse("local:" + temporary.name);
  imports().create({ idempotent: true, intermediates: true });
  const file = localFile(uri);
  if (file.exists) throw new Error("Duplicate import");
  await temporary.move(file);
  return { uri, fileName: asset.fileName?.slice(0, 255) || "Video galeri" };
}
