import { z } from "zod";
import type { ProjectDocument } from "./clip";
import { sections } from "./timeline.ts";
import { speedMap } from "./speed.ts";

export const joinNames = {
  fade: "Pudar",
  dissolve: "Larut piksel",
  slide: "Geser",
  wipe: "Sapu",
  zoom: "Zoom",
  flash: "Kilatan",
  blur: "Buram",
  spin: "Putar",
} as const;

export const joinSchema = z.object({
  effect: z.enum(Object.keys(joinNames) as (keyof typeof joinNames)[]),
  ms: z.int().min(100).max(2000),
});
export type Join = z.infer<typeof joinSchema>;
export type Junction = {
  cut: number;
  half: number;
  index: number;
  entry?: Join;
};

// Entries belong to the incoming piece. Moving, trimming or duplicating it
// retains the choice. Compute output times afresh after any speed change.
export function junctions(doc: ProjectDocument): Junction[] {
  const parts = sections(doc);
  const map = speedMap(
    parts.reduce((n, p) => n + p.end - p.start, 0),
    doc.speed,
  );
  let elapsed = 0;
  const pieces = parts.map((part) => {
    elapsed += part.end - part.start;
    return { end: map.toOutput(elapsed), entry: part.entry };
  });
  let end = map.duration;
  for (const c of doc.clips ?? []) {
    end += speedMap(c.end - c.start, c.speed).duration;
    pieces.push({ end, entry: c.entry });
  }
  return pieces.slice(1).map((piece, index) => {
    const cut = pieces[index].end;
    const before = cut - (pieces[index - 1]?.end ?? 0);
    const after = piece.end - cut;
    return {
      index,
      cut,
      entry: piece.entry,
      half: Math.max(0, Math.floor(Math.min(before, after) / 2)),
    };
  });
}

export function transitionPlan(doc: ProjectDocument) {
  return junctions(doc).flatMap(({ cut, half, entry }) =>
    entry && half
      ? [
          {
            cut,
            half: Math.min(half, Math.floor(entry.ms / 2)),
            effect: entry.effect,
          },
        ]
      : [],
  );
}

// A compact stack keeps neighbouring tap targets from covering one another.
// Every cut in a stack remains reachable using the panel arrows.
export function joinMarkers(
  cuts: Junction[],
  start: number,
  scale: number,
  width: number,
) {
  const markers: { point: Junction; left: number; count: number }[] = [];
  for (const point of cuts) {
    const x = (point.cut - start) * scale;
    if (x < 0 || x > width) continue;
    const left = Math.max(0, Math.min(width - 40, x - 20));
    const prev = markers.at(-1);
    if (prev && left - prev.left < 41) prev.count++;
    else markers.push({ point, left, count: 1 });
  }
  return markers;
}

export function editJoin(
  doc: ProjectDocument,
  index: number,
  entry?: Join,
  all = false,
): Partial<ProjectDocument> {
  const count = doc.segments?.length ?? 1;
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= count + (doc.clips?.length ?? 0) - 1
  )
    throw RangeError("Sambungan tidak tersedia");
  const patch: Partial<ProjectDocument> = {};
  if (doc.segments && (all || index < count - 1))
    patch.segments = doc.segments.map((p, i) =>
      i > 0 && (all || i === index + 1) ? { ...p, entry } : p,
    );
  if (doc.clips && (all || index >= count - 1))
    patch.clips = doc.clips.map((p, i) =>
      all || i + count === index + 1 ? { ...p, entry } : p,
    );
  return patch;
}
