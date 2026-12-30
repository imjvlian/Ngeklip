import { audioTracks } from "./audio";
import { imageFile } from "./image-files";
import { deleteAudio } from "./audio-files";
import type { SQLiteDatabase } from "expo-sqlite";
import { localSource, type ProjectDocument } from "./clip";
import { findSource } from "./database/projects";
import { coverFile } from "./covers";
import { localFile } from "./gallery";
export function projectAssets(doc: ProjectDocument) {
  return [
    doc.uri,
    ...(doc.images ?? []).map((p) => p.uri),
    ...audioTracks(doc.audio).map((t) => t.uri),
    ...(doc.clips ?? []).map((c) => c.uri),
    ...(doc.pip ?? []).map((c) => c.uri),
  ].filter(
    (uri) =>
      uri.startsWith("image:") ||
      uri.startsWith("audio:") ||
      localSource.safeParse(uri).success,
  );
}
export async function releaseAssets(
  db: SQLiteDatabase,
  uris: Iterable<string>,
) {
  for (const uri of new Set(uris)) {
    if (await db.getFirstAsync(findSource, uri)) continue;
    if (uri.startsWith("image:")) {
      const file = imageFile(uri);
      if (file.exists) file.delete();
      continue;
    }
    if (uri.startsWith("audio:")) {
      deleteAudio(uri);
      continue;
    }
    for (const file of [localFile(uri), coverFile(uri)])
      if (file.exists) file.delete();
  }
}
