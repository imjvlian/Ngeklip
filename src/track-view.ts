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
  const spacing = (6 * span) / Math.max(1, width);
  // Subtitle intervals are sorted, disjoint and indexed in cue order.
  // Seek directly to the visible window and skip dense groups by binary search.
  const selectedIndex = selected?.startsWith("subtitles")
    ? Number(selected.slice("subtitles".length))
    : -1;
  const selectedCue = row[selectedIndex];
  let i = 0,
    hi = row.length;
  while (i < hi) {
    const mid = (i + hi) >>> 1;
    if (row[mid].end <= start) i = mid + 1;
    else hi = mid;
  }
  const stop = start + span;
  while (i < row.length && row[i].start < stop) {
    const first = row[i++];
    if (i < row.length && row[i].start - first.start < spacing) {
      hi = row.length;
      while (i < hi) {
        const mid = (i + hi) >>> 1;
        if (row[mid].start - first.start < spacing) i = mid + 1;
        else hi = mid;
      }
    }
    chosen.push(
      selectedCue &&
        selectedCue.index >= first.index &&
        selectedIndex < i &&
        selectedCue.start < stop
        ? selectedCue
        : first,
    );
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
