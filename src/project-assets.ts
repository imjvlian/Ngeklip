import type { SQLiteDatabase } from "expo-sqlite";
import { localSource, type ProjectDocument } from "./clip";
import { findSource } from "./database/projects";
import { coverFile } from "./covers";
import { localFile } from "./gallery";
export function projectAssets(doc: ProjectDocument) {
  return [
    doc.uri,
    ...(doc.clips ?? []).map((c) => c.uri),
    ...(doc.pip ?? []).map((c) => c.uri),
  ].filter((uri) => localSource.safeParse(uri).success);
}
export async function releaseAssets(
  db: SQLiteDatabase,
  uris: Iterable<string>,
) {
  for (const uri of new Set(uris)) {
    if (await db.getFirstAsync(findSource, uri)) continue;
    for (const file of [localFile(uri), coverFile(uri)])
      if (file.exists) file.delete();
  }
}
