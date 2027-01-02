import { Directory, File, Paths } from "expo-file-system";
import { getDocumentAsync } from "expo-document-picker";
import { requireOptionalNativeModule } from "expo";
import Storage from "expo-sqlite/kv-store";
import { create } from "zustand";
import { audioFile } from "./audio-files";
import { defaults, type Track } from "./audio";
import { imageFile } from "./image-files";
import { imports } from "./gallery";
import {
  pictureAsset,
  shelfSchema,
  effects,
  makeSound,
  type SavedAsset,
  type PictureAsset,
  type Shelf,
} from "./creator-assets";

const native = requireOptionalNativeModule<{
  creatorImage?: (kind: string, value: string) => Promise<PictureAsset>;
}>("NativeVideo");
export const canCreate = !!native?.creatorImage;
const key = "creator-shelf-v1";
function load(): Shelf {
  try {
    return shelfSchema.parse(JSON.parse(Storage.getItemSync(key) ?? "{}"));
  } catch {
    return { files: [], stars: [] };
  }
}
const shelfDir = () => new Directory(Paths.document, "creator-library");
function savedFile(id: string) {
  return new File(shelfDir(), id.slice(6));
}
function uid() {
  return Date.now() + "-" + Math.random().toString(36).slice(2);
}
function save(shelf: Shelf) {
  const checked = shelfSchema.parse(shelf);
  Storage.setItemSync(key, JSON.stringify(checked));
  useShelf.setState(checked);
}
export const useShelf = create<Shelf>(() => load());
export function toggleStar(id: string) {
  const shelf = useShelf.getState();
  save({
    ...shelf,
    stars: shelf.stars.includes(id)
      ? shelf.stars.filter((v) => v !== id)
      : [id, ...shelf.stars],
  });
}
export async function storeAsset(asset: SavedAsset) {
  const source =
    asset.type === "picture"
      ? imageFile(asset.file.uri)
      : audioFile(asset.file.uri);
  shelfDir().create({ intermediates: true, idempotent: true });
  const destination = savedFile(asset.file.uri);
  if (destination.exists) throw Error("Sudah ada di pustaka.");
  try {
    await source.copy(destination);
    const shelf = useShelf.getState();
    save({ ...shelf, files: [asset, ...shelf.files] });
  } catch (e) {
    if (destination.exists) destination.delete();
    throw e;
  }
}
export function removeAsset(asset: SavedAsset) {
  const shelf = useShelf.getState();
  const id = asset.file.uri;
  const file = savedFile(id);
  if (file.exists) file.delete();
  save({
    files: shelf.files.filter((a) => a.file.uri !== id),
    stars: shelf.stars.filter((v) => v !== id),
  });
}
export function previewUri(asset: SavedAsset) {
  const file = savedFile(asset.file.uri);
  return file.uri;
}
// Every insertion gets an independent project copy. Removing a shelf item
// never deletes media in a saved project, undo state, or second audio track.
export async function clone<T extends PictureAsset | Track>(
  file: T,
): Promise<T> {
  const image = file.uri.startsWith("image:");
  const uri =
    (image ? "image:" : "audio:") +
    uid() +
    file.uri.slice(file.uri.lastIndexOf("."));
  imports().create({ intermediates: true, idempotent: true });
  const target = image ? imageFile(uri) : audioFile(uri);
  try {
    await savedFile(file.uri).copy(target);
    return { ...file, uri };
  } catch (e) {
    if (target.exists) target.delete();
    throw e;
  }
}
export async function generateSound(index: number, preview = false) {
  const name = preview ? "ngeklip-sfx-v1-" + index + ".wav" : uid() + ".wav";
  const uri = "audio:" + name;
  if (!preview) imports().create({ intermediates: true, idempotent: true });
  const target = preview ? new File(Paths.cache, name) : audioFile(uri);
  if (!target.exists) {
    target.create();
    try {
      await target.write(makeSound(index));
    } catch (e) {
      if (target.exists) target.delete();
      throw e;
    }
  }
  const track: Track = {
    ...defaults,
    name: effects[index].name,
    origin: "Ngeklip",
    uri,
    volume: 0.8,
    start: 0,
    duration: effects[index].ms,
    peaks: [],
  };
  return { track, preview: target.uri };
}
export async function stickerPreview(label: string) {
  if (!native?.creatorImage) return;
  const info = await native.creatorImage("sticker", label);
  if (info.uri.startsWith(Paths.cache.uri.replace(/\/+$/, "") + "/"))
    return new File(info.uri);
}

export async function renderAsset(
  kind: "gif" | "emoji" | "sticker" | "png",
  value = "",
): Promise<PictureAsset | undefined> {
  if (!native?.creatorImage) throw Error("Perbarui Ngeklip.");
  const root = Paths.cache.uri.replace(/\/+$/, "") + "/";
  let temp: File | undefined;
  let png: File | undefined;
  try {
    if (kind === "gif" && !value) {
      const result = await getDocumentAsync({
        type: "image/gif",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      temp = new File(result.assets[0].uri);
      if (!temp.uri.startsWith(root)) throw Error();
      value = temp.uri;
    }
    const info = await native.creatorImage(kind, value);
    png = new File(info.uri);
    if (!png.uri.startsWith(root)) throw Error();
    const item = pictureAsset.parse({
      ...info,
      uri: "image:" + uid() + ".png",
    });
    imports().create({ intermediates: true, idempotent: true });
    await png.move(imageFile(item.uri));
    return item;
  } finally {
    for (const f of [png, temp])
      if (f?.uri.startsWith(root) && f.exists) f.delete();
  }
}
