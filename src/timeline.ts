export type TrimRange = { start: number; end: number; duration: number };
export type DragTarget = "start" | "end" | "playhead";

export function sampleTimes(duration: number) {
  const count = Math.min(8, Math.max(1, Math.ceil(duration / 250)));
  return Array.from(
    { length: count },
    (_, index) => ((index + 0.5) * duration) / count / 1000,
  );
}

export function dragTarget(
  x: number,
  width: number,
  range: TrimRange,
  trim: boolean,
): DragTarget {
  if (!trim) return "playhead";
  const left = (width * range.start) / range.duration;
  const right = (width * range.end) / range.duration;
  if (x >= left - 26 && x <= left + 5 && x <= (left + right) / 2)
    return "start";
  if (x >= right - 5 && x <= right + 26) return "end";
  return "playhead";
}

export function dragTime(
  target: DragTarget,
  origin: number,
  delta: number,
  width: number,
  range: TrimRange,
) {
  const ms = Math.round(origin + (delta * range.duration) / width);
  const lower = target === "end" ? range.start + 1 : 0;
  const upper = target === "start" ? range.end - 1 : range.duration;
  return Math.min(upper, Math.max(lower, ms));
}

export type Segment = {
  start: number;
  end: number;
  entry?: import("./joins").Join;
};
type EditedRange = Segment & { segments?: Segment[] };

export function sections(range: EditedRange): Segment[] {
  return range.segments?.length
    ? range.segments
    : [{ start: range.start, end: range.end }];
}

export function clipDuration(range: EditedRange) {
  if (!range.segments?.length) return range.end - range.start;
  return range.segments.reduce(
    (total, part) => total + part.end - part.start,
    0,
  );
}

// Intervals are half-open. A contiguous cut never seeks the player.
export function playbackTime(range: EditedRange, ms: number) {
  if (!range.segments?.length)
    return ms < range.end ? Math.max(ms, range.start) : null;
  for (const part of range.segments) {
    if (ms < part.end) return Math.max(ms, part.start);
  }
  return null;
}

export function splitAt(range: EditedRange, ms: number) {
  const parts = sections(range);
  if (!Number.isSafeInteger(ms) || parts.length >= 64) return null;
  const index = parts.findIndex((part) => part.start < ms && ms < part.end);
  if (index < 0) return null;
  return [
    ...parts.slice(0, index),
    { ...parts[index], end: ms },
    { start: ms, end: parts[index].end },
    ...parts.slice(index + 1),
  ];
}

export function normalizeTrim<T extends object>(
  range: EditedRange,
  patch: T,
): T {
  const update: Partial<EditedRange> = patch;
  if (
    !range.segments?.length ||
    "segments" in patch ||
    (update.start === undefined && update.end === undefined)
  )
    return patch;
  const start = update.start ?? range.start;
  const end = update.end ?? range.end;
  const segments = range.segments
    .map((part) => ({
      ...part,
      start: part.start === range.start ? start : Math.max(start, part.start),
      end: part.end === range.end ? end : Math.min(end, part.end),
    }))
    .filter((part) => part.end > part.start);
  // If both handles were deliberately moved into a removed gap, use that new range.
  return { ...patch, segments: segments.length ? segments : undefined };
}

export function windowStart(center: number, duration: number, zoom: number) {
  const span = duration / zoom;
  return Math.max(0, Math.min(duration - span, center - span / 2));
}
