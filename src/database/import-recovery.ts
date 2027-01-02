import { z } from "zod";
import { pendingMoments } from "../moments.ts";
import type { LinkResult, ImportResult } from "../youtube-ai";
import type { VODReference } from "../vod";
const schema = z.object({
  squad: z.boolean(),
  items: pendingMoments.refine((items) =>
    items.every((m) => m.end <= 604800000 && m.end - m.start <= 300000),
  ),
});
export type Remaining = z.infer<typeof schema>;
export const expiryMs = 86400000;
export { cleanupImports } from "./migrations.ts";
export const findImport =
  "SELECT remaining FROM pending_imports WHERE owner=? AND video=? AND expires>?";
export const saveImport =
  "INSERT INTO pending_imports(owner,video,expires,remaining) VALUES(?,?,?,?) ON CONFLICT(owner,video) DO UPDATE SET expires=excluded.expires,remaining=excluded.remaining";
export const discardImport =
  "DELETE FROM pending_imports WHERE owner=? AND video=? AND remaining=?";
export const advanceImport =
  "UPDATE pending_imports SET remaining=? WHERE owner=? AND video=? AND remaining=?";
export function readRemaining(raw: string) {
  try {
    return schema.parse(JSON.parse(raw));
  } catch {
    return null;
  }
}
export function prepareRemaining(
  result: LinkResult,
  selected: number[],
  squad: boolean,
) {
  if (
    result.transcript.provider !== "youtube" ||
    !selected.length ||
    selected.length !== new Set(selected).size
  )
    return null;
  const parsed = schema.safeParse({
    squad,
    items: selected.map((i) => result.items[i]),
  });
  return parsed.success ? parsed.data : null;
}
export function recoverImport(
  ref: VODReference,
  pending: Remaining,
): ImportResult {
  const first = pending.items[0];
  return {
    plan: {
      ref,
      analysis: {
        provider: first.analyzedVia ?? "local",
        model: first.analyzedBy ?? "local",
      },
      target: 0,
      limit: pending.items.length,
    },
    transcript: null,
    items: pending.items,
  };
}
type Run = (
  sql: string,
  params: (string | number)[],
) => Promise<{ changes: number }>;
// The caller supplies an exclusive SQLite transaction. A stale queue must roll back the insert.
export async function commitImport(
  run: Run,
  owner: string,
  video: string,
  current: Remaining,
  sql: string,
  params: (string | number)[],
) {
  const next =
    current.items.length > 1
      ? { ...current, items: current.items.slice(1) }
      : null;
  const match = [owner, video, JSON.stringify(current)];
  const result = next
    ? await run(advanceImport, [JSON.stringify(next), ...match])
    : await run(discardImport, match);
  if (result.changes !== 1) throw Error("Import changed");
  if ((await run(sql, params)).changes !== 1) throw Error("Project missing");
  return next;
}
