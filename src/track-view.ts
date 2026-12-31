import type { Block } from "./tracks";
import type { Handle } from "./track-edit";

// A zoomed-out hour can contain thousands of contiguous captions. Keep at most
// one start per 6 dp on screen while retaining every boundary for snapping.
export function visibleBlocks(
  row: Block[],
  start: number,
  span: number,
  width: number,
  selected?: string,
) {
  if (row[0]?.group !== "subtitles") return row;
  const chosen: Block[] = [];
  let last = -Infinity;
  const spacing = (6 * span) / Math.max(1, width);
  for (const b of row) {
    if (b.end <= start) continue;
    if (b.start >= start + span) break;
    if (b.start - last < spacing) {
      if ("subtitles" + b.index === selected) chosen[chosen.length - 1] = b;
      continue;
    }
    last = b.start;
    chosen.push(b);
  }
  return chosen;
}

export function timelineZoomLimit(total: number) {
  return Math.max(16, Math.min(2048, Math.ceil(total / 5000)));
}

// Guide the moving edge only; a stationary trim edge may already coincide
// with a neighbour, and a clamp can prevent the intended snap.
export function alignedEdge(
  handle: Handle,
  start: number,
  end: number,
  points: number[],
) {
  if (handle !== "end" && points.includes(start)) return start;
  if (handle !== "start" && points.includes(end)) return end;
  return undefined;
}
